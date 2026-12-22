/** GET /api/search?q=…: up to 10 Spotify tracks for the "add a song" search. */
import type { APIRoute } from 'astro';
import { clientIp, errorResponse, json, searchTracks, tooMany } from '../../lib/spotify-server';

export const prerender = false;

export const GET: APIRoute = async ({ url, request, clientAddress }) => {
  // The page sends searches lower-cased and trimmed, so the CDN cache gets more hits.
  const q = (url.searchParams.get('q') ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (q.length < 2 || q.length > 100) return json({ tracks: [] }, 3600);
  if (tooMany(clientIp(request, clientAddress))) {
    return new Response(JSON.stringify({ error: 'busy', message: 'Slow down a little, then try again.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': '30' },
    });
  }
  try {
    return json({ tracks: await searchTracks(q) }, 3600);
  } catch (err) {
    return errorResponse(err);
  }
};
