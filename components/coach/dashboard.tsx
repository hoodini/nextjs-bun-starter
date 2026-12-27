'use client';

import { use, useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Check, CircleSlash, Dumbbell, Moon, Mountain, RefreshCw, ThumbsUp, TriangleAlert } from 'lucide-react';
import type { HomeData } from '@/lib/coach/dashboard-data';
import { useSyncOnOpen } from '@/lib/hooks/use-sync-on-open';
import { climbCategory, TARGET_RACE } from '@/lib/utils/elevation';
import { addDays, effortProfile, fmtDate, fmtDay, fmtDayLong, isSession, KIND, plannedKm, sessionKind, sundayOf, weekday, type RunLite } from '@/lib/coach/visual-model';
import { MiniBars, SessionShape, Sparkline, ZoneBar } from '@/components/coach/charts';
import { SeasonHero } from '@/components/coach/season-hero';
import { DaySheet, type DayView } from '@/components/coach/session-detail';
import { Section } from '@/components/coach/ui';

const muted = { color: 'var(--rc-ink-3)' };
const onDark = { color: 'rgba(255,255,255,0.78)' };

export function CoachDashboard({ initial }: { initial: Promise<HomeData | null> }) {
  const first = use(initial);
  const [data, setData] = useState(first);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/coach/home');
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
      setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => {
    // The server could not preload it: ask again from here.
    if (!first) void refresh();
  }, [first, refresh]);
  // Background pull from intervals.icu: the page shows stored data first and
  // re-reads only if a sync ran.
  useSyncOnOpen(refresh);

  if (data) return <Home data={data} refresh={refresh} />;
  if (!failed) return <HomeSkeleton />;
  return (
    <div className="rc-card p-6 mt-4 max-w-md">
      <h1 className="rc-display text-[26px]">Your data did not load</h1>
      <p className="mt-2 mb-4" style={muted}>Nothing is lost. Check your connection and try again.</p>
      <button type="button" onClick={refresh} className="min-h-11 px-5 rounded-full font-medium text-white" style={{ background: 'var(--rc-blue)' }}>Try again</button>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div data-loading className="space-y-5 max-w-6xl" aria-label="Loading">
      <div className="rc-skeleton h-[440px] -mx-4 md:mx-0 rounded-none md:rounded-[26px]" />
      <div className="rc-skeleton h-24" />
      <div className="grid gap-3 md:grid-cols-3"><div className="rc-skeleton h-36" /><div className="rc-skeleton h-36" /><div className="rc-skeleton h-36" /></div>
    </div>
  );
}

/** Pull new runs now, without the 30-minute wait of the automatic sync. */
function SyncButton({ refresh }: { refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const sync = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/intervals/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ daysBack: 3 }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setMessage(d?.error || 'Sync failed');
      const added = (d.newRunsCount || 0) + (d.garminActivities?.imported || 0);
      setMessage(d.skipped && d.reason === 'busy' ? 'Another sync is running' : added ? `${added} new run${added === 1 ? '' : 's'}` : 'Up to date');
      await refresh();
    } catch { setMessage('No connection'); } finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-2">
      <span role="status" className="text-[14px] font-medium text-right">{message}</span>
      <button type="button" onClick={sync} disabled={busy} aria-label="Sync runs now" className="grid place-items-center w-11 h-11 rounded-full shrink-0" style={{ background: 'rgba(255,255,255,0.28)' }}>
        <RefreshCw className={`w-5 h-5 ${busy ? 'motion-safe:animate-spin' : ''}`} aria-hidden />
      </button>
    </div>
  );
}

const VERDICT = {
  GO: { label: 'Good to go', icon: ThumbsUp, color: '#7FE0BD' },
  EASY: { label: 'Keep it easy', icon: TriangleAlert, color: '#FFD27A' },
  REST: { label: 'Rest today', icon: CircleSlash, color: '#FFA59C' },
} as const;

