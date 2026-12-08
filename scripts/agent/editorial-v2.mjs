import { dailyBudget, localClock } from './policy.mjs';
export const BATCH_SIZE=2;
export function editorialDailyBudget(date, { queue, scheduled }) {
  return dailyBudget(date, queue && scheduled ? 5 : 20);
}

export function editorialPlan({date,scheduled,count,publishedToday=0,env=process.env,queue=false,testBypassBudget=false}){
  const selectedBudget=editorialDailyBudget(date, { queue, scheduled });
  if(testBypassBudget){
    if(!queue||scheduled||count!==1)throw new Error('Budget bypass requires a manual queue run with count=1.');
    return {selectedBudget,limit:1,maxApiRequests:0,testBypassBudget:true};
  }
  const limit=Math.max(0,Math.min(selectedBudget-publishedToday,scheduled?20:count));
  if(queue)return {selectedBudget,limit,maxApiRequests:0};
  const raw=env.ENGINEERING_MAX_API_REQUESTS||'3';
  if(!/^(?:[1-9]|1[0-2])$/.test(raw))throw new Error('ENGINEERING_MAX_API_REQUESTS must be 1â€“12');
  return {selectedBudget,limit,maxApiRequests:Number(raw)};
}
export function batches(items,size=BATCH_SIZE){const result=[];for(let i=0;i<items.length;i+=size)result.push(items.slice(i,i+size));return result;}
export function countedFetch(report,fetcher=fetch){return async (...args)=>{if(report.apiRequests>=report.maxApiRequests)throw new Error('Configured API request ceiling reached; stop without retry');report.apiRequests++;return fetcher(...args);};}

export function publicationWindowOpen(report,now=new Date()){
  if(!report.scheduled)return true;
  const clock=localClock(now);return clock.eligible&&clock.date===report.date;
}
