import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://uditapatel.com',
  integrations: [sitemap()],
  markdown: { syntaxHighlight: false },
});
