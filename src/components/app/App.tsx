/** The tier list app: Listen → This or that → My votes. The tab lives in the URL hash. */
import { useEffect, useState } from 'react';
import Discover from './Discover';
import SharedBanner from './SharedBanner';
import Stats from './Stats';
import ThisOrThat from './ThisOrThat';
import Votes from './Votes';
import { picksLeft } from '../../lib/rank';
import { VOTES } from '../../lib/songs';
import { useStore } from '../../lib/store';
import '../../styles/app.css';

const TABS = [
  { id: 'listen', label: 'Listen' },
  { id: 'rank', label: 'This or that' },
  { id: 'votes', label: 'My votes' },
  { id: 'stats', label: 'Stats' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const fromHash = (): Tab => {
  const h = window.location.hash.slice(1);
  return TABS.some((t) => t.id === h) ? (h as Tab) : 'listen';
};

export default function App() {
  const store = useStore();
  const [tab, setTab] = useState<Tab>(fromHash);

  // Clicking inside a Spotify player moves keyboard focus into its frame, where the page can't
  // hear the shortcuts. Once the click has landed, hand focus back to the page.
  useEffect(() => {
    const onBlur = () =>
      setTimeout(() => {
        if (document.activeElement instanceof HTMLIFrameElement) {
          document.activeElement.blur();
          window.focus();
        }
      }, 0);
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  useEffect(() => {
    const onHash = () => setTab(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const badge: Record<Tab, string | null> = {
    listen: store.shortlist.length ? `${store.shortlist.length} ♥` : null,
    rank: picksLeft(store) ? `${picksLeft(store)} left` : null,
    votes: store.ranked.length ? `${Math.min(store.ranked.length, VOTES)}/${VOTES}` : null,
    stats: null,
  };

  return (
    <div className="app">
      <SharedBanner />
      <nav className="tabs" aria-label="Steps">
        {TABS.map((t, i) => (
          <a key={t.id} href={`#${t.id}`} className={`tab ${tab === t.id ? 'active' : ''}`} aria-current={tab === t.id}>
            <span className="step">{i + 1}</span> {t.label}
            {badge[t.id] && <span className="badge">{badge[t.id]}</span>}
          </a>
        ))}
      </nav>
      <div className="panel">
        {tab === 'listen' && <Discover />}
        {tab === 'rank' && <ThisOrThat />}
        {tab === 'votes' && <Votes />}
        {tab === 'stats' && <Stats />}
      </div>
    </div>
  );
}
