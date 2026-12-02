import { readFile, writeFile, mkdir, readdir, cp, mkdtemp, unlink, rmdir, rm, rename } from 'node:fs/promises';
import { join, resolve, relative, isAbsolute, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArticle, localClock, dailyBudget } from './agent/policy.mjs';
import { hash, parseOptions, verifyCandidate } from './agent/local-policy.mjs';
import { codexCommand, codexExec, outputSchema, redact, webSearchEvidence } from './agent/codex-local.mjs';
import { validateContent } from './validate-content.mjs';
import { makeGenerationPrompt, makeRepairPrompt } from './agent/local-prompt.mjs';
import { validateWithRepairs, MAX_REVISION_ATTEMPTS } from './agent/local-retry.mjs';
import { cloudModel, gatherResearch, groundPrompt, checkGroundedSources, mistralCompletion } from './agent/mistral-cloud.mjs';
import { editorialPlan, batches, countedFetch } from './agent/editorial-v2.mjs';
import { geminiModel, geminiCompletion } from './agent/gemini-cloud.mjs';
import { queueProvider } from './agent/providers.mjs';
import { verifyQueuedArticle } from './agent/queue-editorial.mjs';
import { dailyOrder } from './agent/policy.mjs';
import { openaiModel, openaiCompletion } from './agent/openai-cloud.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const agent=join(root,'.engineering-agent');
const options=parseOptions(process.argv.slice(2));
const cloudProviders={
  openai:{name:'OpenAI',key:'OPENAI_API_KEY',flag:'OPENAI_API_BILLING_CONFIRMED',model:openaiModel,complete:openaiCompletion},
  gemini:{name:'Gemini',key:'GEMINI_API_KEY',flag:'GEMINI_FREE_MODE_CONFIRMED',model:geminiModel,complete:geminiCompletion},
  mistral:{name:'Mistral',key:'MISTRAL_API_KEY',flag:'MISTRAL_FREE_MODE_CONFIRMED',model:cloudModel,complete:mistralCompletion},
};
const provider=cloudProviders[options.provider];
const queue=options.provider==='queue';
const cloudV2=queue||['openai','gemini'].includes(options.provider);
const cloud=queue||Boolean(provider);
const runs=join(agent,cloud?'cloud-runs':'local-runs');
const history=join(agent,'cloud-history');
const lock=join(agent,cloud?'cloud-execution.lock':'local-execution.lock');
const started=new Date(), clock=localClock(started);
const id=`${clock.date}-${started.toISOString().replace(/[:.]/g,'-')}-${process.pid}`;
const out=join(runs,id);
const report={repository:'atq013/engineering-notes',runId:id,startedAt:started.toISOString(),localStart:clock.time,date:clock.date,mode:options.mode,scheduled:options.scheduled,testFixture:options.testFixture,limit:Math.min(options.count,options.scheduled?dailyBudget(clock.date):20),status:'started',accepted:[],rejected:[],checks:[],researchEvents:[],generationAttempts:[],validationAttempts:[],revisionAttempts:0,published:0,commits:[]};
if(cloudV2)Object.assign(report,{apiRequests:0,version:2,selectedBudget:dailyBudget(clock.date)});
let owned=false, staging;
await mkdir(out,{recursive:true});
if(cloud)await mkdir(history,{recursive:true});
const log=async (name,value)=>writeFile(join(out,name),redact(value));
const check=async(name,args,cwd)=>{
  const npm=process.env.npm_execpath;
  const result=spawnSync(npm?process.execPath:process.platform==='win32'?'npm.cmd':'npm',npm?[npm,...args]:args,{cwd,encoding:'utf8',shell:!npm&&process.platform==='win32',windowsHide:true,timeout:10*60*1000,maxBuffer:16*1024*1024,env:Object.fromEntries(Object.entries({...process.env,CI:'true'}).filter(([key])=>!['GEMINI_API_KEY','GOOGLE_API_KEY','MISTRAL_API_KEY','OPENAI_API_KEY','CODEX_API_KEY'].includes(key.toUpperCase())))});
  await log(`${name}.log`,`${result.stdout||''}\n${result.stderr||''}\n${result.error?.message||''}`);
  const passed=result.status===0&&!result.error;report.checks.push({name,passed,exitCode:result.status});console.log(`${name}: ${passed?'PASS':'FAIL'}`);
  if(!passed) throw new Error(`${name} failed; no review bundle released`);
};
async function loadArticles(dir,origin,relativeDir=''){
  let entries;try{entries=await readdir(join(dir,relativeDir),{withFileTypes:true});}catch(e){if(e.code==='ENOENT')return [];throw e;}
  const result=[];
  for(const item of entries.sort((a,b)=>a.name.localeCompare(b.name))){
    const path=join(relativeDir,item.name);
    if(item.isDirectory())result.push(...await loadArticles(dir,origin,path));
    else if(item.isFile()&&/\.(md|mdx)$/i.test(item.name)){
      const markdown=await readFile(join(dir,path),'utf8');result.push({origin,path,markdown,sha256:hash(markdown),article:parseArticle(markdown)});
    }
  }return result;
}
async function inventory(){return [...await loadArticles(join(root,'src','content','blog'),'published'),...(queue?[]:await loadArticles(join(root,'content-queue'),'queued'))];}
const digest=records=>hash(JSON.stringify(records.map(({origin,path,sha256})=>({origin,path,sha256}))));
async function pendingReviews(current){
  const result=[];
  for(const bucket of cloud?[runs,history]:[runs])for(const entry of await readdir(bucket,{withFileTypes:true})){
    if(!entry.isDirectory()||entry.name===id)continue;
    const review=join(bucket,entry.name,'review');
    let manifest;try{manifest=JSON.parse(await readFile(join(review,'manifest.json'),'utf8'));}catch(e){if(e.code==='ENOENT')continue;throw e;}
    if(!Array.isArray(manifest.articles))throw new Error(`Invalid review manifest: ${entry.name}`);
    for(const a of manifest.articles){
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)||typeof a.path!=='string'||isAbsolute(a.path)||a.path.split(/[/\\]/).includes('..')||basename(a.path)!==`${a.slug}.md`)throw new Error('Unexpected review path');
      const original=current.find(r=>r.article.data.slug===a.slug&&r.origin==='published');
      if(a.kind==='new'&&current.some(r=>r.article.data.slug===a.slug))continue;
      if(a.kind==='revision'&&(!original||original.sha256!==a.baseSha256))continue;
      const markdown=await readFile(join(review,'src','content','blog',a.path),'utf8');
      if(hash(markdown)!==a.sha256)throw new Error(`Pending review was modified: ${a.slug}. Archive or review it manually.`);
      if(!result.some(r=>r.sha256===a.sha256))result.push({origin:'pending',path:a.path,markdown,sha256:a.sha256,article:parseArticle(markdown)});
    }
  }return result;
}
async function queuedCandidates(){
  return dailyOrder(await queueProvider({queueDir:join(root,'content-queue')}),clock.date);
}
function promptInventory(records){
  const data=records.map(r=>({origin:r.origin,path:r.path,markdown:r.markdown}));
  if(JSON.stringify(data).length>1500000)throw new Error('Article inventory exceeds supported prompt size; review or split the corpus before running.');
  return data;
}
async function generateWithCodex(codex,input,attempt,limit){
  const label=attempt===0?'generation':`revision-${attempt}`;
  const generation=join(out,label);await mkdir(generation);
  const schema=join(generation,'schema.json'),response=join(generation,'response.json');
  await writeFile(schema,JSON.stringify(outputSchema,null,2));
  const row={attempt,kind:attempt===0?'initial':'targeted-revision',status:'started'};report.generationAttempts.push(row);
  if(attempt>0)report.revisionAttempts=attempt;
  console.log(attempt===0?'Researching with authenticated Codex CLI (native web search)':`Targeted revision attempt ${attempt}/${MAX_REVISION_ATTEMPTS}`);
  try{
    const result=codexExec(codex,['--search','--ask-for-approval','never','exec','--ignore-user-config','--ephemeral','--sandbox','read-only','--skip-git-repo-check','--cd',generation,'--output-schema',schema,'--output-last-message',response,'--json','-'],{cwd:generation,input,timeout:8*60*1000});
    const prefix=attempt===0?'':`revision-${attempt}-`;
    await log(`${prefix}codex-events.jsonl`,result.stdout);await log(`${prefix}codex-stderr.log`,`${result.stderr||''}\n${result.error?.message||''}`);
    if(result.status!==0||result.error){
      const diagnostic=`${result.stdout||''} ${result.stderr||''}`;
      const limited=/usage limit|rate.limit|quota|out of credits|insufficient.?credits|429|usage allowance/i.test(diagnostic);
      throw new Error(limited?'Codex usage allowance or rate limit reached; stopping without paid/API-key fallback.':`Codex execution failed (exit ${result.status??'none'}${result.error?`: ${result.error.code||result.error.message}`:''}); inspect ${prefix}codex-stderr.log. No API-key fallback.`);
    }
    const events=webSearchEvidence(result.stdout);const generated=JSON.parse(await readFile(response,'utf8'));
    report.researchEvents.push(...events.map(e=>({...e,attempt})));
    if(!Array.isArray(generated?.candidates)||generated.candidates.length>limit)throw new Error('Invalid generation response or candidate budget exceeded');
    if(generated.candidates.length&&!events.length)throw new Error('Codex did not report completed native web-search events; no drafts released from this attempt.');
    row.status='completed';row.candidates=generated.candidates.length;row.researchEvents=events.length;
    return generated.candidates;
  }catch(error){row.status='failed';row.error=redact(error.message);throw error;}
}

