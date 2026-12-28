import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fixtureCandidates } from './agent/local-fixture.mjs';
import { verifyCandidate } from './agent/local-policy.mjs';
import { preparePublication } from './publish-reviewed-articles.mjs';
import { verifyQueuedArticle } from './agent/queue-editorial.mjs';
const date='2026-11-30',runId='test-run';
async function setup(){const root=await mkdtemp(join(tmpdir(),'en-publish-'));const input=join(root,'input'),run=join(input,runId),review=join(run,'review');for(const d of [join(root,'src/content/blog'),join(root,'content-queue'),join(review,'src/content/blog')])await mkdir(d,{recursive:true});const candidate=fixtureCandidates([],date,'new')[0];const {markdown,article,...entry}=verifyCandidate(candidate,[],{mode:'new',date});const report={repository:'atq013/engineering-notes',runId,provider:'openai-api',mode:'new',testFixture:false,status:'ready-for-owner-review',date,checks:['validate-content','site-test'].map(name=>({name,passed:true})),accepted:[entry],researchEvents:entry.sources.map(s=>({topic:'test-only',url:s.url}))};await writeFile(join(run,'report.json'),JSON.stringify(report));await writeFile(join(review,'manifest.json'),JSON.stringify({runId,testFixture:false,articles:[entry]}));const file=join(review,'src/content/blog',entry.path);await writeFile(file,markdown);return {root,input,run,report,file,entry,markdown};}
async function fixture(fn){const f=await setup();try{await fn(f);}finally{if(/^en-publish-[^/\\]+$/.test(relative(resolve(tmpdir()),resolve(f.root))))await rm(f.root,{recursive:true,force:true,maxRetries:2,retryDelay:200}).catch(error=>{if(process.platform!=='win32'||error.code!=='EBUSY')throw error;console.warn('Windows held the isolated fixture directory open during cleanup.');});}}
test('validated bundle stages only new article, no overwrite',()=>fixture(async f=>{assert.deepEqual(await preparePublication(f.input,f.root),[`src/content/blog/${f.entry.path}`]);assert.equal(await readFile(join(f.root,'src/content/blog',f.entry.path),'utf8'),f.markdown);await assert.rejects(preparePublication(f.input,f.root));}));
test('fixture and failed checks cannot publish',()=>fixture(async f=>{f.report.testFixture=true;await writeFile(join(f.run,'report.json'),JSON.stringify(f.report));await assert.rejects(preparePublication(f.input,f.root),/Not a validated/);f.report.testFixture=false;f.report.checks[0].passed=false;await writeFile(join(f.run,'report.json'),JSON.stringify(f.report));await assert.rejects(preparePublication(f.input,f.root),/Required checks/);}));
test('changed artifact file cannot publish',()=>fixture(async f=>{await writeFile(f.file,f.markdown+'tampered');await assert.rejects(preparePublication(f.input,f.root),/digest mismatch/);}));
import { parseArticle, dailyBudget } from './agent/policy.mjs';
import { hash } from './agent/local-policy.mjs';
test('V2 supports a grounded substantive revision and rejects a stale baseline',()=>fixture(async f=>{
  const original=f.markdown.replaceAll('synthetic-local-runner-assertion-fixture','server-rendering-static-pages').replace('Synthetic local runner assertion fixture','Synthetic baseline article');
  const old={origin:'published',path:'server-rendering-static-pages.md',markdown:original,sha256:hash(original),article:parseArticle(original)};
  await writeFile(join(f.root,'src/content/blog',old.path),original);
  const candidate=fixtureCandidates([old],date,'revise')[0];
  const {markdown,article,...entry}=verifyCandidate(candidate,[old],{mode:'mixed',date});
  const review=join(f.run,'review');
  f.report={...f.report,version:2,mode:'mixed',limit:1,selectedBudget:dailyBudget(date),apiRequests:1,maxApiRequests:3,accepted:[entry],researchEvents:entry.sources.map(s=>({topic:'fixture',targetSlug:entry.slug,url:s.url}))};
  await writeFile(join(f.run,'report.json'),JSON.stringify(f.report));
  await writeFile(join(review,'manifest.json'),JSON.stringify({runId,testFixture:false,articles:[entry]}));
  await writeFile(join(review,'src/content/blog',entry.path),markdown);
  const planned=await preparePublication(f.input,f.root,{write:false});assert.equal(planned.validated[0].kind,'revision');assert.equal(await readFile(join(f.root,'src/content/blog',old.path),'utf8'),original);
  await writeFile(join(f.root,'src/content/blog',old.path),original+'\nchanged baseline');await assert.rejects(preparePublication(f.input,f.root,{write:false}),/baseline digest mismatch/);
}));
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
test('Scheduled queue publication accepts the five-article budget and rejects the default budget',()=>fixture(async f=>{
  const {article,markdown,...entry}=verifyQueuedArticle({name:f.entry.path,markdown:f.markdown},[]);
  const review=join(f.run,'review');
  const report={...f.report,provider:'queue',version:2,date:'2026-12-08',scheduled:true,
    limit:5,selectedBudget:5,apiRequests:0,maxApiRequests:0,accepted:[entry],researchEvents:[]};
  await writeFile(join(f.root,'content-queue',entry.path),markdown);
  await writeFile(join(review,'manifest.json'),JSON.stringify({runId,testFixture:false,articles:[entry]}));
  await writeFile(join(f.run,'report.json'),JSON.stringify(report));
  const planned=await preparePublication(f.input,f.root,{write:false});
  assert.equal(planned.report.selectedBudget,5);
  assert.equal(planned.validated.length,1);
  report.selectedBudget=15;
  await writeFile(join(f.run,'report.json'),JSON.stringify(report));
  await assert.rejects(preparePublication(f.input,f.root,{write:false}),/Invalid V2 daily budget/);
}));

