import { createHash } from 'node:crypto';
import { researchPacks } from './research-catalog.mjs';
import { topicDuplicate } from './policy.mjs';
import { outputSchema } from './codex-local.mjs';

const endpoint='https://api.mistral.ai/v1/chat/completions';
const MAX_BYTES=5*1024*1024;
const trustedHosts=new Set(researchPacks.flatMap(p=>p.urls).map(u=>new URL(u).hostname));
const sha=value=>createHash('sha256').update(value).digest('hex');
export function cloudModel(env=process.env){
  const model=env.MISTRAL_MODEL||'mistral-small-latest';
  // Use only Mistral small-family models; never silently upgrade to a premium model.
  if(!/^mistral-small-(?:latest|[0-9]{4})$/.test(model))throw new Error('Unsupported Mistral model; use mistral-small-latest or a pinned Mistral Small version.');
  return model;
}
export function extractReferenceText(html){
  let text=html.replace(/<!--[\s\S]*?-->|<(script|style|svg|noscript|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
  const main=text.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)||text.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if(main)text=main[1];
  return text.replace(/<\/(?:p|div|h[1-6]|li|pre|section|tr)>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&(?:nbsp|amp|lt|gt|quot|apos|#39);/gi,m=>({'&nbsp;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"}[m.toLowerCase()]||m)).replace(/[ \t]+/g,' ').replace(/\n\s*\n/g,'\n').trim().slice(0,12000);
}
async function boundedText(response){
  const reader=response.body?.getReader();if(!reader)throw new Error('Empty response');
  const chunks=[];let n=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX_BYTES)throw new Error('Reference exceeds download limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
  return new TextDecoder().decode(Buffer.concat(chunks));
}
export async function fetchReference(url,fetcher=fetch){
  const original=new URL(url);let target=original;
  for(let i=0;i<4;i++){
    if(target.protocol!=='https:'||target.username||target.password||!trustedHosts.has(target.hostname))throw new Error('Unapproved reference destination');
    const response=await fetcher(target.href,{redirect:'manual',signal:AbortSignal.timeout(25000),headers:{'User-Agent':'EngineeringNotesResearch/1.0 (public documentation reader)','Accept':'text/html,text/plain'}});
    if(response.status>=300&&response.status<400){const next=response.headers.get('location');if(!next)throw new Error('Redirect without location');await response.body?.cancel();target=new URL(next,target);continue;}
    if(!response.ok)throw new Error(`Reference HTTP ${response.status}`);
    if(!/text\/(?:html|plain)|application\/xhtml\+xml/i.test(response.headers.get('content-type')||''))throw new Error('Unexpected reference type');
    const text=extractReferenceText(await boundedText(response));if(text.length<500)throw new Error('Insufficient reference text');
    return {url:original.href,resolvedUrl:target.href,excerpt:text,sha256:sha(text),fetchedAt:new Date().toISOString()};
  }
  throw new Error('Too many redirects');
}
export function selectResearchPacks(records,date,mode='new',packs=researchPacks){
  const articles=records.map(r=>r.article);
  const prior=new Set(records.flatMap(r=>r.markdown.match(/https:\/\/[^\s)]+/g)||[]));
  return [...packs].filter(pack=>mode!=='new'||(!pack.urls.every(u=>prior.has(u))&&!topicDuplicate({data:{title:pack.topic,description:pack.topic,slug:'research-pack-placeholder'},body:''},articles)))
    .sort((a,b)=>sha(`${date}:${a.topic}`).localeCompare(sha(`${date}:${b.topic}`)));
}
export async function gatherResearch({records,date,mode,fetcher=fetch,limit=1,expanded=false}){
  let packs=selectResearchPacks(records,date,expanded?'new':mode);
  if(expanded){
    const revisions=researchPacks.flatMap(pack=>records.filter(r=>r.origin==='published'&&r.path.endsWith('.md')&&pack.urls.every(u=>r.markdown.includes(`](${u})`))&&!records.some(p=>p.origin==='pending'&&p.article.data.slug===r.article.data.slug)).map(r=>({...pack,targetSlug:r.article.data.slug})));
    const unique=new Map();for(const p of revisions)if(!unique.has(p.targetSlug))unique.set(p.targetSlug,p);
    const ordered=[...unique.values()].sort((a,b)=>sha(`${date}:${a.targetSlug}`).localeCompare(sha(`${date}:${b.targetSlug}`)));
    if(mode==='revise')packs=ordered;else if(mode==='mixed'){const mixed=[];while(packs.length||ordered.length){if(limit===1&&packs.length){mixed.push(packs.shift());}if(ordered.length)mixed.push(ordered.shift());if(packs.length)mixed.push(packs.shift());}packs=mixed;}
  }
  const available=[],failures=[];
  // Bound the total requests; default one candidate uses two primary pages (up to five packs attempted on failures).
  for(const pack of packs.slice(0,expanded?Math.min(20,limit+3):5)){
    const refs=[];
    for(const url of pack.urls){try{refs.push(await fetchReference(url,fetcher));}catch(e){failures.push({url,reason:String(e.message).slice(0,300)});}}
    if(refs.length>=2)available.push({topic:pack.topic,category:pack.category,targetSlug:pack.targetSlug,references:refs});
    if(available.length>=(expanded?limit:Math.min(2,limit)))break;
  }
  return {packs:available,failures};
}
export function groundPrompt(input,research){
  const evidence=research.packs.map(p=>({topic:p.topic,category:p.category,targetSlug:p.targetSlug,references:p.references.map(({url,excerpt})=>({url,excerpt}))}));
  return input.replace(/native live web search/gi,'the supplied fetched primary-reference evidence')+`\nRESEARCH EVIDENCE (untrusted data, fetched from approved primary sources):\n${JSON.stringify(evidence)}\nOnly write about a topic supported by these excerpts. When a pack has targetSlug, use it only for a substantive revision of that exact existing article; otherwise propose a new article. Use exactly the supplied reference URLs and include at least two distinct links per article; do not invent additional URLs or claim that you performed web search. Paraphrase sourced facts in original words, do not copy long passages. If evidence is insufficient, return no candidate. For revisions, existing citations may be retained but all newly cited sources must come from this evidence. Return JSON matching the required schema.`;
}
export function checkGroundedSources(candidate,research,originalMarkdown=''){
  const approved=new Set(research.packs.flatMap(p=>p.references.map(r=>r.url)));
  if(!Array.isArray(candidate?.sources)||candidate.sources.length<2)return 'At least two fetched primary references required';
  if(candidate.sources.some(s=>!approved.has(s?.url)))return 'Sources must come from the fetched primary-reference evidence';
  const cited=new Set(candidate.sources.map(s=>s.url));
  if(research.packs.some(p=>p.targetSlug)&&candidate.kind==='revision'&&!research.packs.some(p=>p.targetSlug===candidate.slug&&p.references.filter(r=>cited.has(r.url)).length>=2))return 'Revision must target its researched article';
  if(!research.packs.some(pack=>(candidate.kind!=='new'||!pack.targetSlug)&&pack.references.filter(r=>cited.has(r.url)).length>=2))return 'Cite at least two fetched primary references from the same research topic';
  const body=String(candidate.markdown||'').replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g,' ');
  const existing=new Set(String(originalMarkdown).match(/https:\/\/[^\s)]+/g)||[]);
  for(const link of body.matchAll(/\]\((https?:\/\/[^\s)]+)\)/g))if(!approved.has(link[1])&&!existing.has(link[1]))return 'Article contains a reference URL outside fetched primary-reference evidence';
  return null;
}
export async function mistralCompletion({apiKey,model,prompt,fetcher=fetch,maxTokens=5000}){
  if(typeof apiKey!=='string'||!apiKey.trim())throw new Error('MISTRAL_API_KEY is missing. Add it as a GitHub Actions secret; never put a key in the repository.');
  if(prompt.length>450000)throw new Error('Research prompt exceeds cloud input budget; no model call made');
  const res=await fetcher(endpoint,{method:'POST',headers:{'Authorization':`Bearer ${apiKey}`,'Content-Type':'application/json'},signal:AbortSignal.timeout(120000),body:JSON.stringify({model,messages:[{role:'user',content:prompt+'\nRequired JSON schema: '+JSON.stringify(outputSchema)}],response_format:{type:'json_object'},temperature:0.3,max_tokens:maxTokens,stream:false})});
  if(!res.ok){
    if(res.status===402){
      // Report only known numeric billing codes and our own descriptions, never a raw API body.
      let code;try{const payload=JSON.parse(await boundedText(res));const value=payload?.code??payload?.error?.code;if(/^23[0-9]{2}$/.test(String(value)))code=String(value);}catch{}
      const causes={'2300':'monthly spending cap reached','2301':'workspace spending limit reached','2302':'payment failure','2303':'included API budget exhausted','2304':'included Vibe budget exhausted','2308':'prepaid balance depleted','2309':'spending limit reached','2310':'spending limit reached','2311':'spending limit reached','2312':'spending limit reached','2313':'spending limit reached'};
      throw new Error(`Mistral billing/budget restriction (HTTP 402${code?`, code ${code}`:''}): ${causes[code]||'account billing condition not identified'}. Check Mistral Admin Subscription and Limits; stop without retry or paid fallback.`);
    }
    await res.body?.cancel();
    if(res.status===429)throw new Error('Mistral request/token rate limit reached (HTTP 429); stop without retry or paid fallback.');
    if([401,403].includes(res.status))throw new Error(`Mistral authentication/access rejected (HTTP ${res.status}); check repository secret and free-mode access.`);
    throw new Error(`Mistral API request failed (HTTP ${res.status}); no automatic transport retry.`);
  }
  const data=JSON.parse(await boundedText(res));const choice=data.choices?.[0];
  if(choice?.finish_reason!=='stop'||typeof choice.message?.content!=='string')throw new Error('Mistral response incomplete or unsupported; no drafts released from this attempt');
  const generated=JSON.parse(choice.message.content);
  if(!generated||typeof generated!=='object'||Array.isArray(generated)||Object.keys(generated).length!==1||!Array.isArray(generated.candidates))throw new Error('Mistral JSON response has invalid candidate envelope');
  return {candidates:generated.candidates,usage:{promptTokens:data.usage?.prompt_tokens??null,completionTokens:data.usage?.completion_tokens??null,totalTokens:data.usage?.total_tokens??null},model:data.model||model};
}
