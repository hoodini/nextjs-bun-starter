'use client';

/** The training plan on a real calendar: planned sessions, runs done, races. Sunday first. */
import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Dumbbell, Flag } from 'lucide-react';
import type { CalendarData } from '@/lib/coach/visual-data';
import type { TrainingPlan } from '@/lib/db/types';
import { SessionShape } from '@/components/coach/charts';
import { DaySheet, KindTag, type DayView } from '@/components/coach/session-detail';
import { Segmented } from '@/components/coach/ui';
import {
  addDays, DAY_NAMES, effortProfile, fmtDate, fmtDay, fmtMonth, isSession, KIND, plannedKm, plannedMinutes, planDays, sessionKind, sundayOf, weekday, type SessionKind,
} from '@/lib/coach/visual-model';

type View = 'month' | 'week';
const muted = { color: 'var(--rc-ink-3)' };
const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

export function PlanCalendar({ plan, start, raceDate, raceName, onWeek }: {
  plan: TrainingPlan; start: string; raceDate: string | null; raceName: string | null;
  /** The plan week in view, so the panels below follow the calendar. */
  onWeek: (week: number) => void;
}) {
  const [data, setData] = useState<CalendarData | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>('month');
  const [anchor, setAnchor] = useState<string | null>(null);
  const [open, setOpen] = useState<DayView | null>(null);
  useEffect(() => {
    fetch('/api/coach/calendar').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(setData).catch(() => setFailed(true));
  }, [plan]);

  const planned = useMemo(() => planDays(start, plan.plan_json?.weeks), [plan, start]);
  const runsBy = useMemo(() => Map.groupBy ? Map.groupBy(data?.runs ?? [], (r) => r.day) : (data?.runs ?? []).reduce((m, r) => m.set(r.day, [...(m.get(r.day) ?? []), r]), new Map<string, CalendarData['runs']>()), [data]);

  if (failed) return <div className="rc-card p-5"><p>The calendar did not load. Reload the page to try again.</p></div>;
  if (!data) return <div data-loading className="rc-skeleton h-[420px]" />;

  const { today } = data;
  const first = sundayOf(start), last = addDays(first, plan.duration_weeks * 7 - 1);
  // Open on today, or on the plan's nearest edge when today is outside it.
  const at = anchor ?? (today < first ? first : today > last ? last : today);
  const weekOf = (day: string) => Math.floor((Date.parse(sundayOf(day)) - Date.parse(first)) / 604_800_000) + 1;
  const viewOf = (day: string): DayView => ({
    day, plan: planned.get(day) ?? null, runs: runsBy.get(day) ?? [],
    events: data.events.filter((e) => e.event_date === day && (e.status === 'planned' || e.status === 'done')),
  });
  const go = (to: string) => {
    setAnchor(to);
    const w = weekOf(to);
    if (w >= 1 && w <= plan.duration_weeks) onWeek(w);
  };
  const step = (dir: 1 | -1) => {
    if (view === 'week') return go(addDays(sundayOf(at), 7 * dir));
    go(monthStart(dir === 1 ? addDays(monthStart(at), 32) : addDays(monthStart(at), -1)));
  };
  const gridStart = view === 'week' ? sundayOf(at) : sundayOf(monthStart(at));
  const rows: string[] = [];
  for (let s = gridStart; view === 'week' ? !rows.length : s < monthStart(addDays(monthStart(at), 32)); s = addDays(s, 7)) rows.push(s);
  const week = weekOf(at), inPlan = week >= 1 && week <= plan.duration_weeks;
  const weekInfo = plan.plan_json?.weeks?.find((w) => w.week_number === week);
  const kinds = new Set<SessionKind>();
  for (const s of rows) for (let i = 0; i < 7; i++) {
    const v = viewOf(addDays(s, i));
    if (isSession(v.plan?.workout)) kinds.add(sessionKind(v.plan!.workout.type)); else if (v.runs[0]) kinds.add(sessionKind(v.runs[0].type));
  }
  kinds.delete('rest');
  const round = 'rc-press grid place-items-center w-11 h-11 rounded-full';

  return (
    <div className="rc-card p-3 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3">
        <div className="flex items-center gap-1">
          <button type="button" className={round} onClick={() => step(-1)} aria-label={`Previous ${view}`}><ChevronLeft className="w-5 h-5" aria-hidden /></button>
          <h2 className="rc-display text-[24px] md:text-[28px] min-w-[7.2em] text-center" aria-live="polite">{view === 'month' ? fmtMonth(at) : inPlan ? `Week ${week} of ${plan.duration_weeks}` : `${fmtDate(gridStart)} to ${fmtDate(addDays(gridStart, 6))}`}</h2>
          <button type="button" className={round} onClick={() => step(1)} aria-label={`Next ${view}`}><ChevronRight className="w-5 h-5" aria-hidden /></button>
        </div>
        <div className="flex items-center gap-2 max-md:w-full max-md:justify-between max-md:pl-2">
          <button type="button" onClick={() => go(today)} className="rc-press min-h-11 px-3 rounded-full text-[15px] font-medium" style={{ color: 'var(--rc-blue)' }}>Today</button>
          <Segmented label="Calendar view" value={view} onChange={setView} options={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }]} />
        </div>
      </div>

      {view === 'month' ? (
        <>
          <div className="grid grid-cols-7 md:grid-cols-[repeat(7,1fr)_92px] gap-1 text-[13px] font-medium text-center pb-1" style={muted}>
            {DAY_NAMES.map((d) => <span key={d}>{d.slice(0, 3)}</span>)}
            <span className="hidden md:block">Week</span>
          </div>
          <div className="grid gap-1">
            {rows.map((s) => (
              <div key={s} className="grid grid-cols-7 md:grid-cols-[repeat(7,1fr)_92px] gap-1">
                {Array.from({ length: 7 }, (_, i) => {
                  const day = addDays(s, i);
                  return <DayCell key={day} view={viewOf(day)} today={today} outside={day.slice(0, 7) !== at.slice(0, 7)} race={day === raceDate ? raceName ?? 'Race' : null} onOpen={setOpen} />;
                })}
                <WeekTotal days={Array.from({ length: 7 }, (_, i) => viewOf(addDays(s, i)))} future={s > today} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          {weekInfo && (
            <p className="px-2 pb-3 text-[15px]" style={{ color: 'var(--rc-ink-2)' }}>
              {[weekInfo.focus, weekInfo.total_km ? `${weekInfo.total_km} km` : null, typeof weekInfo.total_elevation_gain_m === 'number' ? `${weekInfo.total_elevation_gain_m} m climb` : null].filter(Boolean).join(', ')}
            </p>
          )}
          <ul>
            {Array.from({ length: 7 }, (_, i) => <WeekRow key={i} view={viewOf(addDays(gridStart, i))} today={today} onOpen={setOpen} />)}
          </ul>
        </>
      )}
      {view === 'month' && kinds.size > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 pt-4 text-[13px]" style={{ color: 'var(--rc-ink-2)' }} aria-label="Key">
          {(Object.keys(KIND) as SessionKind[]).filter((k) => kinds.has(k)).map((k) => (
            <li key={k} className="inline-flex items-center gap-1.5"><span aria-hidden className="w-2.5 h-2.5 rounded-[3px]" style={{ background: KIND[k].color }} />{KIND[k].label}</li>
          ))}
          <li className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5" aria-hidden />Done, in km</li>
          <li className="inline-flex items-center gap-1.5"><span aria-hidden className="w-3 h-3 rounded-[3px]" style={{ border: '1.5px dashed var(--rc-ink-4)' }} />No run recorded</li>
        </ul>
      )}
      <DaySheet view={open} today={today} onClose={() => setOpen(null)} />
    </div>
  );
}

