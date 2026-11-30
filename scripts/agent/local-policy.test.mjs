import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseArticle } from './policy.mjs';
import { hash, parseOptions, verifyCandidate, meaningfulRevision, hasConstraintSection } from './local-policy.mjs';
import { fixtureCandidates } from './local-fixture.mjs';
import { webSearchEvidence, redact, outputSchema } from './codex-local.mjs';
import { makeGenerationPrompt, makeRepairPrompt } from './local-prompt.mjs';
import { validateWithRepairs, isCorrectableFailure } from './local-retry.mjs';
const date='2026-11-30';
const markdown=await readFile(new URL('../../src/content/blog/server-rendering-static-pages.md',import.meta.url),'utf8');
const record={origin:'published',path:'server-rendering-static-pages.md',markdown,article:parseArticle(markdown),sha256:hash(markdown)};
const records=[record];
const [fresh,revision]=fixtureCandidates(records,date,'mixed');
const opts={mode:'mixed',date};
test('options validate mode, count, scheduled and fixture separation',()=>{assert.deepEqual(parseOptions(['--mode=revise','--count=1']),{mode:'revise',count:1,scheduled:false,testFixture:false,provider:'codex'});assert.throws(()=>parseOptions(['--count=21']));assert.throws(()=>parseOptions(['--scheduled','--test-fixture']));assert.throws(()=>parseOptions(['--mode=unknown']));});
test('new and substantive revision candidates pass policy with correct attribution',()=>{assert.equal(verifyCandidate(fresh,records,opts).baseSha256,null);const r=verifyCandidate(revision,records,opts);assert.equal(r.baseSha256,record.sha256);assert.equal(r.attribution,'ai-generated');assert.equal(r.path,record.path);});
test('reject duplicate, pending revision, unchanged or cosmetic edits',()=>{assert.throws(()=>verifyCandidate(fresh,[...records,{origin:'queued',article:parseArticle(fresh.markdown)}],opts),/duplicate slug/);assert.throws(()=>verifyCandidate(revision,[...records,{origin:'pending',article:parseArticle(revision.markdown)}],opts),/pending/);assert.throws(()=>verifyCandidate({...revision,markdown},records,opts),/substantive/);assert.equal(meaningfulRevision('An example sentence.', 'AN example sentence!'),false);});
test('reject attribution downgrades and changed revision date',()=>{assert.throws(()=>verifyCandidate({...fresh,markdown:fresh.markdown.replace('ai-generated','human-written')},records,opts),/ai-generated/);assert.throws(()=>verifyCandidate({...revision,markdown:revision.markdown.replace('ai-generated','ai-assisted')},records,opts),/attribution/);assert.throws(()=>verifyCandidate({...revision,markdown:revision.markdown.replace('2026-11-30','2026-12-01')},records,opts),/date/);});
test('reject path traversal, bad URL, absent link and invalid mode',()=>{assert.throws(()=>verifyCandidate({...fresh,slug:'../untrusted'},records,opts));assert.throws(()=>verifyCandidate({...fresh,sources:[{url:'https://localhost/x',note:'This source is not public.'},fresh.sources[1]]},records,opts),/public HTTPS/);assert.throws(()=>verifyCandidate({...fresh,sources:[{url:'https://example.org/missing',note:'This source has no Markdown link.'},fresh.sources[1]]},records,opts),/missing exact/);assert.throws(()=>verifyCandidate(fresh,records,{mode:'revise',date}),/mode/);});
test('web search evidence only accepts completed structured events, logs redact tokens',()=>{const events=[{type:'item.started',item:{type:'web_search',query:'not done'}},{type:'item.completed',item:{type:'web_search',query:'verified docs'}},{type:'item.completed',item:{type:'agent_message',text:'I searched'}}].map(JSON.stringify).join('\n');assert.deepEqual(webSearchEvidence(events),[{query:'verified docs',type:'web_search'}]);assert.equal(redact('Bearer abc.def_123'),'Bearer [REDACTED]');assert.ok(outputSchema.required.includes('candidates'));});


