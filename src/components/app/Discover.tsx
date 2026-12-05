/**
 * Listen: play through the eligible songs and give each one a verdict:
 * shortlist it (1), listen later (2) or not quite (3). A verdict moves on to the next song.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import SpotifyPlayer from './SpotifyPlayer';
import YouTubePlayer from './YouTubePlayer';
import { Aus, typing, VERDICTS, VerdictToggle } from './bits';
import { appleUrl, songById, songs, spotifyUrl, type Song } from '../../lib/songs';
import { rng } from '../../lib/random';
import { setVerdict, useStore, verdictOf, type Verdict } from '../../lib/store';

type Show = 'all' | Verdict;
const ORDER: Verdict[] = ['shortlist', 'later', 'pass'];
const PAGE = 60;

function shuffled(list: Song[], seed: number): Song[] {
  const rand = rng(seed);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

const EMPTY: Record<Verdict, string> = {
  shortlist: "No shortlist yet. Press 1 on songs you'd vote for.",
  later: "Nothing saved for later. Press 2 on a song that sounds good but you haven't properly heard.",
  pass: 'Nothing here yet. Press 3 on songs that are not quite for you.',
};

export default function Discover() {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [ausOnly, setAusOnly] = useState(false);
  const [hideSorted, setHideSorted] = useState(false);
  const [show, setShow] = useState<Show>('all');
  const [order, setOrder] = useState<'shuffle' | 'az'>('shuffle');
  const [limit, setLimit] = useState(PAGE);
  const [autoNext, setAutoNext] = useState(true);
  const [interacted, setInteracted] = useState(false);

  const base = useMemo(() => (order === 'az' ? songs : shuffled(songs, store.seed)), [order, store.seed]);
  const lists: Record<Verdict, number[]> = { shortlist: store.shortlist, later: store.later, pass: store.passed };
  const sorted = store.shortlist.length + store.later.length + store.passed.length;

  const [currentId, setCurrentId] = useState<number>(() => base[0].id);
  const current = songById.get(currentId)!;
  const verdict = verdictOf(store, currentId);

  const list = useMemo(() => {
    const q = fold(query.trim());
    // Your own lists play in the order songs were added.
    const own = show === 'shortlist' ? store.shortlist : show === 'later' ? store.later : store.passed;
    const source = show === 'all' ? base : own.map((id) => songById.get(id)!);
    return source.filter(
      (s) =>
        (!q || fold(`${s.title} ${s.artist}`).includes(q)) &&
        (!ausOnly || s.aus) &&
        (!hideSorted || s.id === currentId || !verdictOf(store, s.id)),
    );
  }, [base, show, store, query, ausOnly, hideSorted, currentId]);

  useEffect(() => setLimit(PAGE), [query, ausOnly, hideSorted, show, order]);

  const play = useCallback((id: number) => {
    setInteracted(true);
    setCurrentId(id);
  }, []);

  /** The song `delta` places from the current one in the list, wrapping around. */
  const neighbour = useCallback(
    (delta: number): number | null => {
      if (!list.length) return null;
      const i = list.findIndex((s) => s.id === currentId);
      return i === -1 ? list[0].id : list[(i + delta + list.length) % list.length].id;
    },
    [list, currentId],
  );

  const step = useCallback(
    (delta: number) => {
      const id = neighbour(delta);
      if (id !== null) play(id);
    },
    [neighbour, play],
  );

  /** Gives the playing song a verdict and moves on. Pressing the same one again takes it back. */
  const decide = useCallback(
    (v: Verdict) => {
      if (verdictOf(store, currentId) === v) return setVerdict(currentId, null);
      const next = neighbour(1); // worked out before the lists change
      setVerdict(currentId, v);
      if (next !== null && next !== currentId) play(next);
    },
    [store, currentId, neighbour, play],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const v = ORDER.find((x) => VERDICTS[x].key === e.key);
      if (v) decide(v);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, decide]);

  const apple = appleUrl(current);

  return (
    <div className="discover">
      <section className="now card" aria-label="Now playing">
        <div className="now-head">
          <p className="label">now playing</p>
          <h2 className="now-title">{current.title}</h2>
          <p className="now-artist">
            {current.artist} {current.aus && <Aus />}
          </p>
        </div>

        {current.spotify ? (
          <SpotifyPlayer trackId={current.spotify} autoplay={interacted} onEnded={() => autoNext && step(1)} />
        ) : current.youtube ? (
          <YouTubePlayer videoId={current.youtube} autoplay={interacted} onEnded={() => autoNext && step(1)} />
        ) : (
          <div className="no-spotify">
            <p>This one isn't on Spotify.</p>
            <p>
              {apple && (
                <a href={apple} target="_blank" rel="noopener">
                  Listen on Apple Music ↗
                </a>
              )}{' '}
              <a href={spotifyUrl(current)} target="_blank" rel="noopener">
                Search Spotify ↗
              </a>
            </p>
          </div>
        )}

        <div className="verdicts">
          {ORDER.map((v) => {
            const { key, label, done, Icon } = VERDICTS[v];
            const on = verdict === v;
            return (
              <button
                key={v}
                type="button"
                className={`btn verdict verdict-${v} ${on ? 'on' : ''}`}
                aria-pressed={on}
                aria-keyshortcuts={key}
                onClick={() => decide(v)}
              >
                <kbd>{key}</kbd>
                <Icon filled={on} />
                <span>{on ? done : label}</span>
              </button>
            );
          })}
        </div>
        <div className="nav">
          <button type="button" className="btn ghost" onClick={() => step(-1)} aria-keyshortcuts="ArrowLeft">
            ← back
          </button>
          <button type="button" className="btn ghost" onClick={() => step(1)} aria-keyshortcuts="ArrowRight">
            next →
          </button>
        </div>
        <div className="now-foot">
          <label className="check">
            <input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} /> play the next
            song when one ends
          </label>
          <p className="keys">
            <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> decide · <kbd>←</kbd> <kbd>→</kbd> back / next
          </p>
        </div>
      </section>

      <section className="browse" aria-label="All songs">
        <div className="filters">
          <div className="show" role="group" aria-label="Show">
            <button
              type="button"
              className={`show-btn ${show === 'all' ? 'active' : ''}`}
              aria-pressed={show === 'all'}
              onClick={() => setShow('all')}
            >
              all songs <span className="n">{songs.length}</span>
            </button>
            {ORDER.map((v) => {
              const { list: label, Icon } = VERDICTS[v];
              return (
                <button
                  key={v}
                  type="button"
                  className={`show-btn ${show === v ? 'active' : ''}`}
                  aria-pressed={show === v}
                  onClick={() => setShow(v)}
                >
                  <Icon filled={show === v} /> {label} <span className="n">{lists[v].length}</span>
                </button>
              );
            })}
          </div>
          <input
            type="search"
            className="search"
            placeholder="Search songs or artists"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search songs or artists"
          />
          <div className="chips">
            <label className="chip">
              <input type="checkbox" checked={ausOnly} onChange={(e) => setAusOnly(e.target.checked)} /> Aussie only
            </label>
            <label className="chip">
              <input type="checkbox" checked={hideSorted} onChange={(e) => setHideSorted(e.target.checked)} /> hide ones
              I've sorted
            </label>
            <select
              className="chip"
              value={order}
              disabled={show !== 'all'}
              title={show !== 'all' ? 'Your lists play in the order you added songs' : undefined}
              onChange={(e) => setOrder(e.target.value as 'shuffle' | 'az')}
              aria-label="Order"
            >
              <option value="shuffle">shuffled</option>
              <option value="az">artist A–Z</option>
            </select>
          </div>
          <p className="count">
            {show !== 'all' || list.length === songs.length
              ? `${list.length} ${list.length === 1 ? 'song' : 'songs'}`
              : `${list.length} of ${songs.length} songs`}{' '}
            · {sorted} sorted, {songs.length - sorted} to go
          </p>
        </div>

        {list.length === 0 ? (
          <p className="empty">
            {show !== 'all' && !lists[show].length ? EMPTY[show] : 'Nothing matches. Try a different search.'}
          </p>
        ) : (
          <ol className="songs">
            {list.slice(0, limit).map((s) => {
              const v = verdictOf(store, s.id);
              return (
                <li key={s.id} className={`song ${s.id === currentId ? 'current' : ''} ${v ? `is-${v}` : ''}`}>
                  <button type="button" className="song-main" onClick={() => play(s.id)}>
                    <span className="song-title">{s.title}</span>
                    <span className="song-artist">{s.artist}</span>
                  </button>
                  {s.aus && <Aus />}
                  {ORDER.map((x) => (
                    <VerdictToggle key={x} song={s} verdict={x} on={v === x} />
                  ))}
                </li>
              );
            })}
          </ol>
        )}
        {list.length > limit && (
          <button type="button" className="btn ghost more" onClick={() => setLimit((n) => n + PAGE)}>
            show more ({list.length - limit} to go)
          </button>
        )}
      </section>
    </div>
  );
}
