import { readFile, readdir, lstat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArticle } from './agent/policy.mjs';
import { verifyCandidate, hash } from './agent/local-policy.mjs';
import { checkGroundedSources } from './agent/mistral-cloud.mjs';

export async function preparePublication(input,root){
  const dirs=(await readdir(input,{withFileTypes:true})).filter(e=>e.isDirectory());
  if(dirs.length!==1)throw new Error('Expected exactly one current-run artifact directory');
  const run=join(input,dirs[0].name), review=join(run,'review');
  const report=JSON.parse(await readFile(join(run,'report.json'),'utf8'));
  const manifest=JSON.parse(await readFile(join(review,'manifest.json'),'utf8'));
  if(report.repository!=='atq013/engineering-notes'||report.runId!==dirs[0].name||report.runId!==manifest.runId||report.testFixture!==false||manifest.testFixture!==false||report.provider!=='gemini-api'||report.mode!=='new'||report.status!=='ready-for-owner-review')throw new Error('Not a validated live Gemini new-article review bundle');
  if(!Array.isArray(report.checks)||!['validate-content','site-test'].every(name=>report.checks.some(c=>c.name===name&&c.passed===true)))throw new Error('Required checks missing');
  if(!Array.isArray(manifest.articles)||manifest.articles.length<1||manifest.articles.length>2||JSON.stringify(manifest.articles)!==JSON.stringify(report.accepted))throw new Error('Manifest and report disagree');
  const records=[];
  for(const [dir,origin] of [['src/content/blog','published'],['content-queue','queued']]){
    for(const e of await readdir(join(root,dir),{withFileTypes:true}))if(e.isFile()&&/\.mdx?$/.test(e.name)){const markdown=await readFile(join(root,dir,e.name),'utf8');records.push({origin,path:e.name,markdown,article:parseArticle(markdown)});}
  }
  const groups=new Map();for(const e of report.researchEvents||[]){if(typeof e.topic!=='string'||typeof e.url!=='string')continue;if(!groups.has(e.topic))groups.set(e.topic,[]);groups.get(e.topic).push({url:e.url});}
  const research={packs:[...groups].map(([topic,references])=>({topic,references}))};
  const validated=[];
  for(const a of manifest.articles){
    if(a.kind!=='new'||a.attribution!=='ai-generated'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)||a.path!==`${a.slug}.md`)throw new Error('Only AI-labeled new Markdown articles may publish');
    const file=join(review,'src','content','blog',a.path);if(!(await lstat(file)).isFile())throw new Error('Invalid artifact file');
    const markdown=await readFile(file,'utf8');if(hash(markdown)!==a.sha256)throw new Error('Artifact digest mismatch');
    const verified=verifyCandidate({...a,markdown},records,{mode:'new',date:report.date});
    const grounding=checkGroundedSources({...a,markdown},research);if(grounding)throw new Error(grounding);
    records.push({origin:'published',path:a.path,markdown,article:verified.article});validated.push({path:a.path,markdown});
  }
  for(const a of validated)await writeFile(join(root,'src','content','blog',a.path),a.markdown,{flag:'wx'});
  return validated.map(a=>`src/content/blog/${a.path}`);
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))){
  const files=await preparePublication(resolve(process.argv[2]||'.engineering-agent/publish-input'),process.cwd());console.log(`Prepared ${files.length} validated new articles for commit`);
}
