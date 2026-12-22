// @ts-check
import { defineConfig, envField } from 'astro/config';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';

// Pages are prerendered as static HTML. React is set up for the interactive
// tier list (an island on the page); server routes (src/pages/api/) run as Vercel Functions.
export default defineConfig({
  site: 'https://hottest100.eviemakes.com',
  adapter: vercel(),
  integrations: [react()],
  env: {
    schema: {
      // A Spotify developer app, for searching Spotify when someone adds a song. Read at runtime, server only.
      SPOTIFY_CLIENT_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
      SPOTIFY_CLIENT_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Web3Forms access key for "let us know it's missing". Public by design: it only emails the owner.
      PUBLIC_WEB3FORMS_KEY: envField.string({ context: 'client', access: 'public', optional: true }),
    },
  },
});