const kmOf = (v: DayView) => v.runs.reduce((s, r) => s + r.km, 0);
const trim = (n: number) => (n % 1 ? n.toFixed(1) : String(n));

function DayCell({ view: v, today, outside, race, onOpen }: { view: DayView; today: string; outside: boolean; race: string | null; onOpen: (v: DayView) => void }) {
  const w = v.plan?.workout, session = isSession(w), done = v.runs.length > 0;
  const flag = race || v.events[0]?.name || (v.events.length ? 'Race' : null);
  const kind = KIND[session ? sessionKind(w.type) : done ? sessionKind(v.runs[0].type) : 'rest'];
  const missed = session && !done && v.day < today;
  const km = session ? plannedKm(w.distance) : null, min = session ? plannedMinutes(w.duration) : null;
  const amount = done ? trim(Math.round(kmOf(v) * 10) / 10) : km ? trim(km) : min ? `${min}'` : '';
  const name = [fmtDay(v.day), flag, w?.type ?? 'nothing planned', done && `ran ${kmOf(v).toFixed(1)} km`, missed && 'no run recorded'].filter(Boolean).join(', ');
  return (
    <button type="button" onClick={() => onOpen(v)} aria-label={name} aria-current={v.day === today ? 'date' : undefined}
      className="rc-press flex flex-col items-stretch text-left rounded-[11px] p-1 md:p-1.5 min-h-[66px] md:min-h-[92px] min-w-0"
      style={{ opacity: outside ? 0.45 : 1, boxShadow: v.day === today ? 'inset 0 0 0 2px var(--rc-orange)' : 'inset 0 0 0 1px var(--rc-line)' }}>
      <span className="flex items-center justify-between text-[13px] rc-mono px-0.5" style={{ color: v.day === today ? 'var(--rc-ink)' : 'var(--rc-ink-3)', fontWeight: v.day === today ? 600 : 400 }}>
        {Number(v.day.slice(8))}
        {flag ? <Flag className="w-3.5 h-3.5" style={{ color: 'var(--rc-orange)', fill: 'var(--rc-orange)' }} aria-hidden /> : w?.strength && <Dumbbell className="w-3 h-3" aria-hidden />}
      </span>
      {(session || done) && (
        <span className="mt-auto flex flex-col justify-end rounded-[8px] px-1.5 py-1 min-h-[34px] md:min-h-[54px] min-w-0"
          style={done ? { background: kind.color, color: '#fff' } : missed ? { border: '1.5px dashed var(--rc-line-2)', color: 'var(--rc-ink-3)' } : { background: kind.soft, color: 'var(--rc-ink)', boxShadow: `inset 0 -3px ${kind.color}` }}>
          <span className="hidden md:block text-[13px] leading-tight truncate">{session ? w.type : v.runs[0].type ?? 'Run'}</span>
          <span className="flex items-center justify-center md:justify-start gap-0.5 rc-display text-[17px] md:text-[20px]">
            {done && <Check className="w-3 h-3 md:w-4 md:h-4 shrink-0" strokeWidth={3} aria-hidden />}{amount}<span className="hidden md:inline text-[13px]">{done || km ? 'km' : ''}</span>
          </span>
        </span>
      )}
    </button>
  );
}

