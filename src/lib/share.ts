/**
 * Share links carry a list of song ids in the URL (?list=...), in base 36,
 * so a top 30 fits in a short link. No server needed.
 */
import { songById } from './songs';

const PARAM = 'list';

export function shareUrl(ids: number[]): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set(PARAM, ids.map((id) => id.toString(36)).join('.'));
  url.hash = 'votes';
  return url.toString();
}

/** The song ids in the current page's share link, if it has one. */
export function readShared(): number[] | null {
  const raw = new URLSearchParams(window.location.search).get(PARAM);
  if (!raw) return null;
  const ids = raw
    .split('.')
    .map((s) => parseInt(s, 36))
    .filter((id) => songById.has(id));
  return ids.length ? [...new Set(ids)] : null;
}

export function clearShared() {
  const url = new URL(window.location.href);
  url.searchParams.delete(PARAM);
  history.replaceState(null, '', url);
}
