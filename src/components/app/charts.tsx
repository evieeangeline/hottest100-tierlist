/**
 * Small chart kit for the stats page, plain HTML so it stays crisp and responsive.
 * Follows the dataviz rules: thin marks with 4px rounded data-ends, hairline axes,
 * a tooltip on hover AND keyboard focus that never gates a value (every chart has a
 * table view), text in text colours, never the series colour.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/* ---------- Tooltip ---------- */

type Tip = { x: number; y: number; content: ReactNode } | null;
const TipContext = createContext<(tip: Tip) => void>(() => {});

export function TooltipLayer({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<Tip>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });

  // Keep the tooltip inside the window.
  useLayoutEffect(() => {
    if (!tip || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const left = Math.min(Math.max(8, tip.x - r.width / 2), window.innerWidth - r.width - 8);
    const top = tip.y - r.height - 14 < 8 ? tip.y + 18 : tip.y - r.height - 14;
    setPos({ left, top });
  }, [tip]);

  useEffect(() => {
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, { passive: true });
    return () => window.removeEventListener('scroll', hide);
  }, []);

  return (
    <TipContext.Provider value={setTip}>
      {children}
      {tip && (
        <div className="tooltip" ref={ref} style={pos} role="tooltip">
          {tip.content}
        </div>
      )}
    </TipContext.Provider>
  );
}

/** Props that give a mark its tooltip on hover and on keyboard focus. */
export function useTip() {
  const setTip = useContext(TipContext);
  return (content: ReactNode) => ({
    onPointerMove: (e: React.PointerEvent) => setTip({ x: e.clientX, y: e.clientY, content }),
    onPointerLeave: () => setTip(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ x: r.left + r.width / 2, y: r.top, content });
    },
    onBlur: () => setTip(null),
  });
}

/** Value first, label second (the tooltip's hierarchy is the legend's, inverted). */
export function TipBody({ value, label, lines = [] }: { value: ReactNode; label: ReactNode; lines?: ReactNode[] }) {
  return (
    <>
      <strong className="tip-value">{value}</strong>
      <span className="tip-label">{label}</span>
      {lines.map((l, i) => (
        <span key={i} className="tip-line">
          {l}
        </span>
      ))}
    </>
  );
}

/* ---------- Card with a table view ---------- */

export type TableData = { head: string[]; rows: (string | number)[][] };

