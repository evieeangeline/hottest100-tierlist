/**
 * This-or-that ranking by binary insertion.
 *
 * `ranked` is the finished order, best first. Shortlisted songs that aren't in it
 * yet are slotted in one at a time: `cur` is the song being placed, and [lo, hi)
 * is the range of positions it could still go. Each pick halves that range, so
 * placing a song among n ranked ones takes about log2(n) picks.
 */
export type Insertion = { id: number; lo: number; hi: number };
export type Ranking = { shortlist: number[]; ranked: number[]; cur: Insertion | null };

/** Shortlisted songs that are neither ranked nor being placed, in the order they were added. */
export function pending(r: Ranking): number[] {
  const placed = new Set(r.ranked);
  return r.shortlist.filter((id) => !placed.has(id) && id !== r.cur?.id);
}

/** Drops songs no longer shortlisted and starts placing the next song if nothing is in progress. */
export function settle(r: Ranking): Ranking {
  const keep = new Set(r.shortlist);
  let ranked = r.ranked.filter((id) => keep.has(id));
  let cur = r.cur && keep.has(r.cur.id) ? r.cur : null;
  // If ranked songs were removed, the search range no longer lines up: search the whole list again.
  if (cur && ranked.length !== r.ranked.length) cur = { id: cur.id, lo: 0, hi: ranked.length };
  if (!cur) {
    const next = pending({ ...r, ranked, cur: null });
    if (next.length && ranked.length === 0) ranked = [next.shift()!];
    if (next.length) cur = { id: next[0], lo: 0, hi: ranked.length };
  }
  return { shortlist: r.shortlist, ranked, cur };
}

/** The two songs to compare now: the one being placed, and the ranked song in the middle of its range. */
export function matchup(r: Ranking): [candidate: number, opponent: number] | null {
  if (!r.cur) return null;
  return [r.cur.id, r.ranked[Math.floor((r.cur.lo + r.cur.hi) / 2)]];
}

/** Records a pick. `candidateWins` is true when the song being placed was chosen. */
export function choose(r: Ranking, candidateWins: boolean): Ranking {
  if (!r.cur) return r;
  const mid = Math.floor((r.cur.lo + r.cur.hi) / 2);
  const lo = candidateWins ? r.cur.lo : mid + 1;
  const hi = candidateWins ? mid : r.cur.hi;
  if (lo < hi) return { ...r, cur: { id: r.cur.id, lo, hi } };
  const ranked = [...r.ranked.slice(0, lo), r.cur.id, ...r.ranked.slice(lo)];
  return settle({ ...r, ranked, cur: null });
}

/** Moves a ranked song up (negative) or down (positive) by hand. */
export function move(r: Ranking, id: number, delta: number): Ranking {
  const from = r.ranked.indexOf(id);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= r.ranked.length) return r;
  const ranked = [...r.ranked];
  [ranked[from], ranked[to]] = [ranked[to], ranked[from]];
  // The order changed under the search, so search the whole list again.
  const cur = r.cur && { id: r.cur.id, lo: 0, hi: ranked.length };
  return { ...r, ranked, cur };
}

/** Roughly how many picks are left. */
export function picksLeft(r: Ranking): number {
  let n = r.ranked.length;
  let left = r.cur ? Math.ceil(Math.log2(r.cur.hi - r.cur.lo + 1)) : 0;
  if (r.cur) n++;
  for (let i = 0; i < pending(r).length; i++, n++) left += n === 0 ? 0 : Math.ceil(Math.log2(n + 1));
  return left;
}
