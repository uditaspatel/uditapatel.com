import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// The web editor saves an empty field as "" or null, so treat both as "not filled in".
const text = z.string().nullish().transform((v) => v || undefined);
const list = z.array(z.string()).nullish().transform((v) => v ?? []);
const flag = z.boolean().nullish().transform((v) => v ?? false);

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: text,
    cover: text,
    coverAlt: text,
    tags: list,
    draft: flag,
    sample: flag,
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    year: z.coerce.string(),
    role: text,
    summary: text,
    cover: text,
    coverAlt: text,
    link: text,
    order: z.number().nullish().transform((v) => v ?? 100),
    draft: flag,
    sample: flag,
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({ title: text }),
});

export const collections = { posts, projects, pages };
