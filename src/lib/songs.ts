/**
 * This year's eligible songs, imported by `npm run import-songs`, plus any songs a
 * person has added themselves (found with Spotify search, see src/lib/spotify.ts).
 */
import data from '../data/songs.json';
import youtube from '../data/youtube.json';

export type Song = {
  /** The voting site's id for official songs; a number made from the Spotify id for added ones (addedId). */
  id: number;
  title: string;
  artist: string;
  /** The individual artists, e.g. both halves of a collab. */
  artists: string[];
  aus: boolean;
  spotify: string | null;
  apple: string | null;
  /** YouTube video id, for songs not on Spotify (triple j's Like A Versions). From src/data/youtube.json. */
  youtube: string | null;
  /** True for songs this person added, which aren't on the official list. */
  added: boolean;
};

/** A song someone added: what's saved in their browser and rebuilt into a Song. */
export type Added = {
  spotify: string; // Spotify track id
  title: string;
  artists: string[];
  released: string | null; // YYYY-MM-DD, YYYY-MM or YYYY
  ms: number | null;
  explicit: boolean;
};

const videos = new Map(youtube.map((v) => [v.id, v.youtube]));

/** The official list only: the baseline for "all 1,000 songs". */
export const songs: Song[] = data.songs.map((s) => ({
  ...s,
  youtube: videos.get(s.id) ?? null,
  added: false,
})) as Song[];
/** Official songs and any registered added songs. */
export const songById = new Map(songs.map((s) => [s.id, s]));

/**
 * A title for matching the same song across releases: drops accents, case, punctuation,
 * featured artists and edition tags ("- Single Version", "(Radio Edit)"), and evens out
 * British and American spellings ("vapour" / "vapor"). Remix and version names stay,
 * because remixes are separate songs.
 */
const norm = (t: string) =>
  t
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s*[([](?:feat\.?|ft\.?|featuring|with|triple j)\b.*?[)\]]/g, ' ')
    .replace(/\s*(?:[([]|\s-\s)(?:single|radio|album|clean|explicit|original)(?: version| edit| mix)?[)\]]?\s*$/, '')
    .replace(/our\b/g, 'or')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const officialBySpotify = new Map(songs.filter((s) => s.spotify).map((s) => [s.spotify!, s]));
const officialByName = new Map(songs.flatMap((s) => s.artists.map((a) => [`${norm(s.title)}|${norm(a)}`, s] as const)));

/** The official song a Spotify search result is, if it's already on the list (same track, or same title and artist). */
export function officialMatch(spotify: string, title: string, artists: string[]): Song | undefined {
  return (
    officialBySpotify.get(spotify) ?? artists.map((a) => officialByName.get(`${norm(title)}|${norm(a)}`)).find(Boolean)
  );
}

export const votingCloses: Date | null = data.closes ? new Date(data.closes) : null;
export const VOTES = 10;

/** Songs qualify if they were first released in this window (covers, remixes and reworks included). */
export const ELIGIBLE_FROM = '2025-12-01';
export const ELIGIBLE_TO = '2026-11-30';

/**
 * Whether a Spotify release date is in the window. Spotify sometimes only knows the month or the
 * year; a year that overlaps the window is "maybe", and can still be added.
 */
export function eligibility(released: string | null): 'yes' | 'no' | 'maybe' {
  if (!released) return 'maybe';
  const from = ELIGIBLE_FROM.slice(0, released.length);
  const to = ELIGIBLE_TO.slice(0, released.length);
  if (released < from || released > to) return 'no';
  // A bare year or month that only partly overlaps the window can't be settled.
  if (released.length === 4 && (released === from || released === to)) return 'maybe';
  return 'yes';
}

/** Details (release date, length) for added songs; official ones are in src/data/details.json. */
export const addedDetails = new Map<
  number,
  { genre: string | null; released: string | null; ms: number | null; explicit: boolean }
>();

/** A stable numeric id for an added song, from its Spotify id (well above the voting site's ids). */
export function addedId(spotify: string): number {
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < spotify.length; i++) {
    const c = spotify.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 1e9 + ((4294967296 * (2097151 & h2) + (h1 >>> 0)) % 9e15);
}

/** Makes an added song known to the app (songById, stats). Safe to call again. */
export function registerAdded(a: Added): Song {
  const id = addedId(a.spotify);
  const song: Song = {
    id,
    title: a.title,
    artist: a.artists.join(', '),
    artists: a.artists,
    aus: false, // Spotify doesn't say where an artist is from
    spotify: a.spotify,
    apple: null,
    youtube: null,
    added: true,
  };
  songById.set(id, song);
  // Spotify has no genre for a track, so added songs count as Other in the genre charts. The stats
  // only use full dates; a bare month or year is left out of the release-month chart.
  const released = a.released?.length === 10 ? a.released : null;
  addedDetails.set(id, { genre: null, released, ms: a.ms, explicit: a.explicit });
  return song;
}

export function unregisterAdded(id: number) {
  if (songById.get(id)?.added) songById.delete(id);
  addedDetails.delete(id);
}

export const spotifyUrl = (s: Song) =>
  s.spotify
    ? `https://open.spotify.com/track/${s.spotify}`
    : `https://open.spotify.com/search/${encodeURIComponent(`${s.title} ${s.artist}`)}`;
export const youtubeUrl = (s: Song) => (s.youtube ? `https://www.youtube.com/watch?v=${s.youtube}` : null);

/** The best place to hear a song: Spotify, then YouTube, then a Spotify search. */
export const listenUrl = (s: Song) => (s.spotify ? spotifyUrl(s) : (youtubeUrl(s) ?? spotifyUrl(s)));

export const appleUrl = (s: Song) => (s.apple ? `https://music.apple.com/au/song/${s.apple}` : null);
