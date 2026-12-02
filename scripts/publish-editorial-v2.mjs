import { writeFile, mkdir, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { preparePublication } from './publish-reviewed-articles.mjs';
import { localClock } from './agent/policy.mjs';
import { publicationWindowOpen } from './agent/editorial-v2.mjs';
const root=process.cwd(), output=resolve('.engineering-agent/publication');
await mkdir(output,{recursive:true});
const report={status:'failed',publicationStatus:'not-pushed',commits:[],published:0};
const run=(command,args,env=process.env)=>{const r=spawnSync(command,args,{cwd:root,stdio:['ignore','pipe','pipe'],encoding:'utf8',env,shell:process.platform==='win32'&&command==='npm.cmd',timeout:10*60*1000,maxBuffer:16*1024*1024});if(r.status!==0||r.error)throw Error(`${command} ${args[0]} failed: ${r.error?.message||r.stderr||r.stdout}`);return r.stdout.trim();};
try{
  const bundle=await preparePublication(resolve(process.argv[2]),root,{write:false});
  if(bundle.report.version!==2)throw Error('V2 publication requires a V2 editorial report');
  Object.assign(report,bundle.report,{status:'failed',publicationStatus:'not-pushed',commits:[],published:0});
  const testDate=process.env.QUEUE_TEST_DATE;
  if(testDate&&(report.provider!=='queue'||report.testBypassBudget!==true||report.date!==testDate||bundle.validated.length!==1||localClock().date!==testDate))throw Error('Invalid or expired scheduler publication test');
  const testTrailer=testDate?['-m',`Engineering-Queue-Test-Date: ${testDate}`]:[];
  if(run('git',['status','--porcelain','--untracked-files=no']))throw Error('Tracked working tree must be clean');
  for(const change of bundle.validated){
    if(!publicationWindowOpen(report))throw Error('Scheduled Pakistan-time publication window closed; no push performed');
    const path=`src/content/blog/${change.path}`;
    await writeFile(join(root,path),change.markdown,change.kind==='new'?{flag:'wx'}:undefined);
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!['PUBLISH_TOKEN','GEMINI_API_KEY','MISTRAL_API_KEY','GOOGLE_API_KEY','OPENAI_API_KEY'].includes(k.toUpperCase())));
    const npm=process.env.npm_execpath;
    const testArgs=npm?[npm,'test']:['test'];
    const log=run(npm?process.execPath:process.platform==='win32'?'npm.cmd':'npm',testArgs,env);await writeFile(join(output,`${change.slug}.log`),log+'\n');
    const paths=change.queuePath?[change.queuePath,path]:[path];
    if(change.queuePath)await unlink(join(root,change.queuePath));
    run('git',['add','--',...paths]);
    if(run('git',['diff','--cached','--name-only','--no-renames']).split(/\r?\n/).sort().join('\n')!==paths.sort().join('\n'))throw Error('Unexpected staged changes');
    run('git',['-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com','commit','--author','atq013 <attiqueurrehman013@gmail.com>','-m',`content: ${change.kind==='new'?'publish':'improve'} ${change.slug}`,'-m',`Published automatically by Engineering Content Agent V2 for repository maintainer Attique Ur Rehman (@atq013). Attribution: ${change.attribution}.`,'-m',change.rationale.replace(/[\r\n]+/g,' '),'-m',`Engineering-Editorial-Date: ${bundle.report.date}`,...testTrailer]);
    report.commits.push({sha:run('git',['rev-parse','HEAD']),slug:change.slug,kind:change.kind,status:'local-validated'});
  }
  if(!publicationWindowOpen(report))throw Error('Scheduled Pakistan-time publication window closed; no push performed');
  if(testDate&&localClock().date!==testDate)throw Error('Scheduler publication test expired before push');
  const token=process.env.PUBLISH_TOKEN;if(!token)throw Error('Publication token missing');
  const auth=Buffer.from(`x-access-token:${token}`).toString('base64');
  console.log(`::add-mask::${auth}`);
  // A single non-force push publishes the independently tested commit chain atomically.
  try{run('git',['-c',`http.https://github.com/.extraheader=AUTHORIZATION: basic ${auth}`,'push','origin','HEAD:refs/heads/main']);}catch{throw Error('Non-force push failed; no confirmed publication. Inspect repository head before retrying.');}
  report.status='published';report.publicationStatus='pushed';report.published=report.commits.length;report.publishedNewArticles=report.commits.filter(c=>c.kind==='new').map(c=>c.slug);report.publishedUpdatedArticles=report.commits.filter(c=>c.kind==='revision').map(c=>c.slug);for(const c of report.commits)c.status='pushed';
}catch(error){report.publicationError=String(error.message).slice(0,2000);process.exitCode=1;console.error(report.publicationError);}
finally{
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
  const lines=['# Engineering Content Agent V2 publication',`Status: ${report.publicationStatus}`,`Editorial budget: ${report.selectedBudget??'unknown'}; API requests: ${report.apiRequests??'unknown'}; published: ${report.published}`,'## Commits',...report.commits.map(c=>`- ${c.kind}: ${c.slug} â€” ${c.sha} (${c.status})`),'## Rejected',...(report.rejected||[]).map(c=>`- ${c.slug}: ${c.reason}`),...(report.publicationError?[`Error: ${report.publicationError}`]:[])];
  await writeFile(join(output,'report.md'),lines.join('\n')+'\n');if(process.env.GITHUB_STEP_SUMMARY){const {appendFile}=await import('node:fs/promises');await appendFile(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n');}
}
