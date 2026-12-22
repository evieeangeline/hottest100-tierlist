/** GET /api/tracks?ids=a,b,…: Spotify tracks by id, for share links that carry added songs. */
import type { APIRoute } from 'astro';
import { clientIp, errorResponse, getTracks, json, tooMany } from '../../lib/spotify-server';

export const prerender = false;

const MAX = 20;

export const GET: APIRoute = async ({ url, request, clientAddress }) => {
  const ids = [
    ...new Set(
      (url.searchParams.get('ids') ?? '')
        .split(',')
        .filter((id) => /^[A-Za-z0-9]{22}$/.test(id))
        .slice(0, MAX),
    ),
  ];
  if (!ids.length) return json({ tracks: [] }, 3600);
  if (tooMany(clientIp(request, clientAddress))) {
    return new Response(JSON.stringify({ error: 'busy', message: 'Slow down a little, then try again.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': '30' },
    });
  }
  try {
    return json({ tracks: await getTracks(ids) }, 86400);
  } catch (err) {
    return errorResponse(err);
  }
};
