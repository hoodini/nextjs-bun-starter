'use client';

/**
 * The weekly scorecard.
 *
 * ## The row without a colour is the point of this component
 *
 * Two rows carry green/amber/red. The aerobic-control row carries none, because
 * colouring it would reimport Friel's decoupling bands through the presentation
 * layer after they were deliberately kept out of the data layer.
 *
 * A gap in the middle of a traffic-light column looks like a bug to anyone who
 * did not sit through that decision, and the obvious "fix" is the thing we are
 * preventing. So the row is given a deliberately DIFFERENT visual grammar
 * rather than an absent one: a percentile bar showing where the week sits in
 * the athlete's own distribution, with its own explanation underneath. It
 * should read as a measurement of a different type, not as a missing verdict.
 *
 * `lib/utils/scorecard.test.ts` asserts that row's colour is null, with the
 * rationale in the assertion, so the next person meets the reasoning before
 * they change it.
 */

import { useEffect, useState } from 'react';
import { Check, AlertTriangle, XCircle, BarChart3, Info, Minus } from 'lucide-react';
import { fmtDate } from '@/lib/coach/visual-model';

type ScoreColour = 'good' | 'warn' | 'bad';

interface ScorecardRow {
  key: string;
  axis: string;
  value: string;
  detail: string;
  colour: ScoreColour | null;
  colourless?: string;
  percentile?: number;
  percentileLow?: number;
  percentileHigh?: number;
  sampleCount?: number;
}

interface Scorecard {
  weekLabel: string;
  weekStart: string;
  weekEnd: string;
  runCount: number;
  runsWithZones: number;
  rows: ScorecardRow[];
}

const COLOURS: Record<ScoreColour, { dot: string; bg: string; fg: string; Icon: typeof Check }> = {
  good: { dot: 'var(--rc-good)', bg: 'var(--rc-good-soft)', fg: 'var(--rc-good)', Icon: Check },
  warn: { dot: 'var(--rc-amber)', bg: 'var(--rc-amber-soft)', fg: 'var(--rc-amber)', Icon: AlertTriangle },
  bad: { dot: 'var(--rc-bad)', bg: 'var(--rc-bad-soft)', fg: 'var(--rc-bad)', Icon: XCircle },
};

