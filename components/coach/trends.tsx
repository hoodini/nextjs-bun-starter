'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import type { BodyDay, TrendsData } from '@/lib/coach/visual-data';
import { addDays, fmtDate, fmtDay, mean, rollingMean, weekBuckets } from '@/lib/coach/visual-model';
import { Chart, type ChartSeries } from '@/components/coach/charts';
import { PageHeader, Section, Segmented } from '@/components/coach/ui';

const RANGES = [{ value: '14', label: '2 weeks' }, { value: '42', label: '6 weeks' }, { value: '182', label: '6 months' }] as const;
type Range = (typeof RANGES)[number]['value'];
const BLUE = '#2563C9', ORANGE = '#E8590C', GREEN = '#12926B';
type Num = number | null;

const latest = (v: Num[]) => v.findLast((x) => x !== null) ?? null;
const pct = (v: Num[], p: number) => {
  const s = v.filter((x): x is number => x !== null).sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.round(p * (s.length - 1)))] : 0;
};
const hours = (h: Num) => (h === null ? null : `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`.replace(/(\d+)h 60m/, (_, a) => `${Number(a) + 1}h 00m`));

export function Trends({ data: promise }: { data: Promise<TrendsData | null> }) {
  const data = use(promise);
  const [range, setRange] = useState<Range>('42');
  if (!data) return <div className="rc-card p-6"><p>Your trends did not load. Reload the page to try again.</p></div>;
  return (
    <div className="space-y-7 max-w-6xl">
      <PageHeader title="Trends" sub="How you are sleeping, recovering and building." />
      <div className="sticky top-[calc(48px+env(safe-area-inset-top,0px))] md:top-0 z-30 py-2 -mx-4 px-4 md:mx-0 md:px-0" style={{ background: 'var(--rc-paper)' }}>
        <Segmented label="Time range" value={range} onChange={setRange} options={RANGES} />
      </div>
      <Body data={data} days={Number(range)} />
      <Training data={data} weeks={range === '14' ? 6 : range === '42' ? 12 : 26} />
    </div>
  );
}

function Body({ data: { body }, days }: { data: TrendsData; days: number }) {
  const view = body.slice(-days);
  // Six months of nights do not fit as bars: one average per week instead.
  const weekly = days > 42;
  const m = useMemo(() => {
    const col = (k: keyof Omit<BodyDay, 'day'>) => body.map((d) => d[k]);
    const cut = (v: Num[]) => v.slice(-days);
    return {
      hrv: cut(col('hrv')), hrvAvg: cut(rollingMean(col('hrv'), 7)), rhr: cut(col('rhr')), rhrAvg: cut(rollingMean(col('rhr'), 7)),
      battery: cut(col('battery')), batteryAvg: cut(rollingMean(col('battery'), 7)), stress: cut(col('stress')), stressAvg: cut(rollingMean(col('stress'), 7)),
      ctl: cut(col('ctl')), atl: cut(col('atl')),
      // His own range over everything loaded, so changing the view does not move it.
      band: col('hrv').filter((x) => x !== null).length >= 30 ? { lo: pct(col('hrv'), 0.1), hi: pct(col('hrv'), 0.9), label: 'Your usual range' } : null,
    };
  }, [body, days]);
  if (!body.some((d) => d.hrv ?? d.sleepH ?? d.battery ?? d.ctl)) {
    return (
      <Section title="Body">
        <div className="rc-card p-5"><p>No sleep or recovery readings yet.</p><Link href="/coach/intervals" className="inline-flex items-center min-h-11 font-medium" style={{ color: 'var(--rc-blue)' }}>Connect your watch</Link></div>
      </Section>
    );
  }
  const labels = view.map((d) => fmtDay(d.day)), ticks = view.map((d) => fmtDate(d.day));
  const chunks = weekly ? Array.from({ length: days / 7 }, (_, i) => view.slice(i * 7, i * 7 + 7)) : view.map((d) => [d]);
  const sl = chunks.map((c) => fmtDate(c[0].day));
  const sleepLabels = weekly ? chunks.map((c) => `${fmtDate(c[0].day)} to ${fmtDate(c.at(-1)!.day)}`) : labels;
  const night = (k: 'deepH' | 'remH' | 'lightH' | 'sleepH') => chunks.map((c) => mean(c.map((d) => d[k])));
  const stages = view.some((d) => d.deepH !== null);
  const sleepAvg = mean(view.map((d) => d.sleepH)), score = mean(view.map((d) => d.sleepScore));
  const sleepBars: ChartSeries[] = stages
    ? [{ name: 'Deep', color: '#1A4794', values: night('deepH') }, { name: 'REM', color: '#5C90DA', values: night('remH') }, { name: 'Light', color: '#BCD3F3', values: night('lightH') }]
    : [{ name: 'Sleep', color: BLUE, values: night('sleepH') }];
  const dots = (name: string, values: Num[], avg: Num[], color = BLUE): ChartSeries[] => [{ name, color: '#A9C4EA', values, mark: 'dots' }, { name: '7-day average', color, values: avg }];
  const form = view.findLast((d) => d.ctl !== null && d.atl !== null);
  const n = (v: Num) => (v === null ? null : Math.round(v));
  return (
    <Section title="Body">
      <div className="grid gap-3 lg:grid-cols-2">
        <Chart title="Sleep" headline={hours(sleepAvg)} sub={`Average a night${score !== null ? `, score ${Math.round(score)}` : ''}${weekly ? '. Each bar is a week' : ''}`} labels={sleepLabels} ticks={sl} bars={sleepBars} unit="h" digits={1} empty="No sleep readings in this period." />
        <Chart title="Heart-rate variability" headline={n(latest(m.hrvAvg))} sub="7-day average, ms. Higher than usual is a rested sign" labels={labels} ticks={ticks} lines={dots('Night', m.hrv, m.hrvAvg)} band={m.band} unit="ms" empty="No HRV readings in this period." />
        <Chart title="Resting heart rate" headline={n(latest(m.rhrAvg))} sub="7-day average, bpm" labels={labels} ticks={ticks} lines={dots('Night', m.rhr, m.rhrAvg)} unit="bpm" empty="No resting heart rate in this period." />
        <Chart title="Morning body battery" headline={n(latest(m.batteryAvg))} sub="7-day average, out of 100" labels={labels} ticks={ticks} lines={dots('Morning', m.battery, m.batteryAvg)} empty="No Garmin battery readings in this period." />
        <Chart title="Daily stress" headline={n(latest(m.stressAvg))} sub="7-day average, out of 100. Today counts once it is over" labels={labels} ticks={ticks} lines={dots('Day', m.stress, m.stressAvg)} empty="No Garmin stress readings in this period." />
        <Chart title="Fitness and fatigue" headline={form ? <>{Math.round(form.ctl!)} <span className="text-[16px]" style={{ color: 'var(--rc-ink-3)' }}>form {Math.round(form.ctl! - form.atl!)}</span></> : null}
          sub="Form is fitness minus fatigue" labels={labels} ticks={ticks} lines={[{ name: 'Fitness', color: BLUE, values: m.ctl }, { name: 'Fatigue', color: ORANGE, values: m.atl }]} digits={1} empty="No fitness readings in this period." />
      </div>
    </Section>
  );
}

