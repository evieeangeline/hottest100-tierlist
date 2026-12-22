/**
 * Spotify search for adding songs, through the site's own routes (src/pages/api/), which hold
 * the Spotify app's keys. See src/lib/spotify-server.ts.
 */
import type { Added } from './songs';

export type Found = Added & { art: string | null };

/** What's saved for a found song (the cover art is only for the search results). */
export const toAdded = ({ art, ...song }: Found): Added => (void art, song);

async function get(path: string): Promise<Found[]> {
  const res = await fetch(path);
  const body = (await res.json().catch(() => ({}))) as { tracks?: Found[]; message?: string };
  if (!res.ok || !body.tracks) throw new Error(body.message ?? "Couldn't reach Spotify. Try again in a moment.");
  return body.tracks;
}

/** Up to 10 songs on Spotify matching a search. */
export const searchSpotify = (q: string) =>
  get(`/api/search?${new URLSearchParams({ q: q.trim().replace(/\s+/g, ' ').toLowerCase() })}`);

/** Songs by Spotify id (at most 20). */
export const lookupSpotify = (ids: string[]) =>
  ids.length ? get(`/api/tracks?${new URLSearchParams({ ids: ids.join(',') })}`) : Promise.resolve([]);
