// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';

// Pages are prerendered as static HTML. React is set up for the interactive
// tier list (an island on the page); server routes, if any, run as Vercel Functions.
export default defineConfig({
  site: 'https://hottest100.eviemakes.com',
  adapter: vercel(),
  integrations: [react()],
});
