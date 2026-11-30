import { readFile, readdir, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { join } from 'node:path';
const dir = new URL('../dist/', import.meta.url);
const read = path => readFile(new URL(path, dir), 'utf8');
const [home, archive, about, rss, robots, sitemap] = await Promise.all(['index.html','blog/index.html','about/index.html','rss.xml','robots.txt','sitemap-index.xml'].map(read));
assert.match(home, /Featured notes/); assert.match(home, /Latest articles/); assert.match(archive, /id="search"/); assert.match(archive, /id="category"/); assert.match(about, /Editorial transparency|editorial transparency/); assert.match(rss, /<rss/); assert.match(robots, /Sitemap:/); assert.match(sitemap, /sitemapindex/);
await access(new URL('og-image.png',dir));
const entries = await readdir(new URL('blog/',dir), { withFileTypes:true });
const articles = entries.filter(e => e.isDirectory());
assert.ok(articles.length > 0);
for (const article of articles) { const html = await read(`blog/${article.name}/index.html`); assert.match(html, /property="og:type" content="article"/); assert.match(html, /Table of contents/); assert.match(html, /Editorial transparency/); assert.match(html, /Related notes/); assert.match(html, /rel="canonical"/); assert.ok(rss.includes(`/blog/${article.name}/`), `${article.name} missing from RSS`); }
console.log(`Static output checks passed: ${articles.length} article pages.`);
