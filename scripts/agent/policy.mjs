import { createHash } from 'node:crypto';
import { parseDocument } from 'yaml';

export const TIMEZONE = 'Asia/Karachi';
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, year:'numeric', month:'2-digit', day:'2-digit', weekday:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
export function localClock(now = new Date()) {
  const parts = Object.fromEntries(fmt.formatToParts(now).map(p => [p.type,p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday, time: `${parts.hour}:${parts.minute}`, eligible: parts.weekday !== 'Sun' && Number(parts.hour) >= 8 };
}
const digest = value => createHash('sha256').update(value).digest('hex');
// Date-keyed pseudorandom budget: retries on the same PKT date are reproducible.
export function dailyBudget(date) { return 1 + (parseInt(digest(`engineering-notes:budget:${date}`).slice(0,8),16) % 20); }
export function dailyOrder(candidates,date) { return [...candidates].sort((a,b) => digest(`${date}:${a.name}`).localeCompare(digest(`${date}:${b.name}`))); }
export function parseArticle(markdown) {
  const match = markdown.replace(/^\uFEFF/, '').replace(/\r\n/g,'\n').match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*\n([\s\S]*)$/);
  if (!match) throw new Error('Malformed frontmatter');
  const doc = parseDocument(match[1],{ uniqueKeys:true });
  if (doc.errors.length) throw new Error(doc.errors.map(e=>e.message).join('; '));
  const data = doc.toJS({ maxAliasCount:0 });
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Frontmatter must be a mapping');
  return { doc, data, body:match[2] };
}
const stop = new Set('a an the of for in on to with and or from by is are be at your how what when why into using use practical guide design building'.split(' '));
const tokens = text => new Set(String(text).normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(t=>t.length>2&&!stop.has(t)) || []);
const jaccard = (a,b) => { const intersection = [...a].filter(t=>b.has(t)).length; return intersection / (new Set([...a,...b]).size || 1); };
const shingles = text => { const words=String(text).normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];return new Set(words.slice(0,-2).map((word,i)=>`${word} ${words[i+1]} ${words[i+2]}`)); };
const titleKey = text => String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function topicDuplicate(candidate, index) {
  const title = tokens(candidate.data.title), desc = tokens(`${candidate.data.title} ${candidate.data.description}`), body=shingles(candidate.body);
  for (const existing of index) {
    if (candidate.data.slug === existing.data.slug) return `duplicate slug: ${existing.data.slug}`;
    if (titleKey(candidate.data.title) === titleKey(existing.data.title)) return `duplicate title: ${existing.data.slug}`;
    const otherTitle = tokens(existing.data.title), otherDesc = tokens(`${existing.data.title} ${existing.data.description}`);
    if(body.size>=30 && jaccard(body,shingles(existing.body))>=.60) return `possible duplicate topic/body: ${existing.data.slug}`;
    if ((title.size >= 3 && otherTitle.size >= 3 && jaccard(title,otherTitle) >= .72) || (desc.size >= 6 && jaccard(desc,otherDesc) >= .70)) return `possible duplicate topic: ${existing.data.slug}`;
  }
  return null;
}
export function qualityIssues(article) {
  const { body, data } = article;
  const outsideFences = body.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g,' ');
  const prose = outsideFences.replace(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g,' ');
  const words = prose.match(/\b[\p{L}\p{N}][\p{L}\p{N}'-]*\b/gu)?.length || 0;
  const issues = [];
  if (words < 280) issues.push(`only ${words} prose words; minimum 280`);
  if ((prose.match(/^##\s+\S+/gm)||[]).length < 3) issues.push('fewer than three level-two headings');
  if (!/\[[^\]]+\]\(https:\/\/[^\s)]+\)/i.test(outsideFences)) issues.push('no HTTPS reference link outside code');
  if (!/\b(trade.off|limitation|assumption|caveat|cost|risk|overhead|avoid|instead)\b/i.test(prose)) issues.push('no explicit trade-off or limitation');
  if (/<\s*\/?\s*[a-z][^>]*>|\bon\w+\s*=|\b(?:javascript|vbscript|data):|^\s*(?:import|export)\s+/im.test(outsideFences.replace(/`[^`\n]+`/g,' '))) issues.push('active markup or executable content outside fenced examples');
  if (/\b(?:TODO|FIXME|insert (?:reference|example|content)|lorem ipsum)\b/i.test(prose)) issues.push('unfinished placeholder');
  if (!['human-written','ai-assisted','ai-generated'].includes(data.attribution)) issues.push('missing or invalid attribution');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug || '')) issues.push('unsafe or invalid slug');
  return issues;
}
export function preparedMarkdown(article,date) {
  article.doc.set('date',date);
  return `---\n${article.doc.toString().trimEnd()}\n---\n${article.body}`;
}
