import { createHash } from 'node:crypto';
import { parseArticle, qualityIssues, topicDuplicate } from './policy.mjs';

export const hash = value => createHash('sha256').update(value).digest('hex');
const words = text => text.match(/[\p{L}\p{N}]+/gu)?.map(s=>s.toLowerCase()) || [];
const prose = text => text.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g,' ').replace(/https?:\/\/[^\s)]+/g,' ');
const trigrams = text => { const w=words(prose(text)); return new Set(w.slice(0,-2).map((_,i)=>w.slice(i,i+3).join(' '))); };
export function meaningfulRevision(before, after) {
  const old=trigrams(before), next=trigrams(after);
  const added=[...next].filter(x=>!old.has(x)).length;
  const previousVocabulary=new Set(words(prose(before)));
  const newVocabulary=[...new Set(words(prose(after)))].filter(x=>!previousVocabulary.has(x)).length;
  return added>=50 && newVocabulary>=25;
}
// Stronger local generation gate: an explicit, substantive discussion, not a keyword alone.
export function hasConstraintSection(body) {
  const clean=body.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g,' ');
  // Split by H2 boundaries instead of letting end-of-line matching truncate the prose.
  const headings=[...clean.matchAll(/^##\s+([^\r\n]+)\r?\n/gm)];
  return headings.some((heading,i)=>{
    if(!/trade[- ]offs?|limitations?|assumptions?|(?:practical )?constraints?/i.test(heading[1]))return false;
    const text=clean.slice(heading.index+heading[0].length,headings[i+1]?.index??clean.length).replace(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g,' ');
    return words(text).length>=65 && /\btrade[- ]off\b/i.test(text) && /\blimitation\b/i.test(text) && (text.match(/[.!?](?:\s|$)/g)||[]).length>=2;
  });
}
export function parseOptions(args) {
  const options={mode:'mixed',count:2,scheduled:false,testFixture:false,provider:'codex'};
  const seen=new Set();
  for(const arg of args){
    const [key,value]=arg.split('='); if(seen.has(key)) throw new Error(`Duplicate option: ${key}`); seen.add(key);
    if(key==='--mode'&&['new','revise','mixed'].includes(value)) options.mode=value;
    else if(key==='--count'&&/^(?:[1-9]|1[0-9]|20)$/.test(value||'')) options.count=Number(value);
    else if(key==='--provider'&&['codex','mistral','gemini','openai','queue'].includes(value)) options.provider=value;
    else if(arg==='--scheduled') options.scheduled=true;
    else if(arg==='--test-bypass-budget') options.testBypassBudget=true;
    else if(arg==='--test-fixture') options.testFixture=true;
    else throw new Error(`Invalid option: ${arg}`);
  }
  if(['mistral','gemini','openai'].includes(options.provider)&&options.count>2) throw new Error('The cloud candidate count option is capped at two.');
  if(options.provider==='queue'&&options.mode!=='new') throw new Error('The editorial queue accepts new articles only.');
  if(options.testBypassBudget&&(options.provider!=='queue'||options.scheduled||options.testFixture||options.count!==1)) throw new Error('Budget bypass requires a manual queue run with count=1.');
  if(options.scheduled&&options.testFixture) throw new Error('Test fixtures cannot run in scheduled mode.');
  return options;
}
export function verifyCandidate(candidate, records, { mode, date }) {
  if(!candidate || !['new','revision'].includes(candidate.kind) || typeof candidate.markdown!=='string' || typeof candidate.slug!=='string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(candidate.slug)) throw new Error('Invalid candidate type or slug');
  if((mode==='new'&&candidate.kind!=='new')||(mode==='revise'&&candidate.kind!=='revision')) throw new Error('Candidate does not match requested mode');
  if(candidate.markdown.length>60000 || typeof candidate.rationale!=='string' || candidate.rationale.trim().length<25) throw new Error('Missing editorial rationale or oversized article');
  const article=parseArticle(candidate.markdown);
  if(article.data.slug!==candidate.slug) throw new Error('Candidate slug does not match frontmatter');
  const old=candidate.kind==='revision'?records.find(r=>r.origin==='published'&&r.article.data.slug===candidate.slug&&r.path.endsWith('.md')):undefined;
  if(candidate.kind==='revision'&&!old) throw new Error('Revision must target an existing published Markdown article');
  if(old){
    for(const key of ['slug','date','category','featured']) if((article.data[key]??false)!==(old.article.data[key]??false)) throw new Error(`Revision must preserve ${key}`);
    if(!meaningfulRevision(old.article.body,article.body)) throw new Error('Revision lacks substantive new prose');
    if(records.some(r=>r.origin==='pending'&&r.article.data.slug===candidate.slug)) throw new Error('A revision is already pending owner review');
    if(!['ai-generated','ai-assisted'].includes(article.data.attribution) || (old.article.data.attribution==='ai-generated'&&article.data.attribution!=='ai-generated')) throw new Error('Incorrect revision AI attribution');
  } else {
    if(article.data.attribution!=='ai-generated') throw new Error('New Codex articles must be ai-generated');
    if(article.data.date!==date) throw new Error('New article date must match preparation date');
    if(article.data.featured===true) throw new Error('New drafts must not automatically become featured');
  }
  const issues=qualityIssues(article);
  if(!hasConstraintSection(article.body)) issues.push('missing dedicated trade-off and limitation section: at least 65 prose words, explicit singular trade-off and limitation, and two substantive sentences');
  if(issues.length) throw new Error(issues.join('; '));
  const duplicate=topicDuplicate(article,records.filter(r=>r!==old).map(r=>r.article)); if(duplicate) throw new Error(duplicate);
  if(!Array.isArray(candidate.sources)||candidate.sources.length<2||candidate.sources.length>8) throw new Error('Provide at least two primary references');
  const seen=new Set();
  const referenceText=article.body.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g,' ');
  for(const source of candidate.sources){
    if(typeof source?.url!=='string'||typeof source.note!=='string'||source.note.trim().length<15) throw new Error('Source must have a URL and relevance note');
    const url=new URL(source.url);
    if(url.protocol!=='https:'||url.username||url.password||!url.hostname.includes('.')||/^(localhost|127\.|192\.168\.|10\.|172\.)/i.test(url.hostname)) throw new Error('Source must be a public HTTPS URL');
    if(seen.has(source.url)||!referenceText.includes(`](${source.url})`)) throw new Error('Duplicated source or missing exact Markdown reference');
    seen.add(source.url);
  }
  return {kind:candidate.kind,slug:candidate.slug,title:article.data.title,attribution:article.data.attribution,path:old?.path||`${candidate.slug}.md`,baseSha256:old?.sha256||null,markdown:candidate.markdown,sha256:hash(candidate.markdown),rationale:candidate.rationale,sources:candidate.sources,article};
}