function Home({ data, refresh }: { data: HomeData; refresh: () => Promise<void> }) {
  const { visuals: v, plan } = data;
  const { data: session } = useSession();
  const [open, setOpen] = useState<DayView | null>(null);
  const name = session?.user?.name?.split(' ')[0];
  const planOf = (day: string) => plan?.days.find((d) => d.day === day) ?? null;
  const viewOf = (day: string): DayView => ({ day, plan: planOf(day), runs: v.weekRuns.filter((r) => r.day === day), events: [] });
  const ran = v.weekRuns.filter((r) => r.day === v.today);
  const hello = v.hour < 5 ? 'Good night' : v.hour < 12 ? 'Good morning' : v.hour < 18 ? 'Good afternoon' : 'Good evening';
  const toRace = v.ridge?.daysToRace ?? null;

  return (
    <div className="space-y-6 max-w-6xl">
      <SeasonHero
        hour={v.hour} ridge={v.ridge} action={<SyncButton refresh={refresh} />}
        greeting={(
          <div>
            <p className="text-[15px] font-medium">{hello}{name ? `, ${name}` : ''}</p>
            <p className="rc-display text-[30px] md:text-[38px] mt-0.5">{fmtDayLong(v.today)}</p>
            {toRace !== null && toRace >= 0 && (
              <p className="text-[15px] mt-1 max-w-[34ch]">{toRace === 0 ? 'Race day' : toRace < 14 ? `${toRace} days` : `${Math.round(toRace / 7)} weeks`}{toRace > 0 && ` to ${v.ridge!.goal}`}</p>
            )}
          </div>
        )}
      >
        <Today data={data} ran={ran} onOpen={() => setOpen(viewOf(v.today))} />
      </SeasonHero>

      <Section title="This week" aside={!plan || plan.ended || plan.startsOn ? undefined : `Week ${plan.week} of ${plan.weeks}${plan.phase ? `, ${plan.phase}` : ''}`}>
        <WeekStrip today={v.today} viewOf={viewOf} onOpen={setOpen} />
        {plan?.focus && <p className="mt-3 text-[15px]" style={muted}>Focus: {plan.focus}</p>}
      </Section>

      {v.freshNote && (
        <Section title="Coach on your last run" aside={`${fmtDay(v.freshNote.day)}, ${v.freshNote.km.toFixed(1)} km`}>
          <div className="rc-card p-5">
            <p className="text-[17px] leading-relaxed max-w-[65ch]">{v.freshNote.note}</p>
          </div>
        </Section>
      )}

      <Recovery data={data} />
      <Load data={data} />

      <Section title="Recent runs" href="/coach/log" hrefLabel="Log">
        {v.recent.length ? (
          <ul className="rc-card overflow-hidden">
            {v.recent.map((r, i) => (
              <li key={r.id} style={{ borderTop: i ? '1px solid var(--rc-line)' : undefined }}>
                <button type="button" onClick={() => setOpen({ day: r.day, plan: planOf(r.day), runs: [r], events: [] })} className="rc-press w-full text-left px-5 py-4">
                  <span className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-[16px] font-semibold truncate">{r.name || r.type || 'Run'}</span>
                      <span className="block text-[14px] rc-mono" style={muted}>{[fmtDay(r.day), r.pace && `${r.pace.replace('/km', '')} /km`, r.hr && `${Math.round(r.hr)} bpm`].filter(Boolean).join(', ')}</span>
                    </span>
                    <span className="rc-display text-[24px] shrink-0">{r.km.toFixed(1)}<span className="text-[15px] ml-1">km</span></span>
                  </span>
                  {i === 0 && r.zones && <span className="block mt-3"><ZoneBar zones={r.zones} /></span>}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rc-card p-5">
            <p className="text-[16px]">No runs in the last 8 weeks.</p>
            <Link href="/coach/intervals" className="inline-flex items-center min-h-11 font-medium" style={{ color: 'var(--rc-blue)' }}>Connect your watch</Link>
          </div>
        )}
      </Section>
      <DaySheet view={open} today={v.today} onClose={() => setOpen(null)} />
    </div>
  );
}

function Today({ data: { stats, visuals: v, plan }, ran, onOpen }: { data: HomeData; ran: RunLite[]; onOpen: () => void }) {
  const today = plan?.days.find((d) => d.day === v.today)?.workout;
  const go = isSession(today);
  const next = plan?.next;
  const nextText = next && `Next: ${next.workout.type}, ${fmtDay(next.day)}`;
  const [title, line] =
    !plan ? ['No plan yet', 'Tell the coach your race and your week, and it writes the training.']
    : plan.startsOn ? ['Your plan is ready', `It starts ${fmtDayLong(plan.startsOn)}.`]
    : plan.ended ? ['Plan finished', 'Build the next block to keep going.']
    : go ? [today.type, [today.distance, today.duration, typeof today.elevation_gain_m === 'number' && today.elevation_gain_m > 0 ? `${today.elevation_gain_m} m climb` : null, today.target_hr].filter(Boolean).join(', ')]
    : ['Rest day', nextText || 'Sleep, walk, stretch.'];
  const verdict = stats.readiness && VERDICT[stats.readiness.verdict];
  const done = ran.reduce((s, r) => s + r.km, 0);
  const button = 'inline-flex items-center justify-center min-h-12 px-5 rounded-full text-[16px] font-semibold';
  return (
    <>
      <div className="md:flex md:items-end md:justify-between md:gap-10">
        <div className="min-w-0">
          <h1 className="rc-display text-[42px] md:text-[56px] text-balance">{title}</h1>
          <p className="mt-2 text-[17px] rc-mono" style={onDark}>{line}</p>
          {go && today.strength && <p className="mt-1.5 flex items-center gap-2 text-[16px]" style={onDark}><Dumbbell className="w-4 h-4" aria-hidden />{today.strength.name}{today.strength.duration_minutes ? `, ${today.strength.duration_minutes} min` : ''}</p>}
        </div>
        {go && effortProfile(today).length > 1 && <div className="mt-5 md:mt-0 md:w-[42%] md:shrink-0"><SessionShape workout={today} dark height={64} /></div>}
      </div>
      {ran.length > 0 && <p className="mt-4 flex items-center gap-2 text-[16px] font-medium"><Check className="w-5 h-5" style={{ color: '#7FE0BD' }} aria-hidden />Done today: {done.toFixed(1)} km</p>}
      {verdict && !ran.length && (
        <div className="mt-5 pt-4 flex gap-3" style={{ borderTop: '1px solid rgba(255,255,255,0.16)' }}>
          <verdict.icon className="w-5 h-5 mt-0.5 shrink-0" style={{ color: verdict.color }} aria-hidden />
          <p className="text-[16px]"><strong className="font-semibold" style={{ color: verdict.color }}>{verdict.label}.</strong> <span style={onDark}>{stats.readiness!.reasons[0]}</span></p>
        </div>
      )}
      <div className="flex flex-wrap gap-2.5 mt-5">
        {!plan || plan.ended ? <Link href="/coach/plan" className={button} style={{ background: 'var(--rc-orange)', color: '#fff' }}>Build a plan</Link>
          : ran.length ? <Link href="/coach/log" className={button} style={{ background: '#fff', color: 'var(--rc-ink)' }}>Add how it felt</Link>
          : go && <button type="button" onClick={onOpen} className={button} style={{ background: '#fff', color: 'var(--rc-ink)' }}>See the session</button>}
        <Link href="/coach/ask" className={button} style={{ border: '1px solid rgba(255,255,255,0.4)' }}>Ask coach</Link>
      </div>
    </>
  );
}

function WeekStrip({ today, viewOf, onOpen }: { today: string; viewOf: (day: string) => DayView; onOpen: (v: DayView) => void }) {
  const sunday = sundayOf(today);
  return (
    <div className="rc-card grid grid-cols-7 gap-0.5 p-1.5 md:p-2">
      {Array.from({ length: 7 }, (_, i) => {
        const day = addDays(sunday, i), view = viewOf(day), w = view.plan?.workout, session = isSession(w);
        const run = view.runs[0];
        const kind = KIND[session ? sessionKind(w.type) : run ? sessionKind(run.type) : 'rest'];
        const km = run ? view.runs.reduce((s, r) => s + r.km, 0) : session ? plannedKm(w.distance) : null;
        const Icon = sessionKind(w?.type) === 'rest' ? Dumbbell : Mountain;
        const text = `${fmtDay(day)}: ${w?.type ?? 'nothing planned'}${run ? `, ran ${km!.toFixed(1)} km` : ''}`;
        return (
          <button key={day} type="button" onClick={() => onOpen(view)} aria-label={text} aria-current={day === today ? 'date' : undefined}
            className="rc-press flex flex-col items-center gap-1.5 py-2.5 rounded-[13px] min-w-0" style={day === today ? { boxShadow: 'inset 0 0 0 2px var(--rc-orange)' } : undefined}>
            <span className="text-[13px] font-medium" style={day === today ? undefined : muted}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekday(day)]}</span>
            <span className="grid place-items-center w-9 h-9 rounded-full" style={run ? { background: kind.color, color: '#fff' } : session ? { background: kind.soft, color: kind.color, boxShadow: `inset 0 0 0 1.5px ${kind.color}` } : { color: 'var(--rc-ink-5)' }}>
              {run ? <Check className="w-[18px] h-[18px]" aria-hidden /> : km ? <span className="text-[15px] font-semibold rc-mono">{Math.round(km)}</span>
                : session ? <Icon className="w-4 h-4" aria-hidden /> : <Moon className="w-4 h-4" aria-hidden />}
            </span>
            <span className="text-[13px] rc-mono h-5 md:hidden">{run ? km!.toFixed(1) : session ? kind.label : ''}</span>
            <span className="hidden md:block text-[13px] text-center leading-tight px-1 h-9 overflow-hidden">{run ? `${km!.toFixed(1)} km` : w?.type ?? ''}</span>
          </button>
        );
      })}
    </div>
  );
}

function Tile({ label, value, unit, sub, children }: { label: string; value: ReactNode; unit?: string; sub: ReactNode; children?: ReactNode }) {
  return (
    <div className="rc-card p-4 md:p-5 flex flex-col">
      <p className="text-[14px] font-medium" style={{ color: 'var(--rc-ink-2)' }}>{label}</p>
      <p className="rc-display text-[36px] mt-1">{value}{unit && <span className="text-[16px] ml-1" style={muted}>{unit}</span>}</p>
      <p className="text-[13px] mt-1 mb-3" style={muted}>{sub}</p>
      <div className="mt-auto">{children}</div>
    </div>
  );
}

const signed = (n: number, d = 0) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(d)}`;

/** Never a bare HRV: the distance from his own baseline is the reading. Missing is said, not shown as bad. */
function Recovery({ data: { stats, visuals: v } }: { data: HomeData }) {
  const r = stats.recoveryTile;
  const body = v.body.slice(-14);
  if (!r && !body.some((d) => d.sleepH ?? d.hrv ?? d.battery)) {
    return (
      <Section title="Recovery">
        <div className="rc-card p-5">
          <p className="text-[16px]">No sleep or HRV readings yet.</p>
          <Link href="/coach/intervals" className="inline-flex items-center min-h-11 font-medium" style={{ color: 'var(--rc-blue)' }}>Connect Garmin</Link>
        </div>
      </Section>
    );
  }
  const age = r?.ageDays ?? null;
  // Before the watch uploads, the newest reading is the night before. Say so.
  const when = age === null ? null : age === 0 ? 'Last night' : age === 1 ? 'From yesterday' : `${age} days old${age > 3 ? ', watch not synced' : ''}`;
  const g = r?.garmin;
  return (
    <Section title="Recovery" href="/coach/trends" hrefLabel="Trends">
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3">
        <Tile label="Sleep" value={r?.sleepScore ?? (r?.sleepHours != null ? r.sleepHours.toFixed(1) : '--')} unit={r?.sleepScore != null ? '/ 100' : r?.sleepHours != null ? 'h' : undefined}
          sub={[r?.sleepScore != null && r.sleepHours != null && `${r.sleepHours.toFixed(1)} h`, when].filter(Boolean).join(', ') || 'No reading'}>
          <Sparkline values={body.map((d) => d.sleepScore ?? null)} />
        </Tile>
        <Tile label="HRV" value={r?.hrv == null ? '--' : r.hrvDelta == null ? Math.round(r.hrv) : signed(r.hrvDelta)} unit={r?.hrv != null ? (r.hrvDelta == null ? 'ms' : 'vs usual') : undefined}
          sub={r?.hrv == null ? 'No reading that night' : `${Math.round(r.hrv)} ms${r.hrvBaseline == null ? ', no baseline yet' : `, usual ${Math.round(r.hrvBaseline)}`}${g?.hrvStatus ? `, ${g.hrvStatus.toLowerCase()}` : ''}`}>
          <Sparkline values={body.map((d) => d.hrv)} refValue={r?.hrvBaseline} />
        </Tile>
        <div className="col-span-2 md:col-span-1 grid">
          <Tile label="Morning battery" value={g?.morningBodyBattery ?? '--'} unit={g?.morningBodyBattery != null ? '/ 100' : undefined} sub={g ? fmtDay(g.day) : 'Garmin not connected'}>
            <Sparkline values={body.map((d) => d.battery)} />
          </Tile>
        </div>
      </div>
    </Section>
  );
}

function Load({ data: { stats, visuals: v, plan } }: { data: HomeData }) {
  const { fitness: f, loadRamp: l, plannedWeek: p, weeklyVert: vert } = stats;
  const pct = l?.pctChange ?? null;
  // Coloured with words: the number only matters against a safe rate of increase.
  const ramp = pct === null ? null : pct > 30 ? ['Rising too fast', 'var(--rc-bad)'] : pct > 10 ? ['Rising quickly', 'var(--rc-amber)'] : pct < -20 ? ['Easier than usual', 'var(--rc-ink)'] : ['In a safe range', 'var(--rc-good)'];
  const partial = !!vert && vert.measuredRuns < vert.totalRuns;
  return (
    <Section title="Training load" href="/coach/trends" hrefLabel="Trends">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Tile label="Distance this week" value={stats.thisWeekKm.toFixed(1)} unit={p?.km ? `/ ${p.km.toFixed(0)} km` : 'km'}
          sub={p ? `${stats.thisWeekRuns} of ${p.sessions} sessions` : `${stats.thisWeekRuns} run${stats.thisWeekRuns === 1 ? '' : 's'}`}>
          <MiniBars values={v.weeks.map((w) => w.km)} />
        </Tile>
        {/* No verdict colour on climbing: there is no known good or bad week for him yet. */}
        <Tile label="Climb this week" value={vert ? `${partial ? '≥' : ''}${vert.gainM}` : '--'} unit={vert ? (plan?.climb ? `/ ${plan.climb} m` : 'm') : undefined}
          sub={!vert ? (stats.thisWeekRuns ? 'Not measured this week' : 'No runs this week')
            : partial ? `${vert.measuredRuns} of ${vert.totalRuns} runs measured`
            : vert.vertPerKm != null ? `${vert.vertPerKm.toFixed(0)} m/km, ${climbCategory(vert.vertPerKm)?.toLowerCase()}. Race: ${TARGET_RACE.vertPerKm.toFixed(0)}` : 'No distance to compare'}>
          <MiniBars values={v.weeks.map((w) => w.gain)} color="var(--rc-orange)" />
        </Tile>
        <Tile label="Fitness" value={f?.ctl != null ? f.ctl.toFixed(1) : '--'}
          sub={f?.ctl == null ? 'No reading yet' : f.delta == null ? 'No 4-week comparison yet' : `${signed(f.delta, 1)} in 4 weeks`}>
          <Sparkline values={v.body.map((d) => d.ctl)} />
        </Tile>
        <Tile label="Load, last 7 days" value={pct === null ? '--' : `${signed(pct)}%`} sub={ramp ? <><span className="font-semibold" style={{ color: ramp[1] }}>{ramp[0]}.</span> {l!.last7} against a usual {l!.weeklyAvg28}</> : 'Needs 3 weeks of runs'} />
      </div>
      <p className="mt-2.5 text-[13px]" style={muted}>Bars show the last 8 weeks, starting {fmtDate(v.weeks[0].start)}. The last bar is this week.</p>
    </Section>
  );
}
