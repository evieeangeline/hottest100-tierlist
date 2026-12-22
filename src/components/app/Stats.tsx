/**
 * Stats: a page of interactive numbers about your lists. What's on the shortlist,
 * how Aussie it is, which genres, when the songs came out, how long they run,
 * and how your shortlist and not-quite pile differ.
 */
import { useMemo, useState } from 'react';
import {
  ChartCard,
  Columns,
  DotStrip,
  Diverging,
  HBars,
  Meter,
  SegBar,
  TipBody,
  TooltipLayer,
  type BarRow,
} from './charts';
import { Aus } from './bits';
import { listenUrl, songById, songs, VOTES, type Song } from '../../lib/songs';
import {
  baseline,
  detailOf,
  genreCounts,
  genreOf,
  LIKE_A_VERSION,
  OTHER,
  minutes,
  monthCounts,
  MONTHS,
  pct,
  releasedOn,
  repeatArtists,
  runtime,
  shortTitle,
  summarise,
} from '../../lib/stats';
import { useStore } from '../../lib/store';
import '../../styles/stats.css';

/** Chart colours, validated for colour-blind separation on the paper surface (see the dataviz notes). */
const C = { shortlist: '#c2337a', later: '#2fc0b2', pass: '#6b4fd3', unsorted: '#dcdcea', ink: '#3b3dd6' };

type Scope = 'top' | 'shortlist' | 'later' | 'pass' | 'sorted';
const SCOPES: { id: Scope; label: string; empty: string }[] = [
  { id: 'top', label: `your top ${VOTES}`, empty: 'Rank some songs in This or that to see your top 10 here.' },
  { id: 'shortlist', label: 'shortlist', empty: 'Shortlist some songs in Listen (press 1) to see stats here.' },
  { id: 'later', label: 'listen later', empty: 'Nothing saved for later yet (press 2 in Listen).' },
  { id: 'pass', label: 'not quite', empty: 'Nothing in the not-quite pile yet (press 3 in Listen).' },
  { id: 'sorted', label: 'everything sorted', empty: "You haven't sorted any songs yet. Start in Listen." },
];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function SongList({ list, note }: { list: Song[]; note?: (s: Song) => string }) {
  return (
    <ul className="drill">
      {list.map((s) => (
        <li key={s.id}>
          <a href={listenUrl(s)} target="_blank" rel="noopener">
            {shortTitle(s)}
          </a>{' '}
          <span className="drill-artist">
            {s.artist} {s.aus && <Aus />}
          </span>
          {note && <span className="drill-note">{note(s)}</span>}
        </li>
      ))}
    </ul>
  );
}

/** One headline fact, wrapped-style. */
function Fact({ kicker, big, children }: { kicker: string; big: string; children?: React.ReactNode }) {
  return (
    <div className="fact card">
      <p className="fact-kicker">{kicker}</p>
      <p className="fact-big">{big}</p>
      {children && <p className="fact-sub">{children}</p>}
    </div>
  );
}

function Tile({ label, value, delta }: { label: string; value: string; delta?: string }) {
  return (
    <div className="tile">
      <span className="tile-label">{label}</span>
      <span className="tile-value">{value}</span>
      {delta && <span className="tile-delta">{delta}</span>}
    </div>
  );
}

