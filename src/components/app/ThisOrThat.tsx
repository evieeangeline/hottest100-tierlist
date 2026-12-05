/** This or that: two shortlisted songs side by side, pick one, repeat until the shortlist is in order. */
import { useEffect } from 'react';
import { Aus, typing } from './bits';
import { matchup, picksLeft, pending } from '../../lib/rank';
import { songById, spotifyUrl, type Song } from '../../lib/songs';
import { pick, restartRanking, undo, useStore } from '../../lib/store';

function Contender({ song, side, onPick }: { song: Song; side: 'left' | 'right'; onPick: () => void }) {
  return (
    <article className={`contender card ${side}`}>
      <h3 className="c-title">{song.title}</h3>
      <p className="c-artist">
        {song.artist} {song.aus && <Aus />}
      </p>
      {song.spotify ? (
        <iframe
          className="mini-player"
          title={`${song.title} on Spotify`}
          src={`https://open.spotify.com/embed/track/${song.spotify}?theme=0`}
          height="80"
          loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        />
      ) : song.youtube ? (
        <iframe
          className="mini-video"
          title={`${song.title} on YouTube`}
          src={`https://www.youtube-nocookie.com/embed/${song.youtube}?rel=0&modestbranding=1&playsinline=1`}
          loading="lazy"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <a className="mini-link" href={spotifyUrl(song)} target="_blank" rel="noopener">
          not on Spotify: search for it ↗
        </a>
      )}
      <button type="button" className="btn pick" onClick={onPick}>
        {side === 'left' ? '← this one' : 'this one →'}
      </button>
    </article>
  );
}

export default function ThisOrThat() {
  const store = useStore();
  const m = matchup(store);
  // Put the song being placed on a random-looking but stable side.
  const flip = m ? (m[0] * 31 + m[1]) % 2 === 1 : false;
  const [left, right] = m ? (flip ? [m[1], m[0]] : m) : [0, 0];
  const choose = (side: 'left' | 'right') => pick((side === 'left') !== flip);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (m && e.key === 'ArrowLeft') choose('left');
      else if (m && e.key === 'ArrowRight') choose('right');
      else if (e.key.toLowerCase() === 'u') undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (store.shortlist.length < 2) {
    return (
      <div className="empty-state card">
        <p className="label">nothing to compare yet</p>
        <p>
          Heart at least two songs in <a href="#listen">Listen</a>, then come back to put them in order.
        </p>
      </div>
    );
  }

  const placed = store.ranked.length;
  const total = store.shortlist.length;
  const left_ = picksLeft(store);

  return (
    <div className="tot">
      <div className="tot-status">
        <p>
          <strong>{placed}</strong> of {total} songs ranked
          {m ? (
            <>
              {' '}
              · about <strong>{left_}</strong> {left_ === 1 ? 'pick' : 'picks'} to go
            </>
          ) : null}
        </p>
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${(placed / total) * 100}%` }} />
        </div>
      </div>

      {m ? (
        <>
          <p className="tot-q">which one would you rather vote for?</p>
          <div className="arena">
            <Contender key={left} song={songById.get(left)!} side="left" onPick={() => choose('left')} />
            <span className="or" aria-hidden="true">
              or
            </span>
            <Contender key={right} song={songById.get(right)!} side="right" onPick={() => choose('right')} />
          </div>
        </>
      ) : (
        <div className="empty-state card">
          <p className="label">all sorted!</p>
          <p>
            Your shortlist is in order. See your <a href="#votes">top 10</a>, or shortlist more songs and they'll join
            the queue.
          </p>
        </div>
      )}

      <div className="tot-actions">
        <button type="button" className="btn ghost" onClick={undo} disabled={!store.undo.length}>
          ↶ undo
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => confirm('Start the ranking again? Your shortlist stays.') && restartRanking()}
          disabled={placed < 2}
        >
          start ranking again
        </button>
        <p className="keys">
          <kbd>←</kbd> <kbd>→</kbd> pick · <kbd>U</kbd> undo
          {pending(store).length > 0 && ` · ${pending(store).length} waiting`}
        </p>
      </div>
    </div>
  );
}
