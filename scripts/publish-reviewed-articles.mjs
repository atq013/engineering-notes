import { readFile, readdir, lstat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArticle, dailyBudget } from './agent/policy.mjs';
import { verifyCandidate, hash } from './agent/local-policy.mjs';
import { checkGroundedSources } from './agent/mistral-cloud.mjs';

export async function preparePublication(input,root,{write=true}={}){
  const dirs=(await readdir(input,{withFileTypes:true})).filter(e=>e.isDirectory());
  if(dirs.length!==1)throw new Error('Expected exactly one current-run artifact directory');
  const run=join(input,dirs[0].name), review=join(run,'review');
  const report=JSON.parse(await readFile(join(run,'report.json'),'utf8'));
  const manifest=JSON.parse(await readFile(join(review,'manifest.json'),'utf8'));
  if(report.repository!=='atq013/engineering-notes'||report.runId!==dirs[0].name||report.runId!==manifest.runId||report.testFixture!==false||manifest.testFixture!==false||report.provider!=='gemini-api'||!['new','revision','revise','mixed'].includes(report.mode)||report.status!=='ready-for-owner-review')throw new Error('Not a validated live Gemini editorial review bundle');
  if(!Array.isArray(report.checks)||!['validate-content','site-test'].every(name=>report.checks.some(c=>c.name===name&&c.passed===true)))throw new Error('Required checks missing');
  if(report.version===2&&(!Number.isInteger(report.limit)||report.limit<1||report.limit>20||!Number.isInteger(report.selectedBudget)||report.selectedBudget!==dailyBudget(report.date)||report.limit>report.selectedBudget||!Number.isInteger(report.maxApiRequests)||report.maxApiRequests<1||report.maxApiRequests>12||!Number.isInteger(report.apiRequests)||report.apiRequests<1||report.apiRequests>report.maxApiRequests))throw new Error('Invalid V2 daily budget or API request report');
  if(!Array.isArray(manifest.articles)||manifest.articles.length<1||manifest.articles.length>(report.version===2?Math.min(20,report.limit,report.selectedBudget,2*report.apiRequests):2)||JSON.stringify(manifest.articles)!==JSON.stringify(report.accepted))throw new Error('Manifest and report disagree');
  const records=[];
  for(const [dir,origin] of [['src/content/blog','published'],['content-queue','queued']]){
    for(const e of await readdir(join(root,dir),{withFileTypes:true}))if(e.isFile()&&/\.mdx?$/.test(e.name)){const markdown=await readFile(join(root,dir,e.name),'utf8');records.push({origin,path:e.name,markdown,sha256:hash(markdown),article:parseArticle(markdown)});}
  }
  const groups=new Map();for(const e of report.researchEvents||[]){if(typeof e.topic!=='string'||typeof e.url!=='string')continue;const key=JSON.stringify([e.topic,e.targetSlug||null]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push({url:e.url});}
  const research={packs:[...groups].map(([key,references])=>{const [topic,targetSlug]=JSON.parse(key);return {topic,targetSlug,references};})};
  const validated=[];
  for(const a of manifest.articles){
    if(!['new','revision'].includes(a.kind)||!['ai-generated','ai-assisted'].includes(a.attribution)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)||a.path!==`${a.slug}.md`)throw new Error('Only AI-labeled safe Markdown changes may publish');
    const file=join(review,'src','content','blog',a.path);if(!(await lstat(file)).isFile())throw new Error('Invalid artifact file');
    const markdown=await readFile(file,'utf8');if(hash(markdown)!==a.sha256)throw new Error('Artifact digest mismatch');
    const old=records.find(r=>r.origin==='published'&&r.article.data.slug===a.slug);
    if(a.kind==='revision'&&(!old||old.sha256!==a.baseSha256))throw new Error('Revision baseline digest mismatch');
    const verified=verifyCandidate({...a,markdown},records,{mode:report.mode,date:report.date});
    if(verified.path!==a.path||verified.attribution!==a.attribution||verified.title!==a.title||verified.baseSha256!==a.baseSha256)throw new Error('Manifest metadata mismatch');
    const grounding=checkGroundedSources({...a,markdown},research,old?.markdown||'');if(grounding)throw new Error(grounding);
    records.push({origin:'accepted',path:a.path,markdown,article:verified.article});validated.push({...a,markdown});
  }
  if(!write)return {report,validated};
  for(const a of validated)await writeFile(join(root,'src','content','blog',a.path),a.markdown,a.kind==='new'?{flag:'wx'}:undefined);
  return validated.map(a=>`src/content/blog/${a.path}`);
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))){
  const files=await preparePublication(resolve(process.argv[2]||'.engineering-agent/publish-input'),process.cwd());console.log(`Prepared ${files.length} validated new articles for commit`);
}
