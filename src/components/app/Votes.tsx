/** My votes: the ranked shortlist, with the top 10 as the votes to enter on the official site. */
import { useState } from 'react';
import { Aus, Heart } from './bits';
import { pending } from '../../lib/rank';
import { shareUrl } from '../../lib/share';
import { listenUrl, songById, VOTES, votingCloses } from '../../lib/songs';
import { move, resetAll, toggleShortlist, useStore } from '../../lib/store';

const OFFICIAL = 'https://hottest100.abc.net.au/';

function daysLeft(): string | null {
  if (!votingCloses) return null;
  const days = Math.ceil((votingCloses.getTime() - Date.now()) / 86_400_000);
  if (days < 0) return 'Voting has closed.';
  if (days === 0) return 'Voting closes today!';
  return `Voting closes in ${days} ${days === 1 ? 'day' : 'days'}.`;
}

function Row({ id, pos, total }: { id: number; pos: number; total: number }) {
  const s = songById.get(id)!;
  return (
    <li className={`vote ${pos <= VOTES ? 'top' : ''}`}>
      <span className="pos">{pos}</span>
      <span className="vote-main">
        <a className="vote-title" href={listenUrl(s)} target="_blank" rel="noopener">
          {s.title}
        </a>
        <span className="vote-artist">
          {s.artist} {s.aus && <Aus />}
          {s.added && (
            <span className="tag-added" title="You added this one. Check it's on the official ballot before you vote.">
              added
            </span>
          )}
        </span>
      </span>
      <span className="vote-tools">
        <button type="button" onClick={() => move(id, -1)} disabled={pos === 1} aria-label={`Move ${s.title} up`}>
          ↑
        </button>
        <button type="button" onClick={() => move(id, 1)} disabled={pos === total} aria-label={`Move ${s.title} down`}>
          ↓
        </button>
        <button type="button" onClick={() => toggleShortlist(id)} aria-label={`Remove ${s.title} from shortlist`}>
          ✕
        </button>
      </span>
    </li>
  );
}

export default function Votes() {
  const store = useStore();
  const [note, setNote] = useState<string | null>(null);
  const ranked = store.ranked;
  const waiting = pending(store);
  const closing = daysLeft();

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote(done);
    } catch {
      setNote("Couldn't copy: your browser blocked it.");
    }
    setTimeout(() => setNote(null), 2500);
  };

  const asText = () =>
    [
      'My Hottest 100 votes:',
      ...ranked.slice(0, VOTES).map((id, i) => {
        const s = songById.get(id)!;
        return `${i + 1}. ${s.title} – ${s.artist}`;
      }),
    ].join('\n');

  if (!store.shortlist.length) {
    return (
      <div className="empty-state card">
        <p className="label">no votes yet</p>
        <p>
          Start in <a href="#listen">Listen</a>: shortlist the songs you love, then sort them in{' '}
          <a href="#rank">This or that</a>.
        </p>
        {closing && <p className="closing">{closing}</p>}
      </div>
    );
  }

  return (
    <div className="votes">
      <div className="votes-head">
        <div>
          <h2 className="votes-title">your top {VOTES}</h2>
          {closing && <p className="closing">{closing}</p>}
        </div>
        <div className="votes-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={() => copy(asText(), 'Copied your top 10.')}
            disabled={!ranked.length}
          >
            copy list
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => copy(shareUrl([...ranked, ...waiting]), 'Copied a link to your list.')}
          >
            copy share link
          </button>
          <a className="btn" href={OFFICIAL} target="_blank" rel="noopener">
            vote on the official site ↗
          </a>
        </div>
      </div>
      <p className="toast" role="status">
        {note}
      </p>

      {ranked.length > 0 && (
        <ol className="vote-list card">
          {ranked.slice(0, VOTES).map((id, i) => (
            <Row key={id} id={id} pos={i + 1} total={ranked.length} />
          ))}
        </ol>
      )}

      {ranked.length > VOTES && (
        <>
          <h3 className="sub">next in line</h3>
          <ol className="vote-list card spare" start={VOTES + 1}>
            {ranked.slice(VOTES).map((id, i) => (
              <Row key={id} id={id} pos={VOTES + i + 1} total={ranked.length} />
            ))}
          </ol>
        </>
      )}

      {waiting.length > 0 && (
        <div className="waiting card">
          <p>
            <strong>{waiting.length}</strong> shortlisted {waiting.length === 1 ? 'song is' : 'songs are'} still to
            place. <a href="#rank">Rank them in This or that →</a>
          </p>
          <ul>
            {waiting.map((id) => {
              const s = songById.get(id)!;
              return (
                <li key={id}>
                  <Heart filled /> {s.title} <span className="vote-artist">– {s.artist}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="fine">
        Everything is saved in this browser only. Use the share link to move your list to another device.{' '}
        <button
          type="button"
          className="linkish"
          onClick={() =>
            confirm('Clear your shortlist, listen-later and not-quite lists, and your rankings?') && resetAll()
          }
        >
          Clear everything
        </button>
      </p>
    </div>
  );
}