test('Queue publication verifies the tracked draft and moves it in one editorial commit',()=>fixture(async f=>{
  const queuePath=`content-queue/${f.entry.path}`;
  const sitePath=`src/content/blog/${f.entry.path}`;
  const {article,markdown,...entry}=verifyQueuedArticle({name:f.entry.path,markdown:f.markdown},[]);
  const report={...f.report,provider:'queue',version:2,limit:1,selectedBudget:dailyBudget(date),apiRequests:0,maxApiRequests:0,accepted:[entry],researchEvents:[],scheduled:false,testBypassBudget:true};
  const writeReport=()=>writeFile(join(f.run,'report.json'),JSON.stringify(report));
  await writeReport();
  await writeFile(join(f.run,'review','manifest.json'),JSON.stringify({runId,testFixture:false,articles:[entry]}));
  await writeFile(join(f.root,queuePath),markdown+'changed');
  await assert.rejects(preparePublication(f.input,f.root,{write:false}),/Queue source differs/);
  await writeFile(join(f.root,queuePath),markdown);
  report.apiRequests=1;
  await writeReport();
  await assert.rejects(preparePublication(f.input,f.root,{write:false}),/Invalid queue publication report/);
  report.apiRequests=0;
  report.scheduled=true;
  await writeReport();
  await assert.rejects(preparePublication(f.input,f.root,{write:false}),/Invalid manual budget bypass report/);
  report.scheduled=false;
  await writeReport();

  // The queue runner's site checks use the real Astro project. Stub the test command here to isolate Git mechanics.
  await writeFile(join(f.root,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
  const git=(...args)=>{
    const result=spawnSync('git',args,{cwd:f.root,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    return result.stdout.trim();
  };
  git('init','-b','main');
  git('config','user.name','Fixture');
  git('config','user.email','fixture@example.invalid');
  git('config','core.autocrlf','false');
  git('add',queuePath,'package.json');
  git('commit','-m','Seed editorial queue');
  const baseline=git('rev-parse','HEAD');
  const env={...process.env,PUBLISH_TOKEN:''};
  for(const key of ['GITHUB_STEP_SUMMARY','GITHUB_OUTPUT','GITHUB_ENV','GITHUB_PATH','GITHUB_STATE'])delete env[key];
  const script=fileURLToPath(new URL('./publish-editorial-v2.mjs',import.meta.url));
  const run=spawnSync(process.execPath,['--experimental-strip-types',script,f.input],{cwd:f.root,encoding:'utf8',env,timeout:60000});
  assert.equal(run.status,1,run.stderr);
  assert.match(run.stderr,/Publication token missing/);
  assert.equal(git('rev-list','--count',`${baseline}..HEAD`),'1');
  assert.deepEqual(git('show','--format=','--name-only','--no-renames','HEAD').split(/\r?\n/).sort(),[queuePath,sitePath].sort());
  assert.equal(await readFile(join(f.root,sitePath),'utf8'),markdown);
  await assert.rejects(readFile(join(f.root,queuePath),'utf8'),{code:'ENOENT'});
  const final=JSON.parse(await readFile(join(f.root,'.engineering-agent/publication/report.json'),'utf8'));
  assert.equal(final.publicationStatus,'not-pushed');
  assert.equal(final.commits.length,1);
  assert.equal(final.published,0);
  assert.equal(final.apiRequests,0);
}));

test('V2 creates two validated whole-article commits in an isolated repo and reports an unconfirmed push',()=>fixture(async f=>{
  const original=await readFile(new URL('../src/content/blog/server-rendering-static-pages.md',import.meta.url),'utf8');
  const old={origin:'published',path:'server-rendering-static-pages.md',markdown:original,sha256:hash(original),article:parseArticle(original)};
  await writeFile(join(f.root,'src/content/blog',old.path),original);
  const revision=fixtureCandidates([old],date,'revise')[0];
  const {markdown,article,...entry}=verifyCandidate(revision,[old],{mode:'mixed',date});
  const candidates=[f.entry,entry];const day='2026-11-30';assert.ok(dailyBudget(day)>=2);
  const review=join(f.run,'review');f.report={...f.report,version:2,mode:'mixed',limit:2,selectedBudget:dailyBudget(day),apiRequests:1,maxApiRequests:3,accepted:candidates,researchEvents:[...f.entry.sources.map(s=>({topic:'new fixture',url:s.url})),...entry.sources.map(s=>({topic:'revision fixture',targetSlug:entry.slug,url:s.url}))]};
  await writeFile(join(f.run,'report.json'),JSON.stringify(f.report));await writeFile(join(review,'manifest.json'),JSON.stringify({runId,testFixture:false,articles:candidates}));await writeFile(join(review,'src/content/blog',entry.path),markdown);
  // This tests Git transaction mechanics only; the real Astro build is exercised by the offline runner fixture.
  await writeFile(join(f.root,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
  const git=(...args)=>{const r=spawnSync('git',args,{cwd:f.root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
  git('init','-b','main');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');git('config','core.autocrlf','false');git('add','src','package.json');git('commit','-m','Fixture baseline');
  const baseline=git('rev-parse','HEAD');const script=fileURLToPath(new URL('./publish-editorial-v2.mjs',import.meta.url));
  const r=spawnSync(process.execPath,['--experimental-strip-types',script,f.input],{cwd:f.root,encoding:'utf8',env:Object.fromEntries(Object.entries({...process.env,PUBLISH_TOKEN:''}).filter(([key])=>!['GITHUB_STEP_SUMMARY','GITHUB_OUTPUT','GITHUB_ENV','GITHUB_PATH','GITHUB_STATE'].includes(key))),timeout:60000});assert.equal(r.status,1,r.stderr);assert.match(r.stderr,/Publication token missing/);
  const final=JSON.parse(await readFile(join(f.root,'.engineering-agent/publication/report.json'),'utf8'));assert.equal(final.publicationStatus,'not-pushed');assert.equal(final.published,0);assert.equal(final.commits.length,2);assert.equal(git('rev-list','--count',`${baseline}..HEAD`),'2');
  for(const commit of final.commits){
    assert.equal(git('show','--format=','--name-only',commit.sha),`src/content/blog/${commit.slug}.md`);
    assert.equal(git('show','-s','--format=%an <%ae>',commit.sha),'atq013 <attiqueurrehman013@gmail.com>');
    assert.equal(git('show','-s','--format=%cn <%ce>',commit.sha),'atq013 <attiqueurrehman013@gmail.com>');
    assert.match(git('show','-s','--format=%B',commit.sha),/Published automatically by Engineering Content Agent V2/);
  }
}));
