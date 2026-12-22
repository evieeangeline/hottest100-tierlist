/**
 * Numbers for the stats page: genre, Aussie share, release month and length of a set
 * of songs, with the whole eligible list as the baseline to compare against.
 * Song details (genre, release date, length) come from src/data/details.json.
 */
import details from '../data/details.json';
import { addedDetails, songs, type Song } from './songs';

type Detail = { genre: string | null; released: string | null; ms: number | null; explicit: boolean };
const detailById = details as Record<string, Detail>;
export const detailOf = (s: Song): Detail | undefined => detailById[s.id] ?? addedDetails.get(s.id);

export const isLikeAVersion = (s: Song) => /\[triple j Like A Version \d{4}\]/i.test(s.title);
/** The song name without the "[triple j Like A Version 2026]" tag. */
export const shortTitle = (s: Song) => s.title.replace(/\s*\[triple j Like A Version \d{4}\]\s*$/i, '');

/**
 * Apple's 39 genres, folded into families a chart can carry. Anything not listed
 * goes to Other. Order here is only for lookup; charts rank by count.
 */
const FAMILIES: Record<string, string[]> = {
  'Alternative & indie': ['Alternative', 'Indie Rock', 'Psychedelic'],
  Pop: ['Pop', 'Indie Pop', 'Pop/Rock', 'J-Pop', 'K-Pop'],
  'Hip-hop & rap': ['Hip-Hop/Rap', 'Hip-Hop', 'Rap', 'Alternative Rap', 'Latin Urban', 'UK Hip-Hop', 'Drill'],
  'Dance & electronic': ['Dance', 'Electronic', 'House', 'Garage', 'Electronica', 'Techno', 'Drum & Bass', 'Dubstep'],
  'Rock, punk & metal': ['Rock', 'Metal', 'Punk', 'EMO', 'Pop Punk', 'Soft Rock', 'Hard Rock', 'Hardcore'],
  'R&B & soul': ['R&B/Soul', 'Neo-Soul', 'Contemporary R&B', 'Funk', 'Afrobeats', 'Afro-Beat', 'Reggae', 'Soul'],
  'Folk & singer-songwriter': [
    'Singer/Songwriter',
    'Folk',
    'Alternative Folk',
    'Country',
    'New Acoustic',
    'Alternative Country',
  ],
};
const familyOfGenre = new Map(Object.entries(FAMILIES).flatMap(([family, gs]) => gs.map((g) => [g, family])));

export const LIKE_A_VERSION = 'Like A Version';
export const OTHER = 'Other';

export function familyOf(s: Song): string {
  const genre = detailOf(s)?.genre;
  if (genre) return familyOfGenre.get(genre) ?? OTHER;
  return isLikeAVersion(s) ? LIKE_A_VERSION : OTHER;
}

/** Apple's own genre name, for tooltips and drill-downs. */
export const genreOf = (s: Song) => detailOf(s)?.genre ?? (isLikeAVersion(s) ? 'Like A Version cover' : 'unknown');

/** A song's artists, minus "triple j" (credited on every Like A Version). */
export function artistsOf(s: Song): string[] {
  const named = s.artists.filter((a) => a.toLowerCase() !== 'triple j');
  return named.length ? named : [s.artist];
}

export type Count = { key: string; n: number; share: number; songs: Song[] };

function countBy(list: Song[], key: (s: Song) => string): Count[] {
  const groups = new Map<string, Song[]>();
  for (const s of list) {
    const k = key(s);
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return [...groups.entries()]
    .map(([k, ss]) => ({ key: k, n: ss.length, share: list.length ? ss.length / list.length : 0, songs: ss }))
    .sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
}

/** Genre families, biggest first, with Other and Like A Version kept at the end. */
export function genreCounts(list: Song[]): Count[] {
  const counts = countBy(list, familyOf);
  const tail = (k: string) => (k === OTHER ? 2 : k === LIKE_A_VERSION ? 1 : 0);
  return counts.sort((a, b) => tail(a.key) - tail(b.key) || b.n - a.n);
}

/** The whole eligible list, for "compared with all 1,000 songs". */
export const baseline = {
  aus: songs.filter((s) => s.aus).length / songs.length,
  genres: new Map(genreCounts(songs).map((c) => [c.key, c.share])),
  explicit: songs.filter((s) => detailOf(s)?.explicit).length / songs.length,
};

/** The eligibility year runs December to November: one column per month, plus anything earlier. */
export const MONTHS = (() => {
  const out: { key: string; label: string }[] = [{ key: 'earlier', label: 'earlier' }];
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(2025, 11 + i, 1));
    out.push({
      key: d.toISOString().slice(0, 7),
      label: d.toLocaleString('en-AU', { month: 'short', timeZone: 'UTC' }),
    });
  }
  return out;
})();

export function monthCounts(list: Song[]): Count[] {
  const first = MONTHS[1].key;
  const groups = new Map<string, Song[]>(MONTHS.map((m) => [m.key, []]));
  for (const s of list) {
    const released = detailOf(s)?.released;
    if (!released) continue;
    const k = released.slice(0, 7) < first ? 'earlier' : released.slice(0, 7);
    groups.get(k)?.push(s);
  }
  const dated = [...groups.values()].reduce((n, ss) => n + ss.length, 0);
  return MONTHS.map((m) => {
    const ss = groups.get(m.key) ?? [];
    return { key: m.key, n: ss.length, share: dated ? ss.length / dated : 0, songs: ss };
  });
}

/** Artists with more than one song in the list (collabs count for each artist). */
export function repeatArtists(list: Song[]): Count[] {
  const groups = new Map<string, Song[]>();
  for (const s of list)
    for (const a of artistsOf(s)) {
      groups.set(a, [...(groups.get(a) ?? []), s]);
    }
  return [...groups.entries()]
    .filter(([, ss]) => ss.length > 1)
    .map(([k, ss]) => ({ key: k, n: ss.length, share: ss.length / list.length, songs: ss }))
    .sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
}

export type Summary = {
  n: number;
  artists: number;
  aus: number;
  explicit: number;
  likeAVersions: number;
  totalMs: number;
  timed: Song[]; // songs with a known length, shortest first
  dated: Song[]; // songs with a release date, oldest first
};

export function summarise(list: Song[]): Summary {
  const timed = list.filter((s) => detailOf(s)?.ms).sort((a, b) => detailOf(a)!.ms! - detailOf(b)!.ms!);
  const dated = list
    .filter((s) => detailOf(s)?.released)
    .sort((a, b) => detailOf(a)!.released!.localeCompare(detailOf(b)!.released!));
  return {
    n: list.length,
    artists: new Set(list.flatMap((s) => artistsOf(s))).size,
    aus: list.filter((s) => s.aus).length,
    explicit: list.filter((s) => detailOf(s)?.explicit).length,
    likeAVersions: list.filter(isLikeAVersion).length,
    totalMs: timed.reduce((t, s) => t + detailOf(s)!.ms!, 0),
    timed,
    dated,
  };
}

export const minutes = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const runtime = (ms: number) => {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`;
};

export const pct = (x: number) => `${Math.round(x * 100)}%`;

export const releasedOn = (s: Song) => {
  const r = detailOf(s)?.released;
  return r
    ? new Date(r + 'T00:00:00Z').toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '';
};
