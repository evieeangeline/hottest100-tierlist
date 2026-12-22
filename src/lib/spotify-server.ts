/**
 * Server-only: Spotify Web API calls for adding songs, made as the app (Client Credentials),
 * so visitors never sign in to Spotify and never see the keys.
 *
 * The app is on Spotify's Personal tier: one request quota for the whole developer account,
 * with limits Spotify doesn't publish. So the routes cache responses, and a quota error
 * (429 with reason QUOTA_EXCEEDED) stops all calls for a while instead of retrying.
 * https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal.md
 */
import { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET } from 'astro:env/server';

/** A track as the site's API returns it. */
export type Track = {
  spotify: string;
  title: string;
  artists: string[];
  released: string | null; // YYYY-MM-DD, YYYY-MM or YYYY, as precise as Spotify knows
  ms: number | null;
  explicit: boolean;
  art: string | null; // smallest album cover
};

export class SpotifyError extends Error {
  constructor(
    public code: 'not-configured' | 'quota' | 'busy' | 'forbidden' | 'failed',
    public retryAfter = 0,
  ) {
    super(code);
  }
}

type Img = { url: string; width: number | null };
type RawTrack = {
  id: string;
  name: string;
  artists: { name: string }[];
  album: { release_date?: string; images?: Img[] };
  duration_ms?: number;
  explicit?: boolean;
};

const toTrack = (t: RawTrack): Track => {
  const images = [...(t.album.images ?? [])].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return {
    spotify: t.id,
    title: t.name,
    artists: t.artists.map((a) => a.name),
    released: t.album.release_date ?? null,
    ms: t.duration_ms ?? null,
    explicit: !!t.explicit,
    art: images[0]?.url ?? null,
  };
};

let token: { value: string; expires: number } | null = null;
/** After a quota error, no calls until this time (ms). */
let pausedUntil = 0;

async function getToken(): Promise<string> {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET) throw new SpotifyError('not-configured');
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${btoa(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`)}`,
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new SpotifyError(res.status === 429 ? 'busy' : 'failed');
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, expires: Date.now() + body.expires_in * 1000 };
  return token.value;
}

async function call<T>(path: string, retried = false): Promise<T> {
  if (Date.now() < pausedUntil) throw new SpotifyError('quota');
  const res = await fetch(`https://api.spotify.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${await getToken()}` },
  });
  if (res.ok) return (await res.json()) as T;
  if (res.status === 401 && !retried) {
    token = null; // expired early: get a new one, once
    return call(path, true);
  }
  if (res.status === 429) {
    const body = (await res.json().catch(() => ({}))) as { reason?: string };
    if (body.reason === 'QUOTA_EXCEEDED') {
      pausedUntil = Date.now() + 60 * 60_000;
      throw new SpotifyError('quota');
    }
    throw new SpotifyError('busy', Number(res.headers.get('Retry-After')) || 5);
  }
  // 403: the app owner's Premium lapsed, or the app was restricted.
  throw new SpotifyError(res.status === 403 ? 'forbidden' : 'failed');
}

/** Up to 10 tracks matching a search (Spotify's limit per request), playable in Australia. */
export async function searchTracks(q: string): Promise<Track[]> {
  const params = new URLSearchParams({ q, type: 'track', market: 'AU', limit: '10' });
  const body = await call<{ tracks: { items: (RawTrack | null)[] } }>(`search?${params}`);
  return body.tracks.items.filter((t): t is RawTrack => !!t).map(toTrack);
}

/** Tracks by Spotify id (for share links that carry added songs). Each id counts against the quota. */
export async function getTracks(ids: string[]): Promise<Track[]> {
  if (!ids.length) return [];
  const params = new URLSearchParams({ ids: ids.join(','), market: 'AU' });
  const body = await call<{ tracks: (RawTrack | null)[] }>(`tracks?${params}`);
  return body.tracks.filter((t): t is RawTrack => !!t).map(toTrack);
}

/** Crude per-instance limit on requests per visitor, so one person can't use up the quota. */
const hits = new Map<string, number[]>();
export function tooMany(ip: string, perMinute = 20): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > perMinute;
}

/** A JSON response for a SpotifyError, with a message the page can show. */
export function errorResponse(err: unknown): Response {
  const e = err instanceof SpotifyError ? err : new SpotifyError('failed');
  const message: Record<SpotifyError['code'], string> = {
    'not-configured': "Spotify search isn't set up yet.",
    quota: 'Spotify search has had a lot of use today. Try again later, or let us know the song is missing.',
    busy: 'Spotify is busy. Try again in a few seconds.',
    forbidden: "Spotify turned the search down. It's on our side, not yours. Let us know the song is missing instead.",
    failed: "Couldn't reach Spotify. Try again in a moment.",
  };
  if (!(err instanceof SpotifyError)) console.error(err);
  else if (e.code === 'forbidden' || e.code === 'quota') console.error(`Spotify: ${e.code}`);
  return new Response(JSON.stringify({ error: e.code, message: message[e.code] }), {
    status: e.code === 'busy' ? 429 : 503,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...(e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {}),
    },
  });
}

export const json = (body: unknown, maxAge: number) =>
  new Response(JSON.stringify(body), {
    headers: {
      'Content-Type': 'application/json',
      // Vercel's CDN keeps answers, so the same search by many people costs one Spotify call.
      'Cache-Control': `public, max-age=300, s-maxage=${maxAge}, stale-while-revalidate=86400`,
    },
  });

export const clientIp = (request: Request, fallback: string) =>
  request.headers.get('x-forwarded-for')?.split(',')[0].trim() || fallback;
