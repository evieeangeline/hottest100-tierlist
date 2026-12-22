/** Shown when someone opens a share link: a friend's list, with the option to add it to your own shortlist. */
import { useEffect, useState } from 'react';
import { clearShared, readShared, type Shared } from '../../lib/share';
import { addedId, songById } from '../../lib/songs';
import { addSongs, addToShortlist } from '../../lib/store';

export default function SharedBanner() {
  const [shared, setShared] = useState<Shared | null>(null);

  useEffect(() => {
    let live = true;
    readShared().then((s) => live && setShared(s));
    return () => {
      live = false;
    };
  }, []);

  if (!shared) return null;
  const fresh = new Map(shared.added.map((a) => [addedId(a.spotify), a]));

  const close = () => {
    clearShared();
    setShared(null);
  };

  return (
    <aside className="shared card" aria-label="Shared list">
      <p className="label">someone shared their list with you</p>
      <ol>
        {shared.ids.map((id) => {
          const known = songById.get(id);
          const title = known?.title ?? fresh.get(id)!.title;
          const artist = known?.artist ?? fresh.get(id)!.artists.join(', ');
          const added = known ? known.added : true;
          return (
            <li key={id}>
              {title} <span className="vote-artist">– {artist}</span>
              {added && <span className="tag-added">added</span>}
            </li>
          );
        })}
      </ol>
      <div className="shared-actions">
        <button
          type="button"
          className="btn"
          onClick={() => {
            addSongs(shared.added);
            addToShortlist(shared.ids);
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
