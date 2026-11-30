import { getCollection, type CollectionEntry } from 'astro:content';
export type Article = CollectionEntry<'blog'>;
export const allArticles = async () => (await getCollection('blog')).sort((a,b) => b.data.date.valueOf() - a.data.date.valueOf() || a.data.title.localeCompare(b.data.title));
export const url = (path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
export const articleUrl = (article: Article) => url(`blog/${article.data.slug}/`);
export const dateLabel = (date: Date) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
export const readingTime = (body = '') => Math.max(1, Math.ceil(body.replace(/```[\s\S]*?```/g, ' ').trim().split(/\s+/).filter(Boolean).length / 220));
export const attributionLabel = (attribution: Article['data']['attribution']) => ({ 'human-written': 'Human-written', 'ai-assisted': 'AI-assisted', 'ai-generated': 'AI-generated' })[attribution];
export const relatedTo = (article: Article, articles: Article[]) => articles.filter(a => a.id !== article.id).map(a => ({ article: a, score: (a.data.category === article.data.category ? 3 : 0) + a.data.tags.filter(t => article.data.tags.includes(t)).length * 2 })).sort((a,b) => b.score-a.score).slice(0,3).map(a => a.article);
