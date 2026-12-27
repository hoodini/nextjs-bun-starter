'use client';

/**
 * The app's charts: plain SVG and CSS, no library. Shapes are drawn in a
 * stretched 100x100 box with strokes that do not scale, and every label is
 * HTML, so a chart fills any width without measuring itself or shifting.
 *
 * null is a gap in a line and an empty slot in a bar chart, never a zero.
 */
import { useId, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { effortProfile, niceTicks } from '@/lib/coach/visual-model';
import type { Workout } from '@/lib/db/types';

type Values = (number | null)[];
const known = (v: Values) => v.filter((x): x is number => x !== null);

/** A path that breaks at nulls. A lone point becomes a round dot. */
function linePath(v: Values, x: (i: number) => number, y: (n: number) => number): string {
  return v.map((n, i) => {
    if (n === null) return '';
    const prev = i > 0 && v[i - 1] !== null, next = i < v.length - 1 && v[i + 1] !== null;
    return `${prev ? 'L' : 'M'}${x(i).toFixed(2)} ${y(n).toFixed(2)}${!prev && !next ? 'h0.01' : ''}`;
  }).join('');
}
const dotPath = (v: Values, x: (i: number) => number, y: (n: number) => number) =>
  v.map((n, i) => (n === null ? '' : `M${x(i).toFixed(2)} ${y(n).toFixed(2)}h0.01`)).join('');

export interface ChartSeries { name: string; color: string; values: Values; mark?: 'line' | 'dots' }

export interface ChartProps {
  title: string;
  /** The number the chart is about, beside the title. */
  headline?: ReactNode;
  sub?: ReactNode;
  /** One full label per position, for the tooltip and the table. */
  labels: string[];
  /** The short form under the axis; defaults to `labels`. */
  ticks?: string[];
  bars?: ChartSeries[];
  lines?: ChartSeries[];
  /** A shaded normal range. */
  band?: { lo: number; hi: number; label: string } | null;
  unit?: string;
  digits?: number;
  /** The last bar is still filling (this week): drawn lighter. */
  lastPartial?: boolean;
  note?: ReactNode;
  empty: string;
}

export function Chart({ title, headline, sub, labels, ticks = labels, bars = [], lines = [], band, unit = '', digits = 0, lastPartial, note, empty }: ChartProps) {
  const [at, setAt] = useState<number | null>(null);
  const id = useId();
  const n = labels.length;
  const series = [...bars, ...lines];
  const totals = labels.map((_, i) => { const p = known(bars.map((b) => b.values[i])); return p.length ? p.reduce((a, b) => a + b, 0) : null; });
  const all = [...known(totals), ...lines.flatMap((l) => known(l.values))];
  const fmt = (v: number | null | undefined) => (v == null ? 'not measured' : `${v.toFixed(digits)}${unit && ` ${unit}`}`);

  const head = (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 id={id} className="text-[16px] font-semibold">{title}</h3>
        {sub && <p className="text-[14px] mt-0.5" style={{ color: 'var(--rc-ink-3)' }}>{sub}</p>}
      </div>
      {headline && <div className="rc-display text-[28px] text-right shrink-0">{headline}</div>}
    </div>
  );
  if (!all.length) return <div className="rc-card p-5">{head}<p className="mt-4 text-[15px]" style={{ color: 'var(--rc-ink-3)' }}>{empty}</p></div>;

  let lo = bars.length ? 0 : Math.min(...all, ...(band ? [band.lo] : []));
  let hi = Math.max(...all, ...(band ? [band.hi] : []));
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.08;
  if (!bars.length) lo -= pad;
  hi += pad;
  const x = (i: number) => ((i + 0.5) / n) * 100;
  const y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const yTicks = niceTicks(lo, hi, 4);
  const every = Math.max(1, Math.ceil(n / 5));

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - b.left) / b.width) * n))));
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') setAt(null);
    if (!step) return;
    e.preventDefault();
    setAt((i) => Math.min(n - 1, Math.max(0, (i ?? (step > 0 ? -1 : n)) + step)));
  };

  return (
    <div className="rc-card p-5">
      {head}
      {(series.length > 1 || band) && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[13px]" style={{ color: 'var(--rc-ink-2)' }}>
          {series.map((s) => (
            <li key={s.name} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={bars.includes(s) ? 'w-2.5 h-2.5 rounded-[3px]' : s.mark === 'dots' ? 'w-2 h-2 rounded-full' : 'w-4 h-[2px]'} style={{ background: s.color }} />{s.name}
            </li>
          ))}
          {band && <li className="inline-flex items-center gap-1.5"><span aria-hidden className="w-4 h-2.5 rounded-[2px]" style={{ background: 'var(--rc-paper-2)' }} />{band.label}</li>}
        </ul>
      )}
      <div className="flex mt-4">
        <div
          role="img" aria-labelledby={id} tabIndex={0} onKeyDown={key} onBlur={() => setAt(null)}
          onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null); }}
          className="relative flex-1 h-[168px] rounded-[4px]" style={{ touchAction: 'pan-y' }}
        >
          {band && <div className="absolute inset-x-0" style={{ top: `${y(band.hi)}%`, bottom: `${100 - y(band.lo)}%`, background: 'var(--rc-paper-2)', opacity: 0.75 }} />}
          {yTicks.map((t) => <div key={t} className="absolute inset-x-0 h-px" style={{ top: `${y(t)}%`, background: 'var(--rc-line)' }} />)}
          {at !== null && <div className="absolute top-0 bottom-0 w-px" style={{ left: `${x(at)}%`, background: 'var(--rc-ink-5)' }} />}
          {bars.length > 0 && labels.map((l, i) => totals[i] !== null && (
            <div key={l + i} className="absolute bottom-0 flex flex-col-reverse gap-[2px] overflow-hidden rounded-t-[4px]"
              style={{ left: `${x(i)}%`, width: `min(24px, ${(70 / n).toFixed(2)}%)`, height: `${100 - y(totals[i]!)}%`, transform: 'translateX(-50%)', opacity: lastPartial && i === n - 1 ? 0.45 : 1 }}>
              {bars.map((b) => !!b.values[i] && <div key={b.name} style={{ flexGrow: b.values[i]!, flexBasis: 0, background: b.color }} />)}
            </div>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible pointer-events-none" aria-hidden>
            {lines.map((l) => (
              <path key={l.name} d={(l.mark === 'dots' ? dotPath : linePath)(l.values, x, y)} fill="none" stroke={l.color} strokeWidth={l.mark === 'dots' ? (n > 60 ? 4 : 6) : 2}
                strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            ))}
            {at !== null && lines.map((l) => l.values[at] !== null && (
              <g key={l.name}>
                <path d={`M${x(at)} ${y(l.values[at]!)}h0.01`} stroke="var(--rc-surface)" strokeWidth={13} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <path d={`M${x(at)} ${y(l.values[at]!)}h0.01`} stroke={l.color} strokeWidth={9} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
          {at !== null && (
            <div role="status" className="absolute z-10 -top-2 px-3 py-2 rounded-[10px] text-[13px] whitespace-nowrap pointer-events-none"
              style={{ left: `${x(at)}%`, transform: `translate(-${x(at)}%, -100%)`, background: 'var(--rc-ink)', color: '#fff', boxShadow: 'var(--rc-shadow-2)' }}>
              <div className="font-semibold">{labels[at]}{lastPartial && at === n - 1 ? ' (so far)' : ''}</div>
              {series.map((s) => (
                <div key={s.name} className="flex items-center gap-1.5 rc-mono">
                  <span aria-hidden className="w-2 h-2 rounded-full" style={{ background: s.color, boxShadow: '0 0 0 1px rgba(255,255,255,0.7)' }} />
                  {series.length > 1 && <span style={{ opacity: 0.8 }}>{s.name}</span>}{fmt(s.values[at])}
                </div>
              ))}
            </div>
          )}
        </div>
        <div aria-hidden className="relative w-9 text-[12px] rc-mono text-right" style={{ color: 'var(--rc-ink-3)' }}>
          {yTicks.map((t) => <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(t)}%` }}>{t}</span>)}
        </div>
      </div>
      <div aria-hidden className="relative h-5 mr-9 mt-1.5 text-[12px]" style={{ color: 'var(--rc-ink-3)' }}>
        {/* Counted back from the newest, so the latest position is always labelled. */}
        {ticks.map((t, i) => (n - 1 - i) % every === 0 && (
          <span key={i} className="absolute whitespace-nowrap" style={{ left: `${x(i)}%`, transform: `translateX(-${x(i)}%)` }}>{t}</span>
        ))}
      </div>
      {note && <p className="mt-2 text-[13px]" style={{ color: 'var(--rc-ink-3)' }}>{note}</p>}
      <details className="mt-1 text-[14px]">
        <summary className="inline-flex items-center min-h-10 cursor-pointer font-medium" style={{ color: 'var(--rc-blue)' }}>Show as table</summary>
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full rc-mono text-left">
            <thead><tr>{['', ...series.map((s) => s.name)].map((h) => <th key={h} className="py-1.5 pr-3 font-medium" style={{ color: 'var(--rc-ink-3)' }}>{h}</th>)}</tr></thead>
            <tbody>
              {labels.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => (
                <tr key={i} style={{ borderTop: '1px solid var(--rc-line)' }}>
                  <th scope="row" className="py-1.5 pr-3 font-normal">{l}</th>
                  {series.map((s) => <td key={s.name} className="py-1.5 pr-3">{fmt(s.values[i])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** A small trend beside a number. Decorative: the number and its text carry the meaning. */
export function Sparkline({ values, refValue, color = 'var(--rc-blue)' }: { values: Values; refValue?: number | null; color?: string }) {
  const v = known(values);
  if (v.length < 2) return <div className="h-9" />;
  const range = refValue == null ? v : [...v, refValue];
  const lo = Math.min(...range), hi = Math.max(...range), span = hi - lo || 1;
  const x = (i: number) => (i / (values.length - 1)) * 100, y = (n: number) => 94 - ((n - lo) / span) * 88;
  let last = values.length - 1;
  while (values[last] === null) last--;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-9 overflow-visible" aria-hidden>
      {refValue != null && <path d={`M0 ${y(refValue)}H100`} stroke="var(--rc-ink-5)" strokeWidth={1.5} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
      <path d={linePath(values, x, y)} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <path d={`M${x(last)} ${y(values[last]!)}h0.01`} stroke={color} strokeWidth={8} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Weekly bars beside a number; the last one is this week. */
export function MiniBars({ values, color = 'var(--rc-blue)' }: { values: Values; color?: string }) {
  const max = Math.max(1, ...known(values));
  return (
    <div className="flex items-end gap-[3px] h-9" aria-hidden>
      {values.map((v, i) => (
        <span key={i} className="flex-1 max-w-6 rounded-t-[3px]"
          style={{ height: v === null ? 2 : `${Math.max(6, (v / max) * 100)}%`, background: v === null ? 'var(--rc-line-2)' : color, opacity: i === values.length - 1 || v === null ? 1 : 0.35 }} />
      ))}
    </div>
  );
}

/** Heart-rate zones are an order, so one hue from light to dark. */
export const ZONE_COLORS = ['#BCD3F3', '#8DB3E8', '#5C90DA', '#2563C9', '#1A4794', '#0F2C60'];

export function ZoneBar({ zones }: { zones: number[] }) {
  const total = zones.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const parts = zones.map((z, i) => ({ z: Math.round((z / total) * 100), i })).filter((p) => p.z > 0);
  return (
    <div>
      <div className="flex gap-[2px] h-3 rounded-[4px] overflow-hidden" aria-hidden>
        {parts.map((p) => <span key={p.i} style={{ flexGrow: p.z, flexBasis: 0, background: ZONE_COLORS[p.i] }} />)}
      </div>
      <ul className="flex flex-wrap gap-x-3 mt-1.5 text-[13px] rc-mono" style={{ color: 'var(--rc-ink-2)' }} aria-label="Time in heart-rate zones">
        {parts.map((p) => (
          <li key={p.i} className="inline-flex items-center gap-1"><span aria-hidden className="w-2 h-2 rounded-[2px]" style={{ background: ZONE_COLORS[p.i] }} />Z{p.i + 1} {p.z}%</li>
        ))}
      </ul>
    </div>
  );
}

const mins = (sec: number) => (sec < 60 ? `${sec}s` : sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec / 60} min`);

/** The session as blocks: width is time, height is effort. Nothing when the plan gives no structure. */
export function SessionShape({ workout, dark, height = 64 }: { workout: Workout; dark?: boolean; height?: number }) {
  const segs = effortProfile(workout);
  if (!segs.length) return null;
  if (new Set(segs.map((s) => s.level)).size === 1) height = Math.min(height, 24); // one steady effort has no shape to show
  const total = segs.reduce((a, s) => a + s.sec, 0);
  const text = segs.length > 8 ? `${segs.length} parts` : segs.map((s) => `${s.label} ${mins(s.sec)}`).join(', ');
  return (
    <div role="img" aria-label={`Session shape: ${text}`} className="flex items-end gap-px" style={{ height }}>
      {segs.map((s, i) => (
        <span key={i} title={`${s.label}, ${mins(s.sec)}`} className="rounded-t-[3px]"
          style={{
            flexGrow: s.sec / total, flexBasis: 0, minWidth: 1, height: height <= 24 ? '100%' : `${16 + (s.level / 6) * 84}%`,
            background: dark ? `rgba(255,255,255,${(0.18 + (s.level / 6) * 0.8).toFixed(2)})` : ZONE_COLORS[Math.min(5, Math.max(0, Math.round(s.level) - 1))],
          }} />
      ))}
    </div>
  );
}
