import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { allArticles, articleUrl } from '../lib/blog';
export async function GET(context: APIContext) { return rss({ title: 'Engineering Notes', description: 'Practical ideas for building better software.', site: context.site!, items: (await allArticles()).map(a => ({ title: a.data.title, description: a.data.description, pubDate: a.data.date, link: articleUrl(a), categories: [a.data.category, ...a.data.tags] })) }); }
