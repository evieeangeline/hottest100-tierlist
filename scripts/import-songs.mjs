/**
 * Imports this year's eligible songs from the official Hottest 100 voting site
 * into src/data/songs.json, which the site reads at build time.
 *
 *   npm run import-songs
 *
 * Every browse page on the voting site embeds the full list as
 * `var officialList = {...}`, so one request gets everything. Re-run it if
 * songs are added before voting closes, then commit the updated JSON.
 */
import { writeFileSync } from 'node:fs';

const SOURCE = 'https://hottest100.abc.net.au/browse/artist/a';
const OUT = new URL('../src/data/songs.json', import.meta.url);

/** Reads the object literal that starts at `from`, skipping braces inside strings. */
function sliceObject(text, from) {
  let depth = 0;
  let inString = false;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return text.slice(from, i + 1);
  }
  throw new Error('officialList never closes');
}

const res = await fetch(SOURCE, { headers: { 'User-Agent': 'hottest100-tierlist song import' } });
if (!res.ok) throw new Error(`${SOURCE} returned ${res.status}`);
const html = await res.text();

const marker = html.indexOf('var officialList = {');
if (marker === -1) throw new Error('No officialList on the page: the voting site has changed, update this script.');
const raw = JSON.parse(sliceObject(html, html.indexOf('{', marker)));
const closes = html.match(/var closeDate = "([^"]+)"/)?.[1] ?? null;

const songs = Object.values(raw)
  .filter((t) => t.is_active !== 0)
  .map((t) => ({
    id: t.id,
    title: t.title.trim(),
    artist: t.artist_name.trim(),
    artists: (t.artists ?? []).map((a) => a.title.trim()),
    aus: t.aus === 1,
    spotify: t.spotify_track_id || null,
    apple: t.apple_track_id || null,
  }))
  .sort((a, b) => a.artist.localeCompare(b.artist, 'en') || a.title.localeCompare(b.title, 'en'));

const data = { source: SOURCE, fetchedAt: new Date().toISOString(), closes, songs };
writeFileSync(OUT, JSON.stringify(data, null, 0).replace(/\},\{/g, '},\n{') + '\n');

const noSpotify = songs.filter((s) => !s.spotify).length;
console.log(`${songs.length} songs (${songs.filter((s) => s.aus).length} Australian, ${noSpotify} without Spotify)`);
console.log(`Voting closes ${closes}`);
