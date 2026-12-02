/** Shown when someone opens a share link: a friend's list, with the option to add it to your own shortlist. */
import { useState } from 'react';
import { clearShared, readShared } from '../../lib/share';
import { songById } from '../../lib/songs';
import { addToShortlist } from '../../lib/store';

export default function SharedBanner() {
  const [ids, setIds] = useState(readShared);
  if (!ids) return null;

  const close = () => {
    clearShared();
    setIds(null);
  };

  return (
    <aside className="shared card" aria-label="Shared list">
      <p className="label">someone shared their list with you</p>
      <ol>
        {ids.map((id) => {
          const s = songById.get(id)!;
          return (
            <li key={id}>
              {s.title} <span className="vote-artist">– {s.artist}</span>
            </li>
          );
        })}
      </ol>
      <div className="shared-actions">
        <button
          type="button"
          className="btn"
          onClick={() => {
            addToShortlist(ids);
            close();
          }}
        >
          add these to my shortlist
        </button>
        <button type="button" className="btn ghost" onClick={close}>
          no thanks
        </button>
      </div>
    </aside>
  );
}
