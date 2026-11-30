import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fixtureCandidates } from './agent/local-fixture.mjs';
import { verifyCandidate } from './agent/local-policy.mjs';
import { preparePublication } from './publish-reviewed-articles.mjs';
const date='2026-11-30',runId='test-run';
async function setup(){const root=await mkdtemp(join(tmpdir(),'en-publish-'));const input=join(root,'input'),run=join(input,runId),review=join(run,'review');for(const d of [join(root,'src/content/blog'),join(root,'content-queue'),join(review,'src/content/blog')])await mkdir(d,{recursive:true});const candidate=fixtureCandidates([],date,'new')[0];const {markdown,article,...entry}=verifyCandidate(candidate,[],{mode:'new',date});const report={repository:'atq013/engineering-notes',runId,provider:'gemini-api',mode:'new',testFixture:false,status:'ready-for-owner-review',date,checks:['validate-content','site-test'].map(name=>({name,passed:true})),accepted:[entry],researchEvents:entry.sources.map(s=>({topic:'test-only',url:s.url}))};await writeFile(join(run,'report.json'),JSON.stringify(report));await writeFile(join(review,'manifest.json'),JSON.stringify({runId,testFixture:false,articles:[entry]}));const file=join(review,'src/content/blog',entry.path);await writeFile(file,markdown);return {root,input,run,report,file,entry,markdown};}
async function fixture(fn){const f=await setup();try{await fn(f);}finally{if(/^en-publish-[^/\\]+$/.test(relative(resolve(tmpdir()),resolve(f.root))))await rm(f.root,{recursive:true,force:true});}}
test('validated bundle stages only new article, no overwrite',()=>fixture(async f=>{assert.deepEqual(await preparePublication(f.input,f.root),[`src/content/blog/${f.entry.path}`]);assert.equal(await readFile(join(f.root,'src/content/blog',f.entry.path),'utf8'),f.markdown);await assert.rejects(preparePublication(f.input,f.root));}));
test('fixture and failed checks cannot publish',()=>fixture(async f=>{f.report.testFixture=true;await writeFile(join(f.run,'report.json'),JSON.stringify(f.report));await assert.rejects(preparePublication(f.input,f.root),/Not a validated/);f.report.testFixture=false;f.report.checks[0].passed=false;await writeFile(join(f.run,'report.json'),JSON.stringify(f.report));await assert.rejects(preparePublication(f.input,f.root),/Required checks/);}));
test('changed artifact file cannot publish',()=>fixture(async f=>{await writeFile(f.file,f.markdown+'tampered');await assert.rejects(preparePublication(f.input,f.root),/digest mismatch/);}));
