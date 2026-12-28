import {test} from 'node:test';
import assert from 'node:assert/strict';
import {editorialPlan,batches,countedFetch,publicationWindowOpen} from './editorial-v2.mjs';
test('daily budget is stable, bounded, and not a mandatory output target',()=>{const date='2026-11-30';const a=editorialPlan({date,scheduled:true,count:1,env:{}});assert.deepEqual(a,editorialPlan({date,scheduled:true,count:20,env:{}}));assert.equal(a.limit,a.selectedBudget);assert.equal(a.maxApiRequests,3);assert.equal(editorialPlan({date,scheduled:true,count:1,publishedToday:a.selectedBudget,env:{}}).limit,0);assert.ok(a.selectedBudget>=1&&a.selectedBudget<=20);assert.ok(editorialPlan({date,scheduled:false,count:1,env:{}}).limit<=1);assert.throws(()=>editorialPlan({date,scheduled:true,count:1,env:{ENGINEERING_MAX_API_REQUESTS:'21'}}));});
test('bounded batching and actual requests including failed responses',async()=>{assert.deepEqual(batches([1,2,3,4,5]),[[1,2],[3,4],[5]]);const report={apiRequests:0,maxApiRequests:2};let calls=0;const request=countedFetch(report,async()=>{calls++;throw Error('quota');});await assert.rejects(request(),/quota/);await assert.rejects(request(),/quota/);await assert.rejects(request(),/ceiling/);assert.equal(calls,2);assert.equal(report.apiRequests,2);});
import { gatherResearch, checkGroundedSources } from './mistral-cloud.mjs';
import { researchPacks } from './research-catalog.mjs';
import { parseArticle } from './policy.mjs';
test('mixed research prioritizes a published matching revision with distinct new evidence',async()=>{const pack=researchPacks[0];const markdown=`---\ntitle: JavaScript cancellation and request lifetimes\ndescription: Learn how request cancellation works in JavaScript applications.\nslug: existing-topic\n---\n${pack.urls.map(u=>`[ref](${u})`).join('\n')}`;const research=await gatherResearch({records:[{origin:'published',path:'existing-topic.md',article:parseArticle(markdown),markdown}],date:'2026-11-30',mode:'mixed',limit:2,expanded:true,fetcher:async()=>new Response('<main>'+ 'primary technical reference '.repeat(40)+'</main>',{headers:{'content-type':'text/html'}})});assert.equal(research.packs[0].targetSlug,'existing-topic');assert.equal(research.packs.length,2);const single=await gatherResearch({records:[{origin:'published',path:'existing-topic.md',article:parseArticle(markdown),markdown}],date:'2026-11-30',mode:'mixed',limit:1,expanded:true,fetcher:async()=>new Response('<main>'+ 'primary technical reference '.repeat(40)+'</main>',{headers:{'content-type':'text/html'}})});assert.equal(single.packs.length,1);assert.equal(single.packs[0].targetSlug,undefined,'One-candidate mixed runs should prefer an unused new topic');const candidate={kind:'revision',slug:'existing-topic',markdown,sources:pack.urls.map(url=>({url}))};assert.equal(checkGroundedSources(candidate,research,markdown),null);assert.match(checkGroundedSources({...candidate,slug:'different-topic'},research,markdown),/target/);});

import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { parseOptions } from './local-policy.mjs';
test('workflow routes scheduled runs to V2 planning and publication with adequate time limits',()=>{
  const workflow=parse(readFileSync(new URL('../../.github/workflows/engineering-content-agent.yml',import.meta.url),'utf8'));
  assert.equal(workflow.concurrency.group,'engineering-content-agent-main');
  assert.equal(workflow.concurrency['cancel-in-progress'],false);
  assert.equal(workflow.permissions.contents,'read');
  const {prepare,publish}=workflow.jobs;
  const live=prepare.steps.find(s=>s.id==='live');
  const scheduled=live.run.match(/npm run agent:queue-cloud -- (.*--scheduled[^\r\n]*)/)[1];
  assert.doesNotMatch(scheduled,/--count/);
  const options=parseOptions(['--provider=queue','--mode=new',...scheduled.trim().split(/\s+/)]);
  assert.equal(options.mode,'new');assert.equal(options.scheduled,true);
  const date=Array.from({length:28},(_,i)=>`2026-12-${String(i+1).padStart(2,'0')}`).find(date=>editorialPlan({date,...options,env:{}}).limit>2);
  assert.ok(date);assert.ok(editorialPlan({date,...options,env:{}}).limit>2);
  assert.equal(editorialPlan({date,...options,queue:true,env:{}}).maxApiRequests,0);
  assert.deepEqual(Object.keys(live.env),['PRODUCTION_SCHEDULE','CANDIDATE_COUNT','TEST_BYPASS_BUDGET']);
  assert.equal(workflow.on.workflow_dispatch.inputs.test_bypass_budget.default,false);
  assert.match(live.run,/workflow_dispatch.*TEST_BYPASS_BUDGET/);
  assert.match(live.run,/--count=1 --test-bypass-budget/);
  assert.equal(workflow.on.schedule,undefined);
  assert.equal(workflow.on.workflow_dispatch.inputs.production_schedule.default,false);
  assert.match(workflow.jobs.trigger.steps[0].run,/PRODUCTION_SCHEDULE.*CLOUD_ENABLED/);
  assert.match(live.run,/PRODUCTION_SCHEDULE.*then\s+npm run agent:queue-cloud -- --scheduled/);
  const queueBudget = editorialPlan({date,...options,queue:true,env:{}}).selectedBudget;
  assert.ok(queueBudget >= 1 && queueBudget <= 5);
  const budgets = new Set(Array.from({length:28},(_,i)=>{
    const day = `2026-12-${String(i+1).padStart(2,'0')}`;
    return editorialPlan({date:day,...options,queue:true,env:{}}).selectedBudget;
  }));
  assert.deepEqual([...budgets].sort(),[1,2,3,4,5]);
  assert.equal(editorialPlan({date,...options,queue:true,publishedToday:queueBudget}).limit,0);
  assert.match(publish.if,/ENGINEERING_QUEUE_SCHEDULE_ENABLED/);
  assert.equal(prepare.steps[0].with['fetch-depth'],0);
  assert.match(prepare.outputs.base_sha,/steps\.base\.outputs\.sha/);
  assert.match(publish.steps[0].with.ref,/needs\.prepare\.outputs\.base_sha/);
  assert.deepEqual(publish.needs,['trigger','prepare']);assert.equal(prepare.needs,'trigger');assert.match(prepare.if,/needs\.trigger\.outputs\.proceed/);assert.equal(workflow.jobs.trigger.outputs.proceed, '${{ steps.inspect.outputs.proceed }}');assert.match(publish.if,/needs\.prepare\.outputs\.ready == 'true'/);assert.match(publish.if,/ENGINEERING_AUTO_PUBLISH/);
  assert.equal(publish.permissions.contents,'write');
  assert.equal(publish.steps.filter(s=>s.run?.includes('scripts/publish-editorial-v2.mjs')).length,1);
  assert.ok(publish.steps.every(s=>!s.run?.includes('git commit')));
  assert.ok(publish.steps.some(s=>s.if==='always()'&&s.with?.path==='.engineering-agent/publication/'));
  assert.ok(prepare['timeout-minutes']>=60);assert.ok(publish['timeout-minutes']>=20*10+20);
});

