import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // The writing page was first published at /blog.
  redirects: { '/blog': '/writing/' },
  site: 'https://uditapatel.com',
  integrations: [sitemap()],
  markdown: { syntaxHighlight: false },
});
