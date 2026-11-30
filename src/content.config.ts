import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { categories, attributions } from './lib/constants';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string().trim().min(10).max(120),
    description: z.string().trim().min(30).max(200),
    date: z.coerce.date(),
    category: z.enum(categories),
    tags: z.array(z.string().trim().min(2).max(40)).min(1).max(8),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    attribution: z.enum(attributions),
    featured: z.boolean().default(false),
  }).strict(),
});
export const collections = { blog };
