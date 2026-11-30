import { mkdir, mkdtemp, cp, readdir, readFile, writeFile, unlink, rm, appendFile, rename } from 'node:fs/promises';
import { join, resolve, basename, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { validateContent } from './validate-content.mjs';
import { getProvider } from './agent/providers.mjs';
import { localClock, dailyBudget, dailyOrder, parseArticle, topicDuplicate, qualityIssues, preparedMarkdown } from './agent/policy.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const source = join(root,'src','content','blog');
const args = new Set(process.argv.slice(2));
if ([...args].some(arg=>arg !== '--dry-run')) throw new Error('Only --dry-run is supported. Provider: ENGINEERING_CONTENT_PROVIDER.');
const dryRun = args.has('--dry-run');
const provider = process.env.ENGINEERING_CONTENT_PROVIDER || 'queue';
const started = new Date(), clock = localClock(started);
const runId = `${clock.date}-${started.toISOString().replace(/[:.]/g,'-')}`;
const output = resolve(root,'.engineering-agent','runs',runId);
const report = { repository:'atq013/engineering-notes', branch:'main', timezone:'Asia/Karachi', date:clock.date, startedAt:started.toISOString(), localStart:clock.time, dryRun, provider, budget:dailyBudget(clock.date), status:'started', accepted:[], skipped:[], checks:[], published:0, commits:[], deployment:'not requested' };
let staging;
const confirmed = [];
async function loadIndex(dir) {
  const records=[];
  for (const item of await readdir(dir,{withFileTypes:true})) {
    const file=join(dir,item.name);
    if(item.isDirectory()) records.push(...await loadIndex(file));
    else if(item.isFile() && /\.(md|mdx)$/i.test(item.name)) records.push(parseArticle(await readFile(file,'utf8')));
  }
  return records;
}
async function check(command, cwd) {
  const commandArgs = command === 'validate:content' ? ['run','validate:content'] : ['test'];
  // Only fixed commands above are passed to the Windows shell. No provider data is interpolated.
  const npmCli=process.env.npm_execpath;
  const result=spawnSync(npmCli?process.execPath:process.platform==='win32'?'npm.cmd':'npm',npmCli?[npmCli,...commandArgs]:commandArgs,{cwd,encoding:'utf8',shell:!npmCli&&process.platform==='win32',timeout:15*60*1000,maxBuffer:12*1024*1024,env:{...process.env,CI:'true'}});
  const log=`${result.stdout||''}\n${result.stderr||''}\n${result.error?.message||''}`;
  await writeFile(join(output,`${command.replace(':','-')}.log`),log);
  const passed=result.status===0 && !result.error;
  report.checks.push({ command: `npm ${commandArgs.join(' ')}`, passed, exitCode:result.status });
  console.log(`${command}: ${passed?'passed':'failed'}`);
  return passed;
}
function markdownReport() {
  const safe = text => String(text).replace(/[\r\n]+/g,' ').replace(/\|/g,'\\|').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  return [`# Engineering Content Agent — ${report.date}`, '', `- Status: **${safe(report.status)}**`, `- Provider: ${safe(report.provider)}; mode: ${dryRun?'dry-run':'owner review'}`, `- Started (PKT): ${report.localStart}; budget: ${report.budget}; accepted: ${report.accepted.length}; skipped: ${report.skipped.length}`, `- Publication: 0 commits, 0 articles published, no deployment.`, '', '## Candidates', ...(report.accepted.length?report.accepted.map(a=>`- ${safe(a.title)} — ${safe(a.slug)} (${safe(a.attribution)})`):['- None']), '', '## Skipped', ...(report.skipped.length?report.skipped.map(a=>`- ${safe(a.name)}: ${safe(a.reason)}`):['- None']), '', '## Validation', ...(report.checks.length?report.checks.map(c=>`- ${safe(c.command)}: ${c.passed?'PASS':'FAIL'}`):['- Not run']), ...(report.error?['','## Error',safe(report.error)]:[]), '', 'Drafts are not published. Quality and similarity checks are heuristic; the maintainer must verify references, technical claims, and semantic uniqueness.'].join('\n')+'\n';
}
await mkdir(output,{recursive:true});
try {
  if (!dryRun && !clock.eligible) { report.status='skipped-outside-window'; }
  else {
    const baseline=await validateContent(source);
    if(baseline.errors.length) throw new Error(`Existing site content is invalid: ${baseline.errors.join('; ')}`);
    const index=await loadIndex(source);
    const candidates=dailyOrder(await getProvider(provider)({queueDir:join(root,'content-queue'),date:clock.date,budget:report.budget}),clock.date);
    staging=await mkdtemp(join(root,'.engineering-agent','work-')); 
    const site=join(staging,'site'); await mkdir(site);
    for(const entry of ['src','public','scripts','package.json','package-lock.json','astro.config.mjs','tsconfig.json']) await cp(join(root,entry),join(site,entry),{recursive:true});
    // Node and npm resolve installed dependencies through the ancestor checkout.
    const blog=join(site,'src','content','blog');
    for(const candidate of candidates) {
      const skip=reason=>report.skipped.push({name:candidate.name,reason});
      if(confirmed.length>=report.budget) { skip('daily budget reached; remains queued'); continue; }
      let article;
      try { article=parseArticle(candidate.markdown); } catch(error) { skip(error.message); continue; }
      const issues=qualityIssues(article);
      if(issues.length) { skip(issues.join('; ')); continue; }
      if(candidate.name!==`${article.data.slug}.md` || basename(candidate.name)!==candidate.name) { skip('filename does not match slug'); continue; }
      const duplicate=topicDuplicate(article,index); if(duplicate) { skip(duplicate); continue; }
      const target=join(blog,candidate.name);
      // Validate the original frontmatter before assigning a preparation date.
      const original=candidate.markdown;
      try { await writeFile(target,original,{flag:'wx'}); } catch(error) { if(error.code==='EEXIST') {skip('target already exists');continue;} throw error; }
      const validation=await validateContent(blog);
      if(validation.errors.length) { await unlink(target); skip(validation.errors.join('; ')); continue; }
      const markdown=preparedMarkdown(article,clock.date); await writeFile(target,markdown);
      index.push(article); confirmed.push({name:candidate.name,markdown,slug:article.data.slug,title:article.data.title,attribution:article.data.attribution});
    }
    const contentPassed=await check('validate:content',site);
    const testsPassed=await check('test',site);
    if(!contentPassed || !testsPassed) throw new Error('Validation or full site tests failed. No review drafts released.');
    report.accepted=confirmed.map(({name,slug,title,attribution})=>({name,slug,title,attribution}));
    const finish=localClock();
    if(!dryRun && (!finish.eligible || finish.date!==clock.date)) report.status='skipped-window-closed';
    else if(dryRun) report.status='dry-run-passed';
    else if(!confirmed.length) report.status='no-eligible-content';
    else {
      const release=join(staging,'review');
      const drafts=join(release,'src','content','blog'); await mkdir(drafts,{recursive:true});
      for(const candidate of confirmed) await writeFile(join(drafts,candidate.name),candidate.markdown,{flag:'wx'});
      if (!localClock().eligible) report.status='skipped-window-closed';
      else { await rename(release,join(output,'review')); report.status='ready-for-owner-review'; }
    }
  }
} catch(error) { report.status='failed'; report.error=error.message; process.exitCode=1; console.error(error); }
finally {
  // Remove only the freshly-created ignored staging directory; never the checkout or queue.
  if(staging) { const rel=relative(resolve(root,'.engineering-agent'),resolve(staging)); if(!isAbsolute(rel)&&!rel.includes('..')&&/^work-[^/\\]+$/.test(rel)) { await rm(staging,{recursive:true,force:true,maxRetries:8,retryDelay:250}).catch(e=>{report.cleanupWarning=e.message;console.warn('Temporary cleanup:',e.message)}); } }
  report.finishedAt=new Date().toISOString();
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
  await writeFile(join(output,'report.md'),markdownReport());
  if(process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,markdownReport());
  console.log(`Report: ${output}\nStatus: ${report.status}; accepted: ${report.accepted.length}; skipped: ${report.skipped.length}; published: 0`);
}
