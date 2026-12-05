/** Listen: play through the eligible songs and heart the ones worth voting for. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import SpotifyPlayer from './SpotifyPlayer';
import { Aus, Bookmark, Heart, HeartButton, LaterButton, typing } from './bits';
import { appleUrl, songById, songs, spotifyUrl, type Song } from '../../lib/songs';
import { rng } from '../../lib/random';
import { markHeard, toggleLater, toggleShortlist, useStore } from '../../lib/store';

type Show = 'all' | 'shortlist' | 'later';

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

export default function Discover() {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [ausOnly, setAusOnly] = useState(false);
  const [hideHeard, setHideHeard] = useState(false);
  const [show, setShow] = useState<Show>('all');
  const [order, setOrder] = useState<'shuffle' | 'az'>('shuffle');
  const [limit, setLimit] = useState(PAGE);
  const [autoNext, setAutoNext] = useState(true);
  const [interacted, setInteracted] = useState(false);

  const base = useMemo(() => (order === 'az' ? songs : shuffled(songs, store.seed)), [order, store.seed]);
  const heard = useMemo(() => new Set(store.heard), [store.heard]);
  const shortlist = useMemo(() => new Set(store.shortlist), [store.shortlist]);
  const later = useMemo(() => new Set(store.later), [store.later]);

  const [currentId, setCurrentId] = useState<number>(() => base[0].id);
  const current = songById.get(currentId)!;

  const list = useMemo(() => {
    const q = fold(query.trim());
    // The shortlist and listen-later list play in the order songs were added.
    const source =
      show === 'all' ? base : (show === 'shortlist' ? store.shortlist : store.later).map((id) => songById.get(id)!);
    return source.filter(
      (s) =>
        (!q || fold(`${s.title} ${s.artist}`).includes(q)) &&
        (!ausOnly || s.aus) &&
        (!hideHeard || !heard.has(s.id) || s.id === currentId),
    );
  }, [base, show, store.shortlist, store.later, query, ausOnly, hideHeard, heard, currentId]);

  useEffect(() => setLimit(PAGE), [query, ausOnly, hideHeard, show, order]);

  const play = useCallback((id: number) => {
    setInteracted(true);
    setCurrentId(id);
  }, []);

  const step = useCallback(
    (delta: number) => {
      if (!list.length) return;
      if (!current.spotify) markHeard(current.id);
      const i = list.findIndex((s) => s.id === currentId);
      const next = i === -1 ? list[0] : list[(i + delta + list.length) % list.length];
      play(next.id);
    },
    [list, current, currentId, play],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key.toLowerCase() === 's') toggleShortlist(currentId);
      else if (e.key.toLowerCase() === 'l') toggleLater(currentId);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, currentId]);

  const on = shortlist.has(current.id);
  const saved = later.has(current.id);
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
          <SpotifyPlayer
            trackId={current.spotify}
            autoplay={interacted}
            onListened={(id) => {
              const song = songs.find((x) => x.spotify === id);
              if (song) markHeard(song.id);
            }}
            onEnded={() => autoNext && step(1)}
          />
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

        <div className="controls">
          <button
            type="button"
            className={`btn big-heart ${on ? 'on' : ''}`}
            aria-pressed={on}
            onClick={() => toggleShortlist(current.id)}
          >
            <Heart filled={on} /> {on ? 'shortlisted' : 'shortlist it'}
          </button>
          <button
            type="button"
            className={`btn big-later ${saved ? 'on' : ''}`}
            aria-pressed={saved}
            title="Sounds good but you haven't really listened yet? Save it for later."
            onClick={() => toggleLater(current.id)}
          >
            <Bookmark filled={saved} /> {saved ? 'saved for later' : 'listen later'}
          </button>
          <button type="button" className="btn ghost" onClick={() => step(-1)} aria-label="Previous song">
            ← back
          </button>
          <button type="button" className="btn ghost" onClick={() => step(1)} aria-label="Next song">
            next →
          </button>
        </div>
        <div className="now-foot">
          <label className="check">
            <input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} /> play the next
            song when one ends
          </label>
          <p className="keys">
            <kbd>←</kbd> <kbd>→</kbd> skip · <kbd>S</kbd> shortlist · <kbd>L</kbd> later
          </p>
        </div>
      </section>

      <section className="browse" aria-label="All songs">
        <div className="filters">
          <div className="show" role="group" aria-label="Show">
            {(
              [
                ['all', 'all songs', songs.length],
                ['shortlist', '♥ shortlist', store.shortlist.length],
                ['later', 'listen later', store.later.length],
              ] as const
            ).map(([id, label, n]) => (
              <button
                key={id}
                type="button"
                className={`show-btn ${show === id ? 'active' : ''}`}
                aria-pressed={show === id}
                onClick={() => setShow(id)}
              >
                {id === 'later' && <Bookmark filled={show === id} />} {label} <span className="n">{n}</span>
              </button>
            ))}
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
              <input type="checkbox" checked={hideHeard} onChange={(e) => setHideHeard(e.target.checked)} /> hide ones
              I've heard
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
            · {store.heard.length} heard · {store.shortlist.length} shortlisted · {store.later.length} for later
          </p>
        </div>

        {list.length === 0 ? (
          <p className="empty">
            {show === 'later' && !store.later.length ? (
              <>
                Nothing saved for later yet. Tap <Bookmark filled={false} /> on a song that sounds good but you haven't
                properly heard, and it'll wait here.
              </>
            ) : show === 'shortlist' && !store.shortlist.length ? (
              <>
                No shortlist yet. Tap <Heart filled={false} /> on songs you'd vote for.
              </>
            ) : (
              'Nothing matches. Try a different search.'
            )}
          </p>
        ) : (
          <ol className="songs">
            {list.slice(0, limit).map((s) => (
              <li
                key={s.id}
                className={`song ${s.id === currentId ? 'current' : ''} ${heard.has(s.id) ? 'heard' : ''}`}
              >
                <button type="button" className="song-main" onClick={() => play(s.id)}>
                  <span className="song-title">{s.title}</span>
                  <span className="song-artist">{s.artist}</span>
                </button>
                {s.aus && <Aus />}
                <LaterButton song={s} on={later.has(s.id)} />
                <HeartButton song={s} on={shortlist.has(s.id)} />
              </li>
            ))}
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