async function generateWithCloud(input,attempt,limit,research){
  const row={attempt,kind:attempt===0?'initial':'targeted-revision',status:'started'};report.generationAttempts.push(row);
  if(attempt>0)report.revisionAttempts=attempt;
  const providerName=provider.name;
  console.log(attempt===0?`Writing researched drafts with ${providerName} API`:`${providerName} targeted revision ${attempt}/${MAX_REVISION_ATTEMPTS}`);
  try{
    const response=await provider.complete({apiKey:process.env[provider.key],model:provider.model(),prompt:groundPrompt(input,research),...(cloudV2?{fetcher:countedFetch(report)}:{}),maxTokens:limit===1?5000:8500});
    row.model=response.model;row.usage=response.usage;
    if(!Array.isArray(response.candidates)||response.candidates.length>limit)throw new Error('Invalid cloud generation response or candidate budget exceeded');
    row.status='completed';row.candidates=response.candidates.length;
    const label=attempt===0?`generation-${report.generationAttempts.length}`:`revision-${attempt}`;await mkdir(join(out,label));
    await writeFile(join(out,label,'response.json'),JSON.stringify({candidates:response.candidates},null,2));
    return response.candidates;
  }catch(error){row.status='failed';row.error=redact(error.message);throw error;}
}

try{
  if(cloudV2){
    let publishedToday=0;
    if(!options.testFixture){const git=spawnSync('git',['log','--format=%B','--fixed-strings',`--grep=Engineering-Editorial-Date: ${clock.date}`],{cwd:root,encoding:'utf8',maxBuffer:1024*1024});if(git.status!==0)throw new Error('Cannot verify daily publication history');publishedToday=(git.stdout.match(new RegExp(`^Engineering-Editorial-Date: ${clock.date}$`,'gm'))||[]).length;}
    Object.assign(report,editorialPlan({date:clock.date,scheduled:options.scheduled,count:options.count,publishedToday,queue,testBypassBudget:options.testBypassBudget}),{publishedToday});if(options.testFixture)report.limit=options.count;
  }
  if(options.scheduled&&!clock.eligible){report.status='skipped-outside-window';}
  else if(report.limit===0){report.status='skipped-daily-budget-exhausted';}
  else{
    try{await mkdir(lock);owned=true;}catch(e){if(e.code==='EEXIST'){report.status='skipped-overlap';}else throw e;}
    if(owned){
      await writeFile(join(lock,'owner.json'),JSON.stringify({pid:process.pid,runId:id,startedAt:started.toISOString()},null,2));
      const baseline=await validateContent(join(root,'src','content','blog'));if(baseline.errors.length)throw new Error(`Existing content invalid: ${baseline.errors.join('; ')}`);
      const current=await inventory(), initial=digest(current), pending=queue?[]:await pendingReviews(current), records=[...current,...pending];
      let generated,codex,research;
      if(options.testFixture){
        const { fixtureCandidates }=await import('./agent/local-fixture.mjs');generated=fixtureCandidates(current,clock.date,options.mode).slice(0,report.limit);report.researchEvents=[];report.provider='test-fixture-no-model-call';
      }else if(queue){
        report.provider='queue';
        generated=await queuedCandidates();
      }else if(cloud){
        report.provider=options.provider+'-api';
        const {key:keyName,flag}=provider;
        if(!process.env[keyName]?.trim())throw new Error(`${keyName} is missing; configure the Actions secret.`);
        if(process.env[flag]!=='true'){
          const requirement=options.provider==='openai'?'OpenAI API billing is configured and usage is approved':'the API project is in free mode';
          throw new Error(`Confirm ${requirement} before making API calls (${flag}=true).`);
        }
        provider.model();
        console.log('Fetching approved primary technical references (no search API)');
        research=await gatherResearch({records,date:clock.date,mode:options.mode,limit:cloudV2?Math.min(report.limit,report.maxApiRequests*2):report.limit,expanded:cloudV2});
        report.researchEvents=research.packs.flatMap(p=>p.references.map(({excerpt,...reference})=>({topic:p.topic,targetSlug:p.targetSlug,...reference})));
        report.researchFailures=research.failures;
        if(!research.packs.length)throw new Error('No suitable verified primary-source pack could be fetched; no model call made.');
        if(cloudV2){
          generated=[];
          for(const packs of batches(research.packs)){
            if(report.apiRequests>=report.maxApiRequests||generated.length>=report.limit||(options.scheduled&&!localClock().eligible))break;
            const limit=Math.min(packs.length,report.limit-generated.length);
            try{
              const batch=await generateWithCloud(makeGenerationPrompt({mode:options.mode,date:clock.date,limit,inventory:promptInventory(records)})+`\nPrior batch candidate slugs: ${JSON.stringify(generated.map(c=>c.slug))}. Do not repeat them.`,0,limit,{packs});
              generated.push(...batch);
            }catch(error){report.generationStopReason=redact(error.message);if(!generated.length)throw error;break;}
          }
        }else {generated=await generateWithCloud(makeGenerationPrompt({mode:options.mode,date:clock.date,limit:report.limit,inventory:promptInventory(records)}),0,report.limit,research);}
      }else{
        report.provider='codex-cli-chatgpt';codex=codexCommand();
        const status=codexExec(codex,['login','status'],{cwd:root,timeout:30000});await log('codex-auth.log',`${status.stdout||''}\n${status.stderr||''}`);
        if(status.status!==0||! /logged in using ChatGPT/i.test(`${status.stdout||''}\n${status.stderr||''}`))throw new Error('Codex is not authenticated using ChatGPT; no API-key fallback is allowed.');
        generated=await generateWithCodex(codex,makeGenerationPrompt({mode:options.mode,date:clock.date,limit:report.limit,inventory:promptInventory(records)}),0,report.limit);
      }
      if(options.scheduled&&!localClock().eligible){report.status='skipped-window-closed';}
      else{
        staging=await mkdtemp(join(agent,'local-work-'));const site=join(staging,'site');await mkdir(site);
        for(const entry of ['src','public','scripts','package.json','package-lock.json','astro.config.mjs','tsconfig.json'])await cp(join(root,entry),join(site,entry),{recursive:true});
        const blog=join(site,'src','content','blog');
        const validate=async candidate=>{
          let verified;try{verified=queue&&!options.testFixture?verifyQueuedArticle(candidate,records):verifyCandidate(candidate,records,{mode:options.mode,date:clock.date});}catch(e){return {ok:false,reason:e.message};}
          if(cloud&&!queue&&!options.testFixture){
            const old=records.find(r=>r.origin==='published'&&r.article.data.slug===verified.slug);
            const grounding=checkGroundedSources(candidate,research,verified.kind==='revision'?old?.markdown:'');if(grounding)return {ok:false,reason:grounding};
          }
          const destination=join(blog,verified.path);if(!resolve(destination).startsWith(resolve(blog)+(process.platform==='win32'?'\\':'/')))throw new Error('Unexpected target path');
          const original=verified.kind==='revision'?await readFile(destination,'utf8'):null;
          await writeFile(destination,verified.markdown,verified.kind==='new'?{flag:'wx'}:undefined);
          const validation=await validateContent(blog);
          if(validation.errors.length){if(original!==null)await writeFile(destination,original);else await unlink(destination);return {ok:false,reason:validation.errors.join('; ')};}
          records.push({origin:'accepted',article:verified.article,path:verified.path,markdown:verified.markdown,sha256:verified.sha256});return {ok:true,value:verified};
        };
        const checkedQueue=[];
        if(queue&&!options.testFixture){
          for(const candidate of generated){
            if(checkedQueue.length>=report.limit)break;
            const result=await validate(candidate);
            if(result.ok)checkedQueue.push(result.value);
            else report.rejected.push({slug:candidate.name,reason:result.reason});
          }
        }
        const repaired=queue&&!options.testFixture?{accepted:checkedQueue,rejected:report.rejected,history:[],revisionAttempts:0}:await validateWithRepairs(generated,{validate,repair:options.testFixture||report.generationStopReason?null:async(failures,attempt)=>{
          if(cloudV2)failures=failures.slice(0,2);
          const input=makeRepairPrompt({mode:options.mode,date:clock.date,failures,inventory:promptInventory(records)});
          const repairResearch=cloudV2?{packs:research.packs.filter(p=>failures.some(({candidate})=>p.targetSlug===candidate.slug||(!p.targetSlug&&p.references.some(r=>candidate.sources?.some(s=>s.url===r.url))))).slice(0,4)}:research;
          return cloud?generateWithCloud(input,attempt,failures.length,repairResearch):generateWithCodex(codex,input,attempt,failures.length);
        },canContinue:()=>!options.scheduled||localClock().eligible});
        const accepted=repaired.accepted;report.rejected=repaired.rejected;report.validationAttempts=repaired.history;report.revisionAttempts=repaired.revisionAttempts;
        if(repaired.stopReason)report.revisionStopReason=redact(repaired.stopReason);
        if(!accepted.length){report.status='no-valid-candidates';}
        else{
          await check('validate-content',['run','validate:content'],site);await check('site-test',['test'],site);
          if(queue){
            const latest=new Map((await queuedCandidates()).map(({name,markdown})=>[name,hash(markdown)]));
            if(accepted.some(a=>latest.get(a.path)!==a.sha256))throw new Error('Queued draft changed during validation. Run again.');
          }
          if(digest(await inventory())!==initial)throw new Error('Published or queued content changed during generation; rerun against the new inventory.');
          if(options.scheduled&&!localClock().eligible){report.status='skipped-window-closed';}
          else{
            const release=join(staging,'release');const target=join(release,'src','content','blog');await mkdir(target,{recursive:true});
            const manifest=accepted.map(({article,markdown,...rest})=>rest);
            for(const item of accepted){const path=join(target,item.path);await mkdir(resolve(path,'..'),{recursive:true});await writeFile(path,item.markdown,{flag:'wx'});}
            await writeFile(join(release,'manifest.json'),JSON.stringify({runId:id,testFixture:options.testFixture,articles:manifest},null,2));
            const releasePath=join(out,options.testFixture?'test-review':'review');
            // On Windows filesystem filters can deny directory renames; copy into a fresh destination, and only mark ready once complete.
            try{await rename(release,releasePath);}catch(error){if(!['EPERM','EXDEV','EACCES'].includes(error.code))throw error;await cp(release,releasePath,{recursive:true,errorOnExist:true,force:false});}
            report.accepted=manifest;report.status=options.testFixture?'fixture-passed':'ready-for-owner-review';
            if(cloud&&!queue&&!options.testFixture){const stored=join(history,id);await mkdir(stored);await cp(join(out,'review'),join(stored,'review'),{recursive:true});}
          }
        }
      }
    }
  }
}catch(error){report.status='failed';report.error=redact(error.message);process.exitCode=1;console.error(report.error);}
finally{
  report.newArticles=report.accepted.filter(a=>a.kind==='new').map(a=>a.slug);report.updatedArticles=report.accepted.filter(a=>a.kind==='revision').map(a=>a.slug);report.publicationStatus='not-pushed';report.finishedAt=new Date().toISOString();await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  const safe=value=>String(value).replace(/[\r\n]+/g,' ').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  await writeFile(join(out,'report.md'),['# Engineering Content Agent V2',`Status: ${safe(report.status)}`,`Editorial budget: ${report.selectedBudget??report.limit}; API requests: ${report.apiRequests??0}; request ceiling: ${report.maxApiRequests??'n/a'}`, ...(report.generationStopReason?[`Generation stopped: ${safe(report.generationStopReason)}`]:[]),`Provider: ${safe(report.provider??options.provider)}`,...(report.testBypassBudget?['Manual test budget bypass enabled (one article maximum).']:[]),`Mode: ${options.mode}; accepted: ${report.accepted.length}; rejected: ${report.rejected.length}; revision attempts: ${report.revisionAttempts}; published: 0`,...(report.revisionStopReason?[`Revision stopped: ${safe(report.revisionStopReason)}`]:[]),...(report.error?[`Error: ${safe(report.error)}`]:[]),'','## Accepted',...report.accepted.map(x=>`- ${safe(x.kind)}: ${safe(x.title)} (${safe(x.attribution)})`),'','## Rejected',...report.rejected.map(x=>`- ${safe(x.slug)}: ${safe(x.reason)}`),'','## Checks',...report.checks.map(x=>`- ${x.name}: ${x.passed?'PASS':'FAIL'}`),'No commits, pushes, publication or deployment.'].join('\n')+'\n');
  if(process.env.GITHUB_OUTPUT&&cloud){const {appendFile}=await import('node:fs/promises');await appendFile(process.env.GITHUB_OUTPUT,`ready=${report.status==='ready-for-owner-review'}\n`);}
  if(process.env.GITHUB_STEP_SUMMARY&&cloud){const {appendFile}=await import('node:fs/promises');await appendFile(process.env.GITHUB_STEP_SUMMARY,await readFile(join(out,'report.md'),'utf8'));}
  if(staging){const rel=relative(resolve(agent),resolve(staging));if(/^local-work-[^/\\]+$/.test(rel))try{await rm(staging,{recursive:true,force:true,maxRetries:1,retryDelay:250});}catch(e){report.cleanupWarning=e.message;await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');}}
  if(owned){await unlink(join(lock,'owner.json')).catch(e=>{if(e.code!=='ENOENT')console.warn('Lock metadata cleanup:',e.message)});await rmdir(lock).catch(e=>console.warn('Lock cleanup:',e.message));}
  console.log(`Status: ${report.status}; accepted=${report.accepted.length}; rejected=${report.rejected.length}; published=0\nReport: ${out}`);
}
