import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateContent } from './validate-content.mjs';

const sample = (slug, title = 'A meaningful example title', body = '## Overview\n\n' + 'A useful explanation of an engineering decision, including practical constraints and a realistic example. '.repeat(3), extra = '') => `---\ntitle: "${title}"\ndescription: "An accurate summary describing what the engineering note is about."\ndate: 2026-11-30\ncategory: Software Engineering\ntags: ["testing", "typescript"]\nslug: ${slug}\nattribution: ai-generated\nfeatured: false\n${extra}---\n\n${body}\n`;
async function fixture(run) { const dir = await mkdtemp(join(tmpdir(), 'en-validation-')); try { await run(dir); } finally { await rm(dir, { recursive: true, force: true }); } }
test('valid article passes', async () => fixture(async dir => { await writeFile(join(dir,'example.md'), sample('example')); assert.deepEqual(await validateContent(dir), { files: 1, errors: [] }); }));
test('detects duplicate slug, normalized title and body across directories', async () => fixture(async dir => { await mkdir(join(dir,'nested')); await writeFile(join(dir,'example.md'), sample('example')); await writeFile(join(dir,'nested','example.md'), sample('example','A MEANINGFUL example title!')); const { errors } = await validateContent(dir); for (const kind of ['slug','title','body']) assert.ok(errors.some(e => e.includes(`Duplicate ${kind}`))); }));
test('rejects invalid dates, categories, tags, attribution and filename', async () => fixture(async dir => { const text = sample('different').replace('2026-11-30','2026-02-31').replace('Software Engineering','Unknown').replace('["testing", "typescript"]','["testing", "testing"]').replace('ai-generated','unverified'); await writeFile(join(dir,'example.md'),text); const { errors } = await validateContent(dir); for (const message of ['calendar date','Unknown category','Duplicate tags','Attribution','Filename']) assert.ok(errors.some(e => e.includes(message)), message); }));
test('rejects duplicate YAML keys and missing frontmatter', async () => fixture(async dir => { await writeFile(join(dir,'example.md'), sample('example', undefined, undefined, 'title: duplicate\n')); await writeFile(join(dir,'missing.md'),'No frontmatter'); const { errors } = await validateContent(dir); assert.equal(errors.length,2); }));
