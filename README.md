# hottest 100 tierlist

An unofficial tier list for sorting the songs of the year, so you know what to vote for in the Hottest 100. Not affiliated with triple j or the ABC.

## How it works

1. **Listen**: play through the eligible songs in Spotify's embedded player (full songs for people logged in to Spotify in their browser, 30-second previews otherwise) and give each one a verdict, which moves on to the next song: **shortlist it** (key 1), **listen later** (2, for songs that sound good but need a proper listen) or **not quite** (3). A song has one verdict at a time; the arrow keys go back and forward without deciding. Each list can be played through on its own.
2. **This or that**: two shortlisted songs side by side; pick one. It's a binary insertion sort, so each new song takes about log2(n) picks to place (around 110 picks for a shortlist of 30).
3. **My votes**: the ranked shortlist, top 10 first, with copy and share-link buttons and a link to vote on the official site.

4. **Stats**: an interactive overview of your lists. Across all lists: how far through the 1,000 you are, and which genres you say yes vs not quite to. For one list at a time (top 10, shortlist, listen later, not quite, everything sorted): song and artist counts, Aussie share and runtime, headline facts, genres against the whole list, release months, song lengths and repeat artists. Bars and columns open the songs behind them, and every chart has a table view.

There are no accounts. Everything is saved in the browser (localStorage), and a share link (`?list=...`, song ids in base 36) moves a list to another device or to a friend.

## Website

The site is an [Astro](https://astro.build) page in `src/`, prerendered as static HTML. The app is a React island, rendered in the browser only (`client:only`), since everything in it comes from the visitor's saved list.

```sh
npm install
npm run dev           # http://localhost:4321
npm run build         # outputs to dist/
npm run check         # astro check (types)
npm run lint
npm run format
npm run import-songs  # refresh src/data/songs.json from the official voting site
npm run import-details # genre, release date, length for each song (Apple's iTunes lookup)
```

### Songs

`src/data/songs.json` holds this year's eligible songs: id, title, artist, Australian flag, and Spotify and Apple Music track ids. `npm run import-songs` (`scripts/import-songs.mjs`) refreshes it from the official voting site, whose browse pages embed the full list as `var officialList = {...}`. It's one request, run by hand; visitors' browsers never contact the ABC. Re-run it if songs are added before voting closes, and commit the result. The song ids are the voting site's, so saved lists and share links survive a refresh.

### Song details (stats)

`src/data/details.json` holds each song's genre, release date, length and explicit flag, from Apple's public iTunes lookup (no key needed), matched by the Apple Music id in `songs.json`. `npm run import-details` refreshes it; run it after `import-songs`. Apple's genres are grouped into families in `src/lib/stats.ts`. Chart colours are checked for colour-blind separation on the paper background; they're listed at the top of `src/components/app/Stats.tsx`.

### Like A Versions (YouTube)

triple j's Like A Version covers usually aren't on Spotify, so they play from YouTube instead. `src/data/youtube.json` maps a song's id to its video on triple j's channel (from the channel's "Like A Version 2026" playlist). It's kept separate from `songs.json`, so re-importing the songs doesn't lose it. If a new Like A Version shows up without Spotify, add a line with its song id (from `songs.json`) and the video id (the `v=` part of the YouTube link). Songs with neither Spotify nor YouTube show Apple Music and Spotify search links.

### Code

- `src/components/app/`: the React app. `App` (tabs, in the URL hash), `Discover` (Listen), `ThisOrThat`, `Votes`, `SharedBanner`, `SpotifyPlayer` (wraps Spotify's [iFrame API](https://developer.spotify.com/documentation/embeds/references/iframe-api) to change tracks and auto-advance).
- `src/lib/rank.ts`: the this-or-that ranking (pure functions).
- `src/lib/store.ts`: saved state and the actions that change it.
- `src/lib/share.ts`: share links.
- `src/layouts/Base.astro`: the page shell: fonts, the crayon SVG filter, the ocean backdrop, the seaweed bed and the footer.
- `src/lib/doodle.ts`: crayon-style doodles (kelp, ferns, sea grass, coral, bubbles, fish, sparkles) drawn with [rough.js](https://roughjs.com) at build time. Each shape is seeded, so every build draws the same picture and no drawing code ships to the browser.
- `src/components/`: `OceanBackdrop`, `SeaweedBed`, `Wordmark`, `Doodle` (renders doodle paths into an SVG).
- `src/styles/global.css` (colours, fonts, `.card` / `.btn`) and `src/styles/app.css` (the app). The colours are repeated in `src/lib/palette.ts` for the doodles; keep the two in step.

Fonts are self-hosted with Fontsource: Rubik Dirt (titles), Fredoka (body), Gaegu (handwritten notes), all under the SIL Open Font License.

## Deploying

The site goes on Vercel at `hottest100.eviemakes.com`, set up the same way as metroexit:

1. Push the repo to GitHub and import it into Vercel. It detects Astro and the `@astrojs/vercel` adapter automatically.
2. In the Vercel project, go to Settings → Domains and add `hottest100.eviemakes.com`.
3. If the `eviemakes.com` domain is on Vercel, the subdomain works straight away. Otherwise, add a CNAME record for `hottest100` pointing at `cname.vercel-dns.com`.

The canonical URL comes from `site` in `astro.config.mjs`. Change it there if the domain changes.