test('manual queue test can publish one article after the daily budget is spent',()=>{
  const date='2026-12-02';
  const options=parseOptions(['--provider=queue','--mode=new','--count=1','--test-bypass-budget']);
  const input={...options,date,queue:true,publishedToday:1};
  assert.equal(editorialPlan({...input,testBypassBudget:false}).limit,0);
  assert.deepEqual(editorialPlan(input),{selectedBudget:1,limit:1,maxApiRequests:0,testBypassBudget:true});
  assert.throws(()=>editorialPlan({...input,scheduled:true}),/manual queue/);
  assert.throws(()=>editorialPlan({...input,count:2}),/count=1/);
  assert.throws(()=>parseOptions(['--provider=queue','--mode=new','--count=1','--scheduled','--test-bypass-budget']),/manual queue/);
});
test('scheduled publication permits late same-day runs but not midnight rollover or Sunday',()=>{
  const report={scheduled:true,date:'2026-12-01'};
  assert.equal(publicationWindowOpen(report,new Date('2026-12-01T02:59:59Z')),false);
  assert.equal(publicationWindowOpen(report,new Date('2026-12-01T03:00:00Z')),true);
  assert.equal(publicationWindowOpen(report,new Date('2026-12-01T06:00:00Z')),true);
  assert.equal(publicationWindowOpen(report,new Date('2026-12-01T18:59:59Z')),true);
  assert.equal(publicationWindowOpen(report,new Date('2026-12-01T19:00:00Z')),false);
  assert.equal(publicationWindowOpen(report,new Date('2026-12-02T05:15:00Z')),false);
  assert.equal(publicationWindowOpen({scheduled:true,date:'2026-12-06'},new Date('2026-12-06T05:15:00Z')),false);
  assert.equal(publicationWindowOpen({scheduled:false},new Date('2026-12-01T02:00:00Z')),true);
});

test('Pages deploys from main pushes and the exact successfully published commit',()=>{
  const agent=parse(readFileSync(new URL('../../.github/workflows/engineering-content-agent.yml',import.meta.url),'utf8'));
  const pages=parse(readFileSync(new URL('../../.github/workflows/pages.yml',import.meta.url),'utf8'));
  const {publish,deploy_pages:deploy}=agent.jobs;
  assert.deepEqual(pages.on.push.branches,['main']);
  assert.ok(Object.hasOwn(pages.on,'workflow_dispatch'));
  assert.equal(pages.on.workflow_call.inputs.source_ref.required,true);
  assert.equal(deploy.needs,'publish');
  assert.match(deploy.if,/needs\.publish\.result == 'success'/);
  assert.match(deploy.if,/needs\.publish\.outputs\.published_sha != ''/);
  assert.equal(deploy.uses,'./.github/workflows/pages.yml');
  assert.equal(publish.outputs.published_sha,'${{ steps.published.outputs.sha }}');
  assert.equal(deploy.with.source_ref,'${{ needs.publish.outputs.published_sha }}');
  assert.equal(pages.jobs.build.steps[0].with.ref,'${{ inputs.source_ref || github.sha }}');
  assert.deepEqual(deploy.permissions,pages.permissions);
});

test('all installation jobs verify reviewed build inputs before npm ci',()=>{
  const agent=parse(readFileSync(new URL('../../.github/workflows/engineering-content-agent.yml',import.meta.url),'utf8'));
  const pages=parse(readFileSync(new URL('../../.github/workflows/pages.yml',import.meta.url),'utf8'));
  assert.equal(agent.jobs.prepare.steps[0].with.ref,'${{ github.sha }}');
  for(const job of [agent.jobs.prepare,agent.jobs.publish,pages.jobs.build]){
    const guard=job.steps.findIndex(step=>step.run==='node .github/scripts/build-preflight.mjs');
    const install=job.steps.findIndex(step=>step.run==='npm ci');
    assert.ok(guard>=0 && install>guard);
    assert.equal(job.steps[0].with['persist-credentials'],false);
    assert.ok(!job.steps.some(step=>step.run?.includes('npm install')));
  }
});
