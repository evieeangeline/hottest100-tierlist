/**
 * Everything a person does on the site, kept in their browser (localStorage).
 * No accounts: the share link is how a list moves between devices.
 */
import { useSyncExternalStore } from 'react';
import { choose as rankChoose, move as rankMove, settle, type Insertion, type Ranking } from './rank';
import { addedId, registerAdded, songById, unregisterAdded, type Added } from './songs';

const KEY = 'h100-tierlist:2026';
const UNDO_LIMIT = 50;

export type State = {
  shortlist: number[]; // in the order songs were added
  later: number[]; // songs to come back and listen to properly, in the order added
  passed: number[]; // songs marked "not quite": listened to, not voting for them
  ranked: number[]; // best first
  cur: Insertion | null; // the song being placed by this-or-that
  undo: Ranking[]; // earlier rankings, most recent last
  seed: number; // keeps the shuffled order the same between visits
  added: Added[]; // songs this person added from Spotify search, in the order added
};

const empty = (): State => ({
  shortlist: [],
  later: [],
  passed: [],
  ranked: [],
  cur: null,
  undo: [],
  seed: Math.floor(Math.random() * 2 ** 31),
  added: [],
});

const isAdded = (a: unknown): a is Added =>
  !!a &&
  typeof a === 'object' &&
  typeof (a as Added).spotify === 'string' &&
  /^[A-Za-z0-9]{22}$/.test((a as Added).spotify) &&
  typeof (a as Added).title === 'string' &&
  Array.isArray((a as Added).artists);

/** Saved added songs, registered so the lists below can keep them. */
function loadAdded(v: unknown): Added[] {
  if (!Array.isArray(v)) return [];
  const out = new Map<string, Added>();
  for (const a of v) if (isAdded(a)) out.set(a.spotify, a);
  const list = [...out.values()];
  list.forEach(registerAdded);
  return list;
}

const ids = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((id): id is number => songById.has(id)))] : [];

/** Reads saved state, dropping anything that no longer fits (e.g. a song removed from the list). */
function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return empty();
    const base = empty();
    const added = loadAdded(saved.added);
    const cur = saved.cur && songById.has(saved.cur.id) ? (saved.cur as Insertion) : null;
    const ranking = settle({ shortlist: ids(saved.shortlist), ranked: ids(saved.ranked), cur });
    return {
      ...base,
      ...ranking,
      later: ids(saved.later),
      passed: ids(saved.passed),
      seed: typeof saved.seed === 'number' ? saved.seed : base.seed,
      added,
    };
  } catch {
    return empty();
  }
}

let state: State = typeof window === 'undefined' ? empty() : load();
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  try {
    // Undo history only lasts for the visit, so it isn't saved.
    const { shortlist, later, passed, ranked, cur, seed, added } = next;
    localStorage.setItem(KEY, JSON.stringify({ shortlist, later, passed, ranked, cur, seed, added }));
  } catch {
    // Storage full or blocked (private mode): keep working for this visit.
  }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  // Keep two open tabs in step.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((l) => l());
    }
  });
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

const ranking = (s: State): Ranking => ({ shortlist: s.shortlist, ranked: s.ranked, cur: s.cur });

/** Applies a change to the ranking, remembering the old one for undo. */
function updateRanking(fn: (r: Ranking) => Ranking, remember = true) {
  const before = ranking(state);
  const after = settle(fn(before));
  set({ ...state, ...after, undo: remember ? [...state.undo, before].slice(-UNDO_LIMIT) : state.undo });
}

/**
 * What someone made of a song in Listen. A song has at most one: shortlisting a song
 * takes it off listen later, and so on.
 */
export type Verdict = 'shortlist' | 'later' | 'pass';

export function verdictOf(s: State, id: number): Verdict | null {
  if (s.shortlist.includes(id)) return 'shortlist';
  if (s.later.includes(id)) return 'later';
  if (s.passed.includes(id)) return 'pass';
  return null;
}

/** Gives a song a verdict (or clears it with null). A list it's already on keeps its place. */
export function setVerdict(id: number, v: Verdict | null) {
  const put = (list: number[], on: boolean) =>
    on ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id);
  const r = settle({ ...ranking(state), shortlist: put(state.shortlist, v === 'shortlist') });
  set({ ...state, ...r, later: put(state.later, v === 'later'), passed: put(state.passed, v === 'pass') });
}

/** Sets a verdict, or clears it if the song already has that one. */
export function toggleVerdict(id: number, v: Verdict) {
  setVerdict(id, verdictOf(state, id) === v ? null : v);
}

export const toggleShortlist = (id: number) => toggleVerdict(id, 'shortlist');

/** Adds songs from a shared list to the shortlist (moving them off the other lists). */
export function addToShortlist(add: number[]) {
  const adding = new Set(add);
  const r = settle({
    ...ranking(state),
    shortlist: [...state.shortlist, ...add.filter((id) => !state.shortlist.includes(id))],
  });
  set({
    ...state,
    ...r,
    later: state.later.filter((id) => !adding.has(id)),
    passed: state.passed.filter((id) => !adding.has(id)),
  });
}

/** Adds songs found on Spotify to this person's songs. Ones already added are updated. */
export function addSongs(add: Added[]) {
  if (!add.length) return;
  const bySpotify = new Map(state.added.map((a) => [a.spotify, a]));
  for (const a of add) bySpotify.set(a.spotify, a);
  const added = [...bySpotify.values()];
  added.forEach(registerAdded);
  set({ ...state, added });
}

/** Removes an added song, and takes it off every list. */
export function removeAdded(id: number) {
  const r = settle({ ...ranking(state), shortlist: state.shortlist.filter((x) => x !== id) });
  set({
    ...state,
    ...r,
    later: state.later.filter((x) => x !== id),
    passed: state.passed.filter((x) => x !== id),
    added: state.added.filter((a) => addedId(a.spotify) !== id),
  });
  unregisterAdded(id);
}

export function pick(candidateWins: boolean) {
  updateRanking((r) => rankChoose(r, candidateWins));
}

export function move(id: number, delta: number) {
  updateRanking((r) => rankMove(r, id, delta));
}

export function undo() {
  const last = state.undo[state.undo.length - 1];
  if (!last) return;
  // Undo restores the ranking, but keeps the current shortlist.
  const restored = settle({ ...last, shortlist: state.shortlist });
  set({ ...state, ...restored, undo: state.undo.slice(0, -1) });
}

/** Re-ranks from scratch, keeping the shortlist. */
export function restartRanking() {
  updateRanking((r) => ({ ...r, ranked: [], cur: null }));
}

/** Clears everything. */
export function resetAll() {
  state.added.forEach((a) => unregisterAdded(addedId(a.spotify)));
  set(empty());
}