export function ChartCard({
  title,
  sub,
  table,
  children,
  className = '',
}: {
  title: string;
  sub?: ReactNode;
  table: TableData;
  children: ReactNode;
  className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <figure className={`chart-card card ${className}`}>
      <figcaption className="chart-head">
        <div>
          <h3 className="chart-title">{title}</h3>
          {sub && <p className="chart-sub">{sub}</p>}
        </div>
        <button type="button" className="table-toggle" aria-pressed={asTable} onClick={() => setAsTable((t) => !t)}>
          {asTable ? 'chart' : 'table'}
        </button>
      </figcaption>
      {asTable ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) =>
                    j === 0 ? (
                      <th key={j} scope="row">
                        {c}
                      </th>
                    ) : (
                      <td key={j}>{c}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </figure>
  );
}

/* ---------- Horizontal bars (ranked, one hue), with an optional baseline tick ---------- */

export type BarRow = {
  key: string;
  label: string;
  value: number; // drives the bar length
  display: string; // printed at the tip
  base?: number; // the comparison tick, same units as value
  tip: ReactNode;
};

export function HBars({
  rows,
  selected,
  onSelect,
  baseLabel,
}: {
  rows: BarRow[];
  selected?: string | null;
  onSelect?: (key: string) => void;
  baseLabel?: string;
}) {
  const tip = useTip();
  const max = Math.max(...rows.map((r) => Math.max(r.value, r.base ?? 0)), 0.0001);
  return (
    <>
      {baseLabel && (
        <p className="legend">
          <span className="key-bar" aria-hidden="true" /> this list <span className="key-tick" aria-hidden="true" />{' '}
          {baseLabel}
        </p>
      )}
      <ul className="hbars">
        {rows.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              className={`hbar ${selected === r.key ? 'selected' : ''} ${selected && selected !== r.key ? 'dim' : ''}`}
              aria-pressed={onSelect ? selected === r.key : undefined}
              aria-label={`${r.label}: ${r.display}`}
              onClick={() => onSelect?.(r.key)}
              {...tip(r.tip)}
            >
              <span className="hbar-label">{r.label}</span>
              <span className="hbar-track">
                <span className="hbar-fill" style={{ width: `${(r.value / max) * 100}%` }} />
                {r.base !== undefined && (
                  <span className="hbar-base" style={{ left: `${(r.base / max) * 100}%` }} aria-hidden="true" />
                )}
                <span className="hbar-value" style={{ left: `${(r.value / max) * 100}%` }}>
                  {r.display}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ---------- Columns over time (one hue) ---------- */

export type Column = { key: string; label: string; value: number; tip: ReactNode };

export function Columns({
  cols,
  selected,
  onSelect,
}: {
  cols: Column[];
  selected?: string | null;
  onSelect?: (key: string) => void;
}) {
  const tip = useTip();
  const max = Math.max(...cols.map((c) => c.value), 1);
  const peak = cols.reduce((a, c) => (c.value > a.value ? c : a), cols[0]);
  return (
    <div className="columns">
      {cols.map((c) => (
        <button
          key={c.key}
          type="button"
          className={`col ${selected === c.key ? 'selected' : ''} ${selected && selected !== c.key ? 'dim' : ''}`}
          aria-pressed={onSelect ? selected === c.key : undefined}
          aria-label={`${c.label}: ${c.value}`}
          onClick={() => onSelect?.(c.key)}
          {...tip(c.tip)}
        >
          <span className="col-plot">
            {(c === peak || selected === c.key) && c.value > 0 && <span className="col-value">{c.value}</span>}
            <span className="col-fill" style={{ height: `${(c.value / max) * 100}%` }} />
          </span>
          <span className="col-label">{c.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Meter: one ratio, with a comparison tick ---------- */

export function Meter({
  value,
  base,
  label,
  baseLabel,
}: {
  value: number;
  base: number;
  label: string;
  baseLabel: string;
}) {
  const tip = useTip();
  return (
    <div
      className="meter"
      {...tip(
        <TipBody
          value={`${Math.round(value * 100)}%`}
          label={label}
          lines={[`${baseLabel}: ${Math.round(base * 100)}%`]}
        />,
      )}
      tabIndex={0}
      role="img"
      aria-label={`${label}: ${Math.round(value * 100)}%, ${baseLabel}: ${Math.round(base * 100)}%`}
    >
      <span className="meter-fill" style={{ width: `${value * 100}%` }} />
      <span className="meter-base" style={{ left: `${base * 100}%` }} aria-hidden="true">
        <span className="meter-base-label">{baseLabel}</span>
      </span>
    </div>
  );
}

/* ---------- Tall segmented bar: one whole, split into parts ---------- */

export type Segment = {
  key: string;
  label: string;
  value: number;
  color: string;
  ink: 'light' | 'dark';
  tip: ReactNode;
};

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function SegBar({ parts, total }: { parts: Segment[]; total: number }) {
  const tip = useTip();
  const [ref, width] = useWidth<HTMLDivElement>();
  const shown = parts.filter((p) => p.value > 0);
  return (
    <>
      <div className="segbar" ref={ref} role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
        {shown.map((p) => {
          const text = `${Math.round((p.value / total) * 100)}%`;
          const fits = (p.value / total) * width >= text.length * 8 + 16;
          return (
            <span
              key={p.key}
              className={`seg ink-${p.ink}`}
              style={{ flexGrow: p.value, background: p.color }}
              tabIndex={0}
              {...tip(p.tip)}
            >
              {fits ? text : ''}
            </span>
          );
        })}
      </div>
      <ul className="seg-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <span className="swatch" style={{ background: p.color }} aria-hidden="true" />
            {p.label} <span className="seg-n">{p.value}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ---------- Dot strip: one dot per song along a scale ---------- */

export type Dot = { key: string; x: number; lane: number; tip: ReactNode; href?: string; label: string };

export function DotStrip({
  dots,
  ticks,
  lanes = 5,
}: {
  dots: Dot[];
  ticks: { x: number; label: string }[];
  lanes?: number;
}) {
  const tip = useTip();
  return (
    <div className="dotstrip" style={{ height: `${lanes * 14 + 34}px` }}>
      <div className="dot-axis" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t.label} className="dot-tick" style={{ left: `${t.x * 100}%` }}>
            <span>{t.label}</span>
          </span>
        ))}
      </div>
      {dots.map((d) => (
        <a
          key={d.key}
          className="dot-hit"
          href={d.href}
          target="_blank"
          rel="noopener"
          aria-label={d.label}
          style={{ left: `${d.x * 100}%`, top: `${d.lane * 14 + 4}px` }}
          {...tip(d.tip)}
        >
          <span className="dot" />
        </a>
      ))}
    </div>
  );
}

/* ---------- Diverging bars around zero ---------- */

export type DivRow = { key: string; label: string; value: number; display: string; tip: ReactNode };

export function Diverging({ rows, left, right }: { rows: DivRow[]; left: string; right: string }) {
  const tip = useTip();
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 0.0001);
  return (
    <>
      <p className="legend div-legend">
        <span>
          <span className="swatch div-neg" aria-hidden="true" /> {left}
        </span>
        <span>
          {right} <span className="swatch div-pos" aria-hidden="true" />
        </span>
      </p>
      <ul className="divbars">
        {rows.map((r) => {
          const w = (Math.abs(r.value) / max) * 50;
          return (
            <li key={r.key} className="divrow" tabIndex={0} aria-label={`${r.label}: ${r.display}`} {...tip(r.tip)}>
              <span className="div-label">{r.label}</span>
              <span className="div-track">
                <span className="div-mid" aria-hidden="true" />
                {r.value !== 0 && (
                  <span
                    className={`div-fill ${r.value > 0 ? 'div-pos' : 'div-neg'}`}
                    style={r.value > 0 ? { left: '50%', width: `${w}%` } : { right: '50%', width: `${w}%` }}
                  />
                )}
                <span
                  className={`div-value ${r.value >= 0 ? 'div-pos' : 'div-neg'}`}
                  style={r.value >= 0 ? { left: `calc(50% + ${w}%)` } : { right: `calc(50% + ${w}%)` }}
                >
                  {r.display}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
