/** Small shared pieces for the app. */
import type { Song } from '../../lib/songs';
import { toggleShortlist } from '../../lib/store';

export function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="1.2em" height="1.2em" aria-hidden="true" className="heart-icon">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeartButton({ song, on }: { song: Song; on: boolean }) {
  return (
    <button
      type="button"
      className={`heart ${on ? 'on' : ''}`}
      aria-pressed={on}
      aria-label={on ? `Remove ${song.title} from shortlist` : `Add ${song.title} to shortlist`}
      title={on ? 'On your shortlist' : 'Add to shortlist'}
      onClick={() => toggleShortlist(song.id)}
    >
      <Heart filled={on} />
    </button>
  );
}

export function Aus() {
  return (
    <span className="aus" title="Australian artist">
      AUS
    </span>
  );
}

/** True when a key press came from a text field, so shortcuts should be ignored. */
export const typing = (e: KeyboardEvent) =>
  e.target instanceof HTMLElement && !!e.target.closest('input, textarea, select, [contenteditable]');
