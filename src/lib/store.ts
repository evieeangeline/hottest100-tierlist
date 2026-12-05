/**
 * Everything a person does on the site, kept in their browser (localStorage).
 * No accounts: the share link is how a list moves between devices.
 */
import { useSyncExternalStore } from 'react';
import { choose as rankChoose, move as rankMove, settle, type Insertion, type Ranking } from './rank';
import { songById } from './songs';

const KEY = 'h100-tierlist:2026';
const UNDO_LIMIT = 50;

export type State = {
  shortlist: number[]; // in the order songs were added
  later: number[]; // songs to come back and listen to properly, in the order added
  heard: number[]; // songs that have been played for a few seconds
  ranked: number[]; // best first
  cur: Insertion | null; // the song being placed by this-or-that
  undo: Ranking[]; // earlier rankings, most recent last
  seed: number; // keeps the shuffled order the same between visits
};

const empty = (): State => ({
  shortlist: [],
  later: [],
  heard: [],
  ranked: [],
  cur: null,
  undo: [],
  seed: Math.floor(Math.random() * 2 ** 31),
});

const ids = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((id): id is number => songById.has(id)))] : [];

/** Reads saved state, dropping anything that no longer fits (e.g. a song removed from the list). */
function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return empty();
    const base = empty();
    const cur = saved.cur && songById.has(saved.cur.id) ? (saved.cur as Insertion) : null;
    const ranking = settle({ shortlist: ids(saved.shortlist), ranked: ids(saved.ranked), cur });
    return {
      ...base,
      ...ranking,
      later: ids(saved.later),
      heard: ids(saved.heard),
      seed: typeof saved.seed === 'number' ? saved.seed : base.seed,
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
    const { shortlist, later, heard, ranked, cur, seed } = next;
    localStorage.setItem(KEY, JSON.stringify({ shortlist, later, heard, ranked, cur, seed }));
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

export const isShortlisted = (s: State, id: number) => s.shortlist.includes(id);

export function toggleShortlist(id: number) {
  updateRanking(
    (r) => ({
      ...r,
      shortlist: r.shortlist.includes(id) ? r.shortlist.filter((x) => x !== id) : [...r.shortlist, id],
    }),
    false,
  );
}

export function addToShortlist(add: number[]) {
  updateRanking(
    (r) => ({ ...r, shortlist: [...r.shortlist, ...add.filter((id) => !r.shortlist.includes(id))] }),
    false,
  );
}

/** Adds a song to, or takes it off, the listen-later list. Separate from the shortlist. */
export function toggleLater(id: number) {
  set({ ...state, later: state.later.includes(id) ? state.later.filter((x) => x !== id) : [...state.later, id] });
}

export function markHeard(id: number) {
  if (!state.heard.includes(id)) set({ ...state, heard: [...state.heard, id] });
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
  set(empty());
}