export function WeeklyScorecard() {
  const [card, setCard] = useState<Scorecard | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/coach/review/scorecard')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setCard(d?.scorecard ?? null))
      .catch(() => setCard(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !card) return null;

  return (
    <div className="rc-card p-0 overflow-hidden">
      <div className="px-6 py-5" style={{ borderBottom: '1px solid var(--rc-line)' }}>
        <h3 className="text-[18px] font-bold" style={{ letterSpacing: '-0.015em', color: 'var(--rc-ink)' }}>
          Scorecard
        </h3>
        {/* Sample size travels with the card: three rows over 2 runs is a
            different object from three rows over 5, and nothing else says so. */}
        <p className="rc-mono text-[13px] mt-1.5" style={{ color: 'var(--rc-ink-3)' }}>
          {card.weekLabel} · {card.runCount} run{card.runCount === 1 ? '' : 's'} ·{' '}
          {card.runsWithZones} with heart-rate zones · {fmtDate(card.weekStart)} to {fmtDate(card.weekEnd)}
        </p>
      </div>

      <div className="divide-y" style={{ borderColor: 'var(--rc-line)' }}>
        {card.rows.map((row) => (
          <div key={row.key} className="px-6 py-4">
            <div className="flex items-start gap-3">
              {row.colour ? (
                <span
                  className="w-6 h-6 rounded-full grid place-items-center shrink-0 mt-0.5"
                  style={{ background: COLOURS[row.colour].bg, color: COLOURS[row.colour].fg }}
                >
                  {(() => {
                    const { Icon } = COLOURS[row.colour];
                    return <Icon className="w-3.5 h-3.5" />;
                  })()}
                </span>
              ) : typeof row.percentile === 'number' ? (
                // MEASURED, not graded. Deliberately not a grey traffic light —
                // that would read as a verdict withheld. Solid chip and a chart
                // glyph: this row has a real number, it just isn't a verdict.
                <span
                  className="w-6 h-6 rounded-full grid place-items-center shrink-0 mt-0.5"
                  style={{ background: 'var(--rc-surface-2)', color: 'var(--rc-ink-2)', border: '1px solid var(--rc-line-2)' }}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                </span>
              ) : (
                // ABSENT. Must not look like the row above it: "measured but
                // not graded" and "no evidence" are different states, and the
                // whole card's honesty depends on the reader seeing which.
                <span
                  className="w-6 h-6 rounded-full grid place-items-center shrink-0 mt-0.5"
                  style={{ background: 'transparent', color: 'var(--rc-ink-4)', border: '1px dashed var(--rc-line-2)' }}
                >
                  <Minus className="w-3.5 h-3.5" />
                </span>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-sm font-medium" style={{ color: 'var(--rc-ink)' }}>
                    {row.axis}
                  </span>
                  <span
                    className="rc-mono text-[13px]"
                    style={{ color: row.colour ? COLOURS[row.colour].fg : 'var(--rc-ink-2)' }}
                  >
                    {row.value}
                  </span>
                </div>
                <p className="text-[13px] mt-1" style={{ color: 'var(--rc-ink-3)' }}>
                  {row.detail}
                </p>

                {/* Percentile bar: where this week sits in HIS OWN distribution.
                    This is what replaces a colour — a position, not a grade.

                    The axis is deliberately NEUTRAL. An earlier version labelled
                    the ends "most controlled" and "least", which asserts the
                    direction of merit this row exists to withhold: we do not
                    know whether 8.2% is bad for him. His own median is 6.5%, and
                    Friel's bands are calibrated on other athletes. */}
                {typeof row.percentile === 'number' && (() => {
                  const clamp = (n: number) => Math.max(0, Math.min(100, n));
                  const lo = clamp(row.percentileLow ?? row.percentile);
                  const hi = clamp(row.percentileHigh ?? row.percentile);
                  const mid = clamp(row.percentile);
                  const single = (row.sampleCount ?? 1) < 2 || hi - lo < 1;
                  return (
                    <div className="mt-2.5">
                      <div className="h-1.5 rounded-full relative" style={{ background: 'var(--rc-surface-2)' }}>
                        {/* Median of his own history — the only reference point
                            on the axis, and a fact rather than a target. */}
                        <span
                          className="absolute top-0 bottom-0 w-px"
                          style={{ left: '50%', background: 'var(--rc-line-2)' }}
                        />
                        {/* The week's observed spread, not a modelled interval.
                            One run cannot show a spread, so it renders as a soft
                            mark rather than a confident dot. */}
                        {!single && (
                          <span
                            className="absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full"
                            style={{ left: `${lo}%`, width: `${Math.max(1, hi - lo)}%`, background: 'var(--rc-ink-5)' }}
                          />
                        )}
                        <span
                          className="absolute top-1/2 -translate-y-1/2 rounded-full"
                          style={{
                            left: `calc(${mid}% - ${single ? 6 : 5}px)`,
                            width: single ? 12 : 10,
                            height: single ? 12 : 10,
                            background: single ? 'transparent' : 'var(--rc-ink-2)',
                            border: single ? '2px dashed var(--rc-ink-4)' : '2px solid var(--rc-surface)',
                          }}
                        />
                      </div>
                      <div
                        className="flex justify-between rc-mono text-[13px] mt-1"
                        style={{ color: 'var(--rc-ink-4)' }}
                      >
                        <span>P0</span>
                        <span>P50 · YOUR MEDIAN</span>
                        <span>P100</span>
                      </div>
                      <p className="text-[13px] mt-1" style={{ color: 'var(--rc-ink-4)' }}>
                        {single
                          ? 'One run this week — a single value, not a range.'
                          : `Bar spans this week's ${row.sampleCount} runs, p${Math.round(lo)} to p${Math.round(hi)}.`}
                      </p>
                    </div>
                  );
                })()}

                {row.colourless && (
                  <p
                    className="text-[13px] mt-2 flex gap-1.5 px-3 py-2 rounded-lg"
                    style={{ background: 'var(--rc-surface-2)', color: 'var(--rc-ink-3)' }}
                  >
                    <Info className="w-3 h-3 shrink-0 mt-0.5" />
                    <span>{row.colourless}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
