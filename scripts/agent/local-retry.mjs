export const MAX_REVISION_ATTEMPTS=2;
const identity=c=> c&&['new','revision'].includes(c.kind)&&typeof c.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug)?`${c.kind}:${c.slug}`:null;
export function isCorrectableFailure(reason){
  const message=String(reason);
  if(/duplicate (?:slug|title|body|topic)|possible duplicate|already pending|does not match requested mode|invalid candidate type or slug|revision must target|active markup|executable content|unexpected target path|target already exists/i.test(message))return false;
  return /no explicit trade-off|dedicated trade-off|prose words|fewer than three|no HTTPS reference|unfinished placeholder|attribution|missing editorial rationale|oversized article|frontmatter|revision must preserve|revision lacks substantive new prose|new article date|featured|primary references|source must|sources must come from|fetched primary.reference|outside fetched primary.reference|duplicated source or missing exact|invalid URL|unknown field|must be|unknown category|duplicate tags|article body|level-two heading|filename must match/i.test(message);
}
// All initial/repaired candidates pass through the identical validation callback.
// Successful candidates are never sent back to the model. Maximum two calls per run.
export async function validateWithRepairs(initial,{validate,repair,canContinue=()=>true}){
  const accepted=[],rejected=[],history=[];let revisionAttempts=0,stopReason=null;
  let candidates=initial,round=0;
  while(candidates.length){
    const retry=[];
    for(const candidate of candidates){
      const result=await validate(candidate);
      const slug=typeof candidate?.slug==='string'?candidate.slug:'unknown';
      history.push({attempt:round,slug,passed:result.ok,...(!result.ok?{reason:result.reason}:{})});
      if(result.ok){accepted.push(result.value);continue;}
      const failure={candidate,slug,reason:result.reason};
      if(repair&&identity(candidate)&&isCorrectableFailure(result.reason)&&round<MAX_REVISION_ATTEMPTS)retry.push(failure);
      else rejected.push({slug,reason:result.reason});
    }
    if(!retry.length)break;
    if(!canContinue()){stopReason='Revision time window closed';rejected.push(...retry.map(({slug,reason})=>({slug,reason})));break;}
    revisionAttempts++;
    let amended;
    try{amended=await repair(retry,revisionAttempts);}
    catch(error){stopReason=String(error.message||error);rejected.push(...retry.map(({slug,reason})=>({slug,reason})));break;}
    const expected=new Map(retry.map(f=>[identity(f.candidate),f]));
    if(!Array.isArray(amended)||amended.length>expected.size||amended.some(c=>!expected.has(identity(c)))||new Set(amended.map(identity)).size!==amended.length){
      stopReason='Targeted revision returned unexpected, repeated, or out-of-budget candidates';rejected.push(...retry.map(({slug,reason})=>({slug,reason})));break;
    }
    const returned=new Set(amended.map(identity));
    for(const failure of retry)if(!returned.has(identity(failure.candidate)))rejected.push({slug:failure.slug,reason:`${failure.reason}; revision omitted candidate`});
    candidates=amended;round++;
  }
  return {accepted,rejected,history,revisionAttempts,stopReason};
}