function WeekTotal({ days, future }: { days: DayView[]; future: boolean }) {
  const planned = days.reduce((s, d) => s + (plannedKm(d.plan?.workout.distance) ?? 0), 0), ran = days.reduce((s, d) => s + kmOf(d), 0);
  const wk = days.find((d) => d.plan)?.plan?.week;
  return (
    <div className="hidden md:flex flex-col justify-center px-2 text-[13px] rc-mono" style={muted}>
      {wk && <span>Week {wk}</span>}
      {(ran > 0 || planned > 0) && <span className="rc-display text-[22px]" style={{ color: 'var(--rc-ink)' }}>{Math.round(future ? planned : ran)}<span className="text-[14px]"> km</span></span>}
      {!future && planned > 0 && <span>of {Math.round(planned)}</span>}
    </div>
  );
}

function WeekRow({ view: v, today, onOpen }: { view: DayView; today: string; onOpen: (v: DayView) => void }) {
  const w = v.plan?.workout, done = v.runs.length > 0;
  const facts = done
    ? `${kmOf(v).toFixed(1)} km run`
    : w && isSession(w) ? [w.distance, w.duration, typeof w.elevation_gain_m === 'number' && w.elevation_gain_m > 0 ? `${w.elevation_gain_m} m climb` : null, w.strength && 'strength'].filter(Boolean).join(', ') : '';
  return (
    <li style={{ borderTop: '1px solid var(--rc-line)' }}>
      <button type="button" onClick={() => onOpen(v)} aria-current={v.day === today ? 'date' : undefined} className="rc-press w-full grid grid-cols-[46px_1fr_auto] md:grid-cols-[56px_1fr_220px_24px] items-center gap-3 min-h-[68px] px-2 py-2 text-left rounded-[11px]"
        style={v.day === today ? { boxShadow: 'inset 0 0 0 2px var(--rc-orange)' } : undefined}>
        <span className="text-center"><span className="block text-[13px]" style={muted}>{DAY_NAMES[weekday(v.day)].slice(0, 3)}</span><span className="rc-display text-[22px]">{Number(v.day.slice(8))}</span></span>
        <span className="min-w-0">
          {v.events.map((e) => <span key={e.id} className="flex items-center gap-1.5 text-[14px] font-semibold"><Flag className="w-3.5 h-3.5" style={{ color: 'var(--rc-orange)' }} aria-hidden />{e.name || 'Training race'}</span>)}
          {w || done ? <KindTag type={isSession(w) ? w.type : done ? v.runs[0].type ?? 'Run' : v.plan?.workout.type} /> : <span style={muted}>Nothing planned</span>}
          {facts && <span className="block text-[14px] rc-mono" style={muted}>{facts}</span>}
        </span>
        <span className="hidden md:block">{w && effortProfile(w).length > 1 && <SessionShape workout={w} height={34} />}</span>
        <span>{done && <span className="grid place-items-center w-6 h-6 rounded-full text-white" style={{ background: 'var(--rc-good)' }}><Check className="w-4 h-4" aria-label="Done" /></span>}</span>
      </button>
    </li>
  );
}