function Training({ data: { runs, today }, weeks }: { data: TrendsData; weeks: number }) {
  const w = useMemo(() => weekBuckets(runs, today, weeks), [runs, today, weeks]);
  const ticks = w.map((x) => fmtDate(x.start)), labels = w.map((x) => `${fmtDate(x.start)} to ${fmtDate(addDays(x.start, 6))}`);
  const whole = w.slice(0, -1);
  const zoned = w.reduce((s, x) => s + x.easyMin + x.hardMin, 0), easy = w.reduce((s, x) => s + x.easyMin, 0);
  const avg = (v: Num[]) => { const m = mean(v); return m === null ? null : Math.round(m); };
  const km = avg(whole.map((x) => x.km)), climb = avg(whole.map((x) => x.gain));
  const share = { labels, ticks, lastPartial: true };
  const unit = (u: string) => <span className="text-[16px]" style={{ color: 'var(--rc-ink-3)' }}> {u}</span>;
  return (
    <Section title="Training" aside={`Last ${weeks} weeks`}>
      <div className="grid gap-3 lg:grid-cols-2">
        <Chart {...share} title="Distance" headline={km !== null && <>{km}{unit('km')}</>} sub="Average of complete weeks" bars={[{ name: 'Distance', color: BLUE, values: w.map((x) => x.km) }]} unit="km" digits={1} empty="No runs in this period." />
        <Chart {...share} title="Climbing" headline={climb !== null && <>{climb}{unit('m')}</>} sub="Average of complete weeks" bars={[{ name: 'Climb', color: ORANGE, values: w.map((x) => x.gain) }]} unit="m" empty="No climbing measured in this period."
          note={w.some((x) => x.gainPartial) ? 'Some runs had no climb reading, so those weeks are at least this much.' : undefined} />
        <Chart {...share} title="Longest run" headline={<>{Math.max(...w.map((x) => x.longest)).toFixed(1)}{unit('km')}</>} sub="Longest in this period" bars={[{ name: 'Longest run', color: BLUE, values: w.map((x) => x.longest) }]} unit="km" digits={1} empty="No runs in this period." />
        <Chart {...share} title="Easy and hard time" headline={zoned > 0 && <>{Math.round((easy / zoned) * 100)}%{unit('easy')}</>} sub="A common target is about 80% easy"
          bars={[{ name: 'Easy (Z1-Z2)', color: GREEN, values: w.map((x) => x.easyMin || null) }, { name: 'Hard (Z3 and up)', color: ORANGE, values: w.map((x) => x.hardMin || null) }]} unit="min" empty="No heart-rate zone data in this period." note="Only runs with heart-rate zones count here." />
      </div>
    </Section>
  );
}
