import { getCollection } from 'astro:content';

// Drafts show while developing (or with SHOW_DRAFTS=1) and are left out of the published site.
const visible = (e: { data: { draft: boolean } }) => import.meta.env.DEV || process.env.SHOW_DRAFTS === '1' || !e.data.draft;

export const getPosts = async () =>
  (await getCollection('posts', visible)).sort((a, b) => +b.data.date - +a.data.date);

export const getProjects = async () =>
  (await getCollection('projects', visible)).sort(
    (a, b) => a.data.order - b.data.order || b.data.year.localeCompare(a.data.year),
  );

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
