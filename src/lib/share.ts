/**
 * Share links carry a list of song ids in the URL (?list=...), in base 36,
 * so a top 30 fits in a short link. No server needed for the official songs.
 *
 * Added songs (not on the official list) go by their 22-character Spotify id;
 * the friend's browser looks them up through /api/tracks.
 */
import { lookupSpotify, toAdded } from './spotify';
import { addedId, songById, type Added } from './songs';

const PARAM = 'list';
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;

export function shareUrl(ids: number[]): string {
  const url = new URL(window.location.origin + window.location.pathname);
  const token = (id: number) => {
    const s = songById.get(id);
    return s?.added && s.spotify ? s.spotify : id.toString(36);
  };
  url.searchParams.set(PARAM, ids.map(token).join('.'));
  url.hash = 'votes';
  return url.toString();
}

export type Shared = {
  ids: number[]; // in the shared order
  /** Added songs in the list that this browser didn't know yet, from Spotify. */
  added: Added[];
};

/** The songs in the current page's share link, if it has one. Looks up added songs on Spotify. */
export async function readShared(): Promise<Shared | null> {
  const raw = new URLSearchParams(window.location.search).get(PARAM);
  if (!raw) return null;
  const list: { id: number; spotify: string | null }[] = [];
  for (const t of raw.split('.')) {
    const spotify = SPOTIFY_ID.test(t) ? t : null;
    const id = spotify ? addedId(spotify) : parseInt(t, 36);
    if (Number.isSafeInteger(id) && id > 0 && !list.some((x) => x.id === id)) list.push({ id, spotify });
  }
  const unknown = list.filter((t) => t.spotify && !songById.has(t.id)).map((t) => t.spotify!);
  let found: Added[] = [];
  if (unknown.length) {
    try {
      found = (await lookupSpotify(unknown.slice(0, 20))).map(toAdded);
    } catch {
      // Spotify unreachable: show the songs this browser already knows.
    }
  }
  const foundIds = new Set(found.map((a) => addedId(a.spotify)));
  const ids = list.map((t) => t.id).filter((id) => songById.has(id) || foundIds.has(id));
  return ids.length ? { ids, added: found } : null;
}

export function clearShared() {
  const url = new URL(window.location.href);
  url.searchParams.delete(PARAM);
  history.replaceState(null, '', url);
}