test('local gate requires a substantive explicit constraints section, not a heading or keyword alone',()=>{
  assert.equal(hasConstraintSection('## Trade-offs and limitations\n\nThe trade-off is complexity. The limitation is memory.'),false);
  assert.equal(hasConstraintSection(parseArticle(fresh.markdown).body),true);
  const renamed=fresh.markdown.replace('## Understand the limitation','## Review the approach').replace('## Keep the evidence separate','## Additional information');
  assert.throws(()=>verifyCandidate({...fresh,markdown:renamed},records,opts),/missing dedicated trade-off/);
});
test('generation and repair prompts repeat mandatory section and full validator contract',()=>{
  const prompt=makeGenerationPrompt({mode:'new',date,limit:1,inventory:[]});
  for(const required of ['## Trade-offs and limitations','at least 80 words','singular words','2–8 distinct public HTTPS','25 characters','no duplicate keys or extra fields'])assert.ok(prompt.includes(required),required);
  const repair=makeRepairPrompt({mode:'new',date,failures:[{candidate:fresh,reason:'no explicit trade-off or limitation'}],inventory:[]});
  assert.match(repair,/no explicit trade-off or limitation/);assert.match(repair,/exactly the same kind and slug/);assert.match(repair,/## Trade-offs and limitations/);
});
test('targeted repair revalidates full candidate and succeeds after fixing explicit section',async()=>{
  const bad={...fresh,markdown:fresh.markdown.replace('## Understand the limitation','## Review the approach')};
  let calls=0;const result=await validateWithRepairs([bad],{validate:async c=>{try{return {ok:true,value:verifyCandidate(c,records,opts)}}catch(e){return {ok:false,reason:e.message}}},repair:async failures=>{calls++;assert.equal(failures.length,1);assert.match(failures[0].reason,/dedicated trade-off/);return [fresh]}});
  assert.equal(calls,1);assert.equal(result.accepted.length,1);assert.equal(result.rejected.length,0);assert.deepEqual(result.history.map(x=>x.passed),[false,true]);
});
test('retry maximum is two, noncorrectable duplicate excluded, valid candidate retained',async()=>{
  const fixed={kind:'new',slug:'valid'},bad={kind:'new',slug:'needs-edit'},dupe={kind:'new',slug:'duplicate'};let calls=0;
  const result=await validateWithRepairs([fixed,bad,dupe],{validate:async c=>c.slug==='valid'?{ok:true,value:c}:{ok:false,reason:c.slug==='duplicate'?'duplicate slug: old':'no explicit trade-off or limitation'},repair:async failures=>{calls++;assert.deepEqual(failures.map(x=>x.slug),['needs-edit']);return [bad]}});
  assert.equal(calls,2);assert.equal(result.revisionAttempts,2);assert.deepEqual(result.accepted,[fixed]);assert.equal(result.rejected.length,2);assert.equal(isCorrectableFailure('possible duplicate topic: other'),false);assert.equal(isCorrectableFailure('active markup or executable content outside fenced examples'),false);
});
test('usage exhaustion or other repair error stops immediately without fallback',async()=>{
  let calls=0;const bad={kind:'new',slug:'retry'};
  const result=await validateWithRepairs([bad],{validate:async()=>({ok:false,reason:'no explicit trade-off or limitation'}),repair:async()=>{calls++;throw new Error('Codex usage allowance reached')}});
  assert.equal(calls,1);assert.equal(result.revisionAttempts,1);assert.equal(result.accepted.length,0);assert.match(result.stopReason,/usage allowance/);assert.equal(result.rejected.length,1);
});
test('unexpected new topics from repair rejected, and closed time window prevents revision call',async()=>{
  const bad={kind:'new',slug:'retry'};const validate=async()=>({ok:false,reason:'no explicit trade-off or limitation'});
  let result=await validateWithRepairs([bad],{validate,repair:async()=>[{kind:'new',slug:'unrelated'}]});assert.match(result.stopReason,/unexpected/);assert.equal(result.accepted.length,0);
  result=await validateWithRepairs([bad],{validate,repair:async()=>{throw new Error('must not call')},canContinue:()=>false});assert.equal(result.revisionAttempts,0);assert.match(result.stopReason,/window closed/);
});
