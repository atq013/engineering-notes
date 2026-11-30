import { readdir, readFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';

const defaultDir = fileURLToPath(new URL('../src/content/blog/', import.meta.url));
// Read the same category and attribution literals used by the Astro collection.
const { categories, attributions } = await import('../src/lib/constants.ts');
const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const fields = new Set(['title', 'description', 'date', 'category', 'tags', 'slug', 'attribution', 'featured']);
const normalized = value => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const lists = await Promise.all(entries.map(e => e.isDirectory() ? walk(join(dir, e.name)) : /\.(md|mdx)$/i.test(e.name) ? [join(dir, e.name)] : []));
  return lists.flat().sort();
}
export async function validateContent(dir = defaultDir) {
  const errors = [], seen = { slug: new Map(), title: new Map(), body: new Map() };
  const files = await walk(dir);
  if (!files.length) errors.push('No articles found.');
  for (const file of files) {
    const fail = message => errors.push(`${basename(file)}: ${message}`);
    const raw = (await readFile(file, 'utf8')).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const match = raw.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*\n([\s\S]*)$/);
    if (!match) { fail('Missing or malformed YAML frontmatter.'); continue; }
    const [, frontmatter, body] = match;
    const doc = parseDocument(frontmatter, { uniqueKeys: true });
    if (doc.errors.length) { fail(doc.errors.map(e => e.message).join('; ')); continue; }
    let data;
    try { data = doc.toJS({ maxAliasCount: 0 }); } catch (error) { fail(`Invalid YAML: ${error.message}`); continue; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) { fail('Frontmatter must be a mapping.'); continue; }
    for (const key of Object.keys(data)) if (!fields.has(key)) fail(`Unknown field '${key}'.`);
    const stringField = (key, min, max) => { if (typeof data[key] !== 'string' || data[key] !== data[key].trim() || data[key].length < min || data[key].length > max) fail(`${key} must be a trimmed string (${min}–${max} characters).`); };
    stringField('title', 10, 120); stringField('description', 30, 200);
    if (typeof data.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.date) || Number.isNaN(Date.parse(data.date)) || new Date(data.date).toISOString().slice(0,10) !== data.date) fail('date must be a real calendar date in YYYY-MM-DD format.');
    if (!categories.includes(data.category)) fail(`Unknown category '${data.category}'.`);
    if (!attributions.includes(data.attribution)) fail('Attribution must be human-written, ai-assisted, or ai-generated.');
    if (data.featured !== undefined && typeof data.featured !== 'boolean') fail('featured must be a boolean.');
    if (typeof data.slug !== 'string' || !validSlug.test(data.slug)) fail('slug must be lowercase kebab-case.');
    else if (basename(file, extname(file)) !== data.slug) fail('Filename must match the slug.');
    if (!Array.isArray(data.tags) || data.tags.length < 1 || data.tags.length > 8 || data.tags.some(t => typeof t !== 'string' || t.length < 2 || t.length > 40 || !validSlug.test(t))) fail('tags must contain 1–8 lowercase kebab-case strings (2–40 characters).');
    else if (new Set(data.tags).size !== data.tags.length) fail('Duplicate tags.');
    if (body.trim().length < 100) fail('Article body must contain at least 100 characters.');
    if (!/^##\s+[^\n]+/m.test(body)) fail('Use at least one level-two heading for the table of contents.');
    const unique = (kind, key) => { if (!key) return; if (seen[kind].has(key)) fail(`Duplicate ${kind}, already used in ${basename(seen[kind].get(key))}.`); else seen[kind].set(key, file); };
    unique('slug', typeof data.slug === 'string' ? data.slug : '');
    unique('title', typeof data.title === 'string' ? normalized(data.title) : '');
    unique('body', createHash('sha256').update(body.trim().replace(/\s+/g, ' ')).digest('hex'));
  }
  return { files: files.length, errors };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { files, errors } = await validateContent();
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  else console.log(`Content validation passed: ${files} articles.`);
}
