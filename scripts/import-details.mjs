/**
 * Adds genre, release date, length and explicit flag for each song, from Apple's
 * public iTunes lookup (no key needed), into src/data/details.json. The stats page
 * uses them.
 *
 *   npm run import-details
 *
 * Run it after `npm run import-songs`. It looks songs up by their Apple Music id,
 * 150 at a time, so the whole list takes a handful of requests.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const SONGS = new URL('../src/data/songs.json', import.meta.url);
const OUT = new URL('../src/data/details.json', import.meta.url);
const BATCH = 150;

const { songs } = JSON.parse(readFileSync(SONGS, 'utf8'));
const byApple = new Map(songs.filter((s) => s.apple).map((s) => [String(s.apple), s.id]));
const appleIds = [...byApple.keys()];

const details = {};
for (let i = 0; i < appleIds.length; i += BATCH) {
  const ids = appleIds.slice(i, i + BATCH);
  const url = `https://itunes.apple.com/lookup?country=au&entity=song&id=${ids.join(',')}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'hottest100-tierlist song details import' } });
  if (!res.ok) throw new Error(`iTunes lookup returned ${res.status}`);
  const { results } = await res.json();
  for (const t of results) {
    const id = byApple.get(String(t.trackId));
    if (!id || t.wrapperType !== 'track') continue;
    details[id] = {
      genre: t.primaryGenreName ?? null,
      released: t.releaseDate ? t.releaseDate.slice(0, 10) : null,
      ms: t.trackTimeMillis ?? null,
      explicit: t.trackExplicitness === 'explicit',
    };
  }
  console.log(`looked up ${Math.min(i + BATCH, appleIds.length)} of ${appleIds.length}`);
  // Be gentle: the service allows roughly 20 requests a minute.
  if (i + BATCH < appleIds.length) await new Promise((r) => setTimeout(r, 3500));
}

const sorted = Object.fromEntries(Object.entries(details).sort(([a], [b]) => Number(a) - Number(b)));
writeFileSync(OUT, JSON.stringify(sorted).replace(/\},"/g, '},\n"') + '\n');
console.log(`${Object.keys(details).length} of ${songs.length} songs have details`);
