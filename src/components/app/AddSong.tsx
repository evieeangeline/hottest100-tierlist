/**
 * Add a song that isn't on the official list: search Spotify (through /api/search), check the
 * release date against this year's window, and add it to this person's songs.
 */
import { useState } from 'react';
import MissingSong from './MissingSong';
import { searchSpotify, toAdded, type Found } from '../../lib/spotify';
import { addedId, eligibility, officialMatch, songById } from '../../lib/songs';
import { addSongs, useStore } from '../../lib/store';

/** "17 Oct 2026", "Oct 2026" or "2026", as precise as Spotify knows. */
function releasedOn(d: string): string {
  if (d.length === 4) return d;
  const opts: Intl.DateTimeFormatOptions =
    d.length === 7 ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' };
  return new Date(`${d.length === 7 ? `${d}-01` : d}T12:00:00`).toLocaleDateString('en-AU', opts);
}

export default function AddSong({
  initial = '',
  onPlay,
  onClose,
}: {
  initial?: string;
  onPlay: (id: number) => void;
  onClose: () => void;
}) {
  useStore(); // re-render when songs are added
  const [term, setTerm] = useState(initial);
  const [results, setResults] = useState<Found[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);

  const search = async (e?: React.SubmitEvent) => {
    e?.preventDefault();
    const q = term.trim();
    if (q.length < 2) return;
    setBusy(true);
    setError('');
    try {
      setResults(await searchSpotify(q));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't reach Spotify. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  if (missing) return <MissingSong initial={term.trim()} onClose={() => setMissing(false)} />;

  return (
    <section className="add-song card" aria-label="Add a song">
      <div className="add-head">
        <p className="label">add a song that's not here</p>
        <button type="button" className="btn ghost small" onClick={onClose} aria-label="Close add a song">
          ✕
        </button>
      </div>
      <p className="hint">
        Songs first released between 1 December 2025 and 30 November 2026 can be added; covers, remixes and reworks
        count. Added songs are only in your lists, and might not be on the official ballot.
      </p>
      <form className="add-search" onSubmit={search}>
        <input
          type="search"
          className="search"
          placeholder="Song and artist"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Search Spotify for a song"
          autoFocus
        />
        <button type="submit" className="btn" disabled={busy || term.trim().length < 2}>
          {busy ? 'searching…' : 'search'}
        </button>
      </form>
      {error && <p className="form-error">{error}</p>}

      {results && (
        <>
          {results.length === 0 ? (
            <p className="empty">No songs found. Try fewer words, or just the artist.</p>
          ) : (
            <ol className="found">
              {results.map((r) => {
                const official = officialMatch(r.spotify, r.title, r.artists);
                const mine = songById.get(addedId(r.spotify));
                const already = official ?? mine;
                const ok = eligibility(r.released);
                return (
                  <li key={r.spotify} className={`found-item ${ok === 'no' && !already ? 'ineligible' : ''}`}>
                    {r.art ? (
                      <img src={r.art} alt="" width={48} height={48} loading="lazy" />
                    ) : (
                      <span className="art" />
                    )}
                    <span className="found-main">
                      <span className="song-title">{r.title}</span>
                      <span className="song-artist">{r.artists.join(', ')}</span>
                      <span className="found-date">
                        {r.released ? `released ${releasedOn(r.released)}` : 'release date unknown'}
                        {!already && ok === 'no' && ' · outside this year’s window'}
                        {!already && ok === 'maybe' && ' · Spotify only knows the year, so check it qualifies'}
                      </span>
                    </span>
                    {already ? (
                      <button type="button" className="btn ghost small" onClick={() => onPlay(already.id)}>
                        {official ? 'on the list · play' : 'added · play'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn small"
                        disabled={ok === 'no'}
                        onClick={() => {
                          addSongs([toAdded(r)]);
                          onPlay(addedId(r.spotify));
                        }}
                      >
                        add
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          <p className="add-foot">
            <span className="from-spotify">Results from Spotify.</span> Can't find it, or the date's wrong?{' '}
            <button type="button" className="linkish" onClick={() => setMissing(true)}>
              Let us know
            </button>
          </p>
        </>
      )}
    </section>
  );
}