export default function Stats() {
  const store = useStore();
  const lists: Record<Scope, number[]> = {
    top: store.ranked.slice(0, VOTES),
    shortlist: store.shortlist,
    later: store.later,
    pass: store.passed,
    sorted: [...store.shortlist, ...store.later, ...store.passed],
  };
  const firstFull = SCOPES.find((s) => lists[s.id].length)?.id ?? 'shortlist';
  const [scope, setScope] = useState<Scope>(store.shortlist.length ? 'shortlist' : firstFull);
  const [genre, setGenre] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  const list = useMemo(() => lists[scope].map((id) => songById.get(id)!), [scope, store]);
  const sum = useMemo(() => summarise(list), [list]);
  const genres = useMemo(() => genreCounts(list), [list]);
  const months = useMemo(() => monthCounts(list), [list]);
  const repeats = useMemo(() => repeatArtists(list), [list]);

  const pick = (s: Scope) => {
    setScope(s);
    setGenre(null);
    setMonth(null);
  };

  const sortedCount = lists.sorted.length;
  // Progress counts the songs this person added as well as the official list.
  const total = songs.length + store.added.length;

  /* ---- Across lists ---- */
  const segParts = [
    {
      key: 'shortlist',
      label: 'shortlisted',
      value: store.shortlist.length,
      color: C.shortlist,
      ink: 'light' as const,
    },
    { key: 'later', label: 'listen later', value: store.later.length, color: C.later, ink: 'dark' as const },
    { key: 'pass', label: 'not quite', value: store.passed.length, color: C.pass, ink: 'light' as const },
    {
      key: 'unsorted',
      label: 'not sorted yet',
      value: total - sortedCount,
      color: C.unsorted,
      ink: 'dark' as const,
    },
  ].map((p) => ({
    ...p,
    tip: (
      <TipBody value={plural(p.value, 'song')} label={p.label} lines={[`${pct(p.value / total)} of all ${total}`]} />
    ),
  }));

  const yes = store.shortlist.map((id) => songById.get(id)!);
  const no = store.passed.map((id) => songById.get(id)!);
  const canCompare = yes.length >= 3 && no.length >= 3;
  const divRows = useMemo(() => {
    if (!canCompare) return [];
    const y = new Map(genreCounts(yes).map((c) => [c.key, c]));
    const n = new Map(genreCounts(no).map((c) => [c.key, c]));
    return [...new Set([...y.keys(), ...n.keys()])]
      .map((k) => {
        const ys = y.get(k)?.share ?? 0;
        const ns = n.get(k)?.share ?? 0;
        const d = ys - ns;
        return {
          key: k,
          label: k,
          value: d,
          display: `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(Math.round(d * 100))} pts`,
          tip: (
            <TipBody
              value={`${pct(ys)} vs ${pct(ns)}`}
              label={`${k}: shortlist vs not quite`}
              lines={[`${y.get(k)?.n ?? 0} shortlisted · ${n.get(k)?.n ?? 0} not quite`]}
            />
          ),
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [canCompare, store.shortlist, store.passed]);

  /* ---- This list ---- */
  const genreRows: BarRow[] = genres.map((g) => {
    const base = baseline.genres.get(g.key) ?? 0;
    const subs = [...new Set(g.songs.map(genreOf))];
    return {
      key: g.key,
      label: g.key,
      value: g.share,
      base,
      display: `${g.n} · ${pct(g.share)}`,
      tip: (
        <TipBody
          value={`${plural(g.n, 'song')} · ${pct(g.share)}`}
          label={g.key}
          lines={[
            `all ${songs.length} songs: ${pct(base)}`,
            `Apple genres: ${subs.slice(0, 4).join(', ')}${subs.length > 4 ? '…' : ''}`,
          ]}
        />
      ),
    };
  });

  // The genre this list leans into most, compared with the whole list (needs at least 2 songs in it).
  const lean = genres
    .filter((g) => g.n >= 2 && g.key !== OTHER && g.key !== LIKE_A_VERSION && (baseline.genres.get(g.key) ?? 0) > 0)
    .map((g) => ({ ...g, ratio: g.share / baseline.genres.get(g.key)! }))
    .sort((a, b) => b.ratio - a.ratio)[0];

  const ausShare = sum.n ? sum.aus / sum.n : 0;
  const ausDelta = Math.round((ausShare - baseline.aus) * 100);
  const timedMin = 90_000;
  const timedMax = Math.max(390_000, ...sum.timed.map((s) => detailOf(s)!.ms!));
  const xOf = (ms: number) => Math.min(1, Math.max(0, (ms - timedMin) / (timedMax - timedMin)));
  const dots = sum.timed.map((s, i) => ({
    key: String(s.id),
    x: xOf(detailOf(s)!.ms!),
    lane: (s.id * 7 + i) % 5,
    href: listenUrl(s),
    label: `${shortTitle(s)} by ${s.artist}, ${minutes(detailOf(s)!.ms!)}`,
    tip: <TipBody value={minutes(detailOf(s)!.ms!)} label={shortTitle(s)} lines={[s.artist]} />,
  }));
  const ticks = [];
  for (let m = Math.ceil(timedMin / 60000); m * 60000 <= timedMax; m++)
    ticks.push({ x: xOf(m * 60000), label: `${m}:00` });

  const shortest = sum.timed[0];
  const longest = sum.timed[sum.timed.length - 1];
  const newest = sum.dated[sum.dated.length - 1];
  const oldest = sum.dated[0];
  const peakMonth = months.reduce((a, m) => (m.n > a.n ? m : a), months[0]);
  const monthLabel = (key: string) => MONTHS.find((m) => m.key === key)?.label ?? key;
  const scopeLabel = SCOPES.find((s) => s.id === scope)!.label;
  const selectedGenre = genre ? genres.find((g) => g.key === genre) : null;
  const selectedMonth = month ? months.find((m) => m.key === month) : null;

  return (
    <TooltipLayer>
      <div className="stats">
        <h2 className="votes-title">your stats</h2>

        {/* ---------- Across all your lists ---------- */}
        <ChartCard
          title="sorting so far"
          sub={`${sortedCount} of ${total} songs sorted`}
          table={{
            head: ['', 'songs', 'share'],
            rows: segParts.map((p) => [p.label, p.value, pct(p.value / total)]),
          }}
        >
          <SegBar parts={segParts} total={total} />
        </ChartCard>

        {canCompare ? (
          <ChartCard
            title="what gets a yes"
            sub="Each genre's share of your shortlist minus its share of your not-quite pile."
            table={{
              head: ['genre', 'shortlist', 'not quite', 'difference'],
              rows: divRows.map((r) => {
                const ys = genreCounts(yes).find((c) => c.key === r.key)?.share ?? 0;
                const ns = genreCounts(no).find((c) => c.key === r.key)?.share ?? 0;
                return [r.label, pct(ys), pct(ns), r.display];
              }),
            }}
          >
            <Diverging rows={divRows} left="more often not quite" right="more often shortlisted" />
          </ChartCard>
        ) : (
          <p className="stats-note card">
            Once you've got 3 or more songs on both your shortlist and your not-quite pile, this page shows which genres
            you say yes to.
          </p>
        )}

        {/* ---------- One list at a time ---------- */}
        <div className="scope" role="group" aria-label="Which list">
          <span className="scope-label">stats for</span>
          {SCOPES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`show-btn ${scope === s.id ? 'active' : ''}`}
              aria-pressed={scope === s.id}
              onClick={() => pick(s.id)}
            >
              {s.label} <span className="n">{lists[s.id].length}</span>
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <p className="stats-note card">{SCOPES.find((s) => s.id === scope)!.empty}</p>
        ) : (
          <>
            <div className="tiles card">
              <Tile label="songs" value={String(sum.n)} />
              <Tile label="artists" value={String(sum.artists)} />
              <Tile
                label="Aussie"
                value={pct(ausShare)}
                delta={`${ausDelta >= 0 ? '+' : '−'}${Math.abs(ausDelta)} pts vs all songs`}
              />
              <Tile label="of music" value={runtime(sum.totalMs)} />
              <Tile label="explicit" value={pct(sum.n ? sum.explicit / sum.n : 0)} />
              <Tile label="Like A Versions" value={String(sum.likeAVersions)} />
            </div>

            <div className="facts">
              {genres[0] && (
                <Fact kicker={`your ${scopeLabel} is mostly`} big={genres[0].key}>
                  {plural(genres[0].n, 'song')}, {pct(genres[0].share)} of the list.
                  {lean && lean.ratio >= 1.3 && lean.key !== genres[0].key && (
                    <>
                      {' '}
                      You lean hardest into <strong>{lean.key}</strong>: {lean.ratio.toFixed(1)}× its share of all
                      songs.
                    </>
                  )}
                </Fact>
              )}
              <Fact kicker="Aussie" big={`${sum.aus} of ${sum.n}`}>
                {ausDelta > 2
                  ? `More local than the whole list (${pct(baseline.aus)} Aussie).`
                  : ausDelta < -2
                    ? `Less local than the whole list (${pct(baseline.aus)} Aussie).`
                    : `About as local as the whole list (${pct(baseline.aus)} Aussie).`}
              </Fact>
              {newest && (
                <Fact kicker="freshest pick" big={shortTitle(newest)}>
                  {newest.artist}, out {releasedOn(newest)}.
                  {oldest && oldest !== newest && (
                    <>
                      {' '}
                      Oldest: <strong>{shortTitle(oldest)}</strong> ({releasedOn(oldest)}).
                    </>
                  )}
                </Fact>
              )}
              {longest && (
                <Fact kicker="longest song" big={minutes(detailOf(longest)!.ms!)}>
                  {shortTitle(longest)} by {longest.artist}.
                  {shortest && shortest !== longest && (
                    <>
                      {' '}
                      Shortest: <strong>{shortTitle(shortest)}</strong> at {minutes(detailOf(shortest)!.ms!)}.
                    </>
                  )}
                </Fact>
              )}
            </div>

            <div className="chart-grid">
              <ChartCard
                title="genres"
                sub="Tap a bar to see its songs."
                className="wide"
                table={{
                  head: ['genre', 'songs', 'share', `all ${songs.length} songs`],
                  rows: genreRows.map((r) => [
                    r.label,
                    genres.find((g) => g.key === r.key)!.n,
                    pct(r.value),
                    pct(r.base ?? 0),
                  ]),
                }}
              >
                <HBars
                  rows={genreRows}
                  selected={genre}
                  onSelect={(k) => setGenre((g) => (g === k ? null : k))}
                  baseLabel={`all ${songs.length} songs`}
                />
                {selectedGenre && (
                  <div className="drill-wrap">
                    <p className="drill-head">
                      {selectedGenre.key} <span>· {plural(selectedGenre.n, 'song')}</span>
                    </p>
                    <SongList list={selectedGenre.songs} note={(s) => genreOf(s)} />
                  </div>
                )}
              </ChartCard>

              <ChartCard
                title="Aussie or not"
                sub={`${sum.aus} Aussie · ${sum.n - sum.aus} international`}
                table={{
                  head: ['', 'songs', 'share'],
                  rows: [
                    ['Aussie', sum.aus, pct(ausShare)],
                    ['international', sum.n - sum.aus, pct(1 - ausShare)],
                    [`Aussie, all ${songs.length} songs`, songs.filter((s) => s.aus).length, pct(baseline.aus)],
                  ],
                }}
              >
                <Meter value={ausShare} base={baseline.aus} label="Aussie" baseLabel="all songs" />
              </ChartCard>

              <ChartCard
                title="repeat artists"
                sub={repeats.length ? 'Artists with more than one song here.' : undefined}
                table={{ head: ['artist', 'songs'], rows: repeats.map((r) => [r.key, r.n]) }}
              >
                {repeats.length ? (
                  <HBars
                    rows={repeats.slice(0, 8).map((r) => ({
                      key: r.key,
                      label: r.key,
                      value: r.n,
                      display: String(r.n),
                      tip: (
                        <TipBody value={plural(r.n, 'song')} label={r.key} lines={r.songs.map((s) => shortTitle(s))} />
                      ),
                    }))}
                  />
                ) : (
                  <p className="chart-empty">Every song here is by a different artist.</p>
                )}
              </ChartCard>
              <ChartCard
                title="when they came out"
                sub={
                  peakMonth.n
                    ? `Busiest month: ${monthLabel(peakMonth.key)} (${plural(peakMonth.n, 'song')}). Tap a month to see them.`
                    : 'No release dates for these songs.'
                }
                className="wide"
                table={{
                  head: ['month', 'songs'],
                  rows: months.map((m) => [
                    m.key === 'earlier' ? 'before Dec 2025' : monthLabel(m.key) + ' ' + m.key.slice(0, 4),
                    m.n,
                  ]),
                }}
              >
                <Columns
                  cols={months.map((m) => ({
                    key: m.key,
                    label: monthLabel(m.key),
                    value: m.n,
                    tip: (
                      <TipBody
                        value={plural(m.n, 'song')}
                        label={m.key === 'earlier' ? 'before Dec 2025' : `${monthLabel(m.key)} ${m.key.slice(0, 4)}`}
                        lines={m.songs.slice(0, 3).map((s) => shortTitle(s))}
                      />
                    ),
                  }))}
                  selected={month}
                  onSelect={(k) => setMonth((m) => (m === k ? null : k))}
                />
                {selectedMonth && selectedMonth.n > 0 && (
                  <div className="drill-wrap">
                    <p className="drill-head">
                      {selectedMonth.key === 'earlier' ? 'before Dec 2025' : monthLabel(selectedMonth.key)}{' '}
                      <span>· {plural(selectedMonth.n, 'song')}</span>
                    </p>
                    <SongList list={selectedMonth.songs} note={(s) => releasedOn(s)} />
                  </div>
                )}
              </ChartCard>

              <ChartCard
                title="song lengths"
                sub={
                  sum.timed.length
                    ? `Average ${minutes(sum.totalMs / sum.timed.length)}. Each dot is a song; hover for which.`
                    : 'No lengths for these songs.'
                }
                className="wide"
                table={{
                  head: ['song', 'artist', 'length'],
                  rows: sum.timed.map((s) => [shortTitle(s), s.artist, minutes(detailOf(s)!.ms!)]),
                }}
              >
                <DotStrip dots={dots} ticks={ticks} />
              </ChartCard>
            </div>
          </>
        )}
        <p className="fine">
          Genres, release dates and lengths come from Apple Music. Genres are grouped into families; tap a genre bar for
          Apple's own labels. Songs you added come from Spotify, which has no genres, so they count as Other.
        </p>
      </div>
    </TooltipLayer>
  );
}
