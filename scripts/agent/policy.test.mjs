import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, relative } from 'node:path';
import { localClock, dailyBudget, dailyOrder, parseArticle, topicDuplicate, qualityIssues, preparedMarkdown } from './policy.mjs';
import { getProvider } from './providers.mjs';

// A synthetic test-only fixture, independent of the live queue (which can be empty).
const sample = `---
title: "Model asynchronous UI states with discriminated unions"
description: "A fixture for explicit state variants and exhaustiveness checks in a typed application."
date: 2026-11-30
category: Web Development
tags: ["typescript", "state-machines"]
slug: test-state-fixture
attribution: ai-generated
featured: false
---

## Describe the problem

${'This synthetic fixture represents a state transition, explains the assumption behind the transition, and distinguishes the input from the output. '.repeat(7)}

## Choose a concrete approach

${'The example uses typed states to model the transition and discusses how the application can inspect the result before displaying it. '.repeat(7)}

## Evaluate the limitation

${'The trade-off is additional modeling complexity; verify the behavior through independent tests and document the result before selecting an implementation. '.repeat(7)}

## References

- [TypeScript documentation](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
`;
test('PKT scheduling: Monday-Saturday 08:00 through end of day, Sunday never',()=>{
  assert.equal(localClock(new Date('2026-11-30T02:59:59Z')).eligible,false);
  assert.equal(localClock(new Date('2026-11-30T03:00:00Z')).eligible,true);
  assert.equal(localClock(new Date('2026-11-30T06:00:00Z')).eligible,true);
  assert.equal(localClock(new Date('2026-11-30T14:00:00Z')).eligible,true);
  assert.equal(localClock(new Date('2026-11-30T18:59:59Z')).eligible,true);
  assert.equal(localClock(new Date('2026-11-30T19:00:00Z')).eligible,false);
  assert.equal(localClock(new Date('2026-12-05T18:59:59Z')).eligible,true);
  assert.equal(localClock(new Date('2026-12-06T05:30:00Z')).eligible,false);
});
test('daily budget stays within 1â€“20 and retries are stable',()=>{
 const values=Array.from({length:365},(_,i)=>dailyBudget(new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10)));assert.ok(values.every(n=>n>=1&&n<=20));assert.equal(new Set(values).size,20);assert.equal(dailyBudget('2026-11-30'),dailyBudget('2026-11-30'));
 assert.deepEqual(dailyOrder([{name:'a'},{name:'b'}],'2026-11-30'),dailyOrder([{name:'b'},{name:'a'}],'2026-11-30'));
});
test('queue drafts preserve honest attribution when dated for review',()=>{
 const article=parseArticle(sample);const prepared=parseArticle(preparedMarkdown(article,'2026-12-02'));assert.equal(prepared.data.attribution,article.data.attribution);assert.equal(prepared.data.date,'2026-12-02');assert.equal(prepared.body,article.body);assert.deepEqual(qualityIssues(prepared),[]);
});
test('rejects exact and near-duplicate topics',()=>{
 const article=parseArticle(sample);assert.match(topicDuplicate(article,[article]),/duplicate slug/);
 const changed={...article,data:{...article.data,slug:'new-slug',title:article.data.title.toUpperCase()+'!'}};assert.match(topicDuplicate(changed,[article]),/duplicate title/);
 changed.data.title='Model asynchronous UI states using discriminated unions';assert.match(topicDuplicate(changed,[article]),/possible duplicate topic/);
});
test('quality checks reject short, unsafe, unreferenced and unattributed drafts',()=>{
 const article=parseArticle(sample);assert.ok(qualityIssues({...article,body:'## Intro\nA short draft.'}).length>=3);assert.ok(qualityIssues({...article,body:article.body+'\n<script>alert(1)</script>'}).some(s=>s.includes('active markup')));assert.ok(qualityIssues({...article,data:{...article.data,attribution:undefined}}).some(s=>s.includes('attribution')));assert.throws(()=>parseArticle('no frontmatter'));
});
test('queue provider handles empty queues, Markdown only, and unknown adapters',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'en-agent-provider-'));
 try {
  assert.deepEqual(await getProvider('queue')({queueDir:directory}),[]);
  assert.deepEqual(await getProvider('queue')({queueDir:join(directory,'missing')}),[]);
  await writeFile(join(directory,'test-state-fixture.md'),sample);
  await writeFile(join(directory,'instructions.txt'),'ignored');
  await mkdir(join(directory,'nested'));
  await writeFile(join(directory,'nested','ignored.md'),sample);
  const candidates=await getProvider('queue')({queueDir:directory});
  assert.equal(candidates.length,1);assert.equal(candidates[0].name,'test-state-fixture.md');assert.deepEqual(qualityIssues(parseArticle(candidates[0].markdown)),[]);assert.throws(()=>getProvider('unknown'));
 } finally { if(/^en-agent-provider-[^/\\]+$/.test(relative(resolve(tmpdir()),resolve(directory)))) await rm(directory,{recursive:true,force:true}); }
});
