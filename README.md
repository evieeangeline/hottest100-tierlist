# hottest 100 tierlist

An unofficial tier list for sorting the songs of the year, so you know what to vote for in the Hottest 100. Not affiliated with triple j or the ABC.

## Website

The site is an [Astro](https://astro.build) page in `src/`, prerendered as static HTML. React is set up for the interactive parts (the tier list will be a React island).

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs to dist/
npm run check    # astro check (types)
npm run lint
npm run format
```

- `src/layouts/Base.astro`: the page shell: fonts, the crayon SVG filter, the ocean backdrop, the seaweed bed and the footer.
- `src/lib/doodle.ts`: crayon-style doodles (kelp, ferns, sea grass, coral, bubbles, fish, sparkles) drawn with [rough.js](https://roughjs.com) at build time. Each shape is seeded, so every build draws the same picture and no drawing code ships to the browser.
- `src/components/`: `OceanBackdrop` (water, rising bubbles), `SeaweedBed` (swaying plants along the bottom), `Wordmark` (the title), `Doodle` (renders doodle paths into an SVG).
- `src/styles/global.css`: colours, fonts, and shared `.card` / `.btn` styles. The colours are repeated in `src/lib/palette.ts` for the doodles; keep the two in step.

Fonts are self-hosted with Fontsource: Rubik Dirt (titles), Fredoka (body), Gaegu (handwritten notes), all under the SIL Open Font License.

## Deploying

The site goes on Vercel at `hottest100.eviemakes.com`, set up the same way as metroexit:

1. Push the repo to GitHub and import it into Vercel. It detects Astro and the `@astrojs/vercel` adapter automatically.
2. In the Vercel project, go to Settings → Domains and add `hottest100.eviemakes.com`.
3. If the `eviemakes.com` domain is on Vercel, the subdomain works straight away. Otherwise, add a CNAME record for `hottest100` pointing at `cname.vercel-dns.com`.

The canonical URL comes from `site` in `astro.config.mjs`. Change it there if the domain changes.
