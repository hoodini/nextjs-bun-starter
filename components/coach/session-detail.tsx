'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Check, Dumbbell, Flag, Footprints, House, Moon } from 'lucide-react';
import { SessionShape, ZoneBar } from '@/components/coach/charts';
import { BottomSheet } from '@/components/coach/ui';
import { climbCategory, vertPerKm } from '@/lib/utils/elevation';
import { fmtDayLong, KIND, sessionKind, type PlanDay, type RunLite } from '@/lib/coach/visual-model';
import type { SeasonEvent } from '@/lib/coach/season-events';
import type { Workout } from '@/lib/db/types';

/** A session type with its colour. The word always travels with the colour. */
export function KindTag({ type }: { type: string | null | undefined }) {
  const k = KIND[sessionKind(type)];
  return (
    <span className="inline-flex items-center gap-1.5 text-[14px] font-medium">
      <span aria-hidden className="w-2.5 h-2.5 rounded-[3px]" style={{ background: k.color }} />{type || k.label}
    </span>
  );
}

function Facts({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== '');
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt className="text-[13px]" style={{ color: 'var(--rc-ink-3)' }}>{k}</dt>
          <dd className="text-[17px] font-semibold rc-mono">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Block({ icon, title, children }: { icon?: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="pt-5 mt-5" style={{ borderTop: '1px solid var(--rc-line)' }}>
      <h3 className="flex items-center gap-2 text-[16px] font-semibold mb-2.5">{icon}{title}</h3>
      {children}
    </section>
  );
}
const soft = { color: 'var(--rc-ink-3)' };

function Strength({ s }: { s: NonNullable<Workout['strength']> }) {
  return (
    <Block icon={<Dumbbell className="w-4 h-4" aria-hidden />} title={`${s.name}${s.duration_minutes ? `, ${s.duration_minutes} min` : ''}`}>
      {s.focus && <p className="text-[14px] mb-2" style={soft}>{s.focus}</p>}
      {/* One line per exercise: it is read set by set in the gym. */}
      <ul>
        {(s.exercises ?? []).map((e, i) => (
          <li key={i} className="py-2.5 text-[15px]" style={{ borderTop: i ? '1px solid var(--rc-line)' : undefined }}>
            <div className="flex justify-between gap-3">
              <span className="font-medium">{e.exercise}{e.each_side && <span className="font-normal" style={soft}>, each side</span>}</span>
              <span className="rc-mono shrink-0">{e.sets}×{e.seconds ? `${e.seconds}s` : e.reps ?? '?'}</span>
            </div>
            {(e.load || e.rest_seconds || e.note) && (
              <p className="text-[13px] mt-0.5" style={soft}>{[e.load, e.rest_seconds ? `rest ${e.rest_seconds}s` : null, e.note].filter(Boolean).join(', ')}</p>
            )}
          </li>
        ))}
      </ul>
    </Block>
  );
}

export function RunFacts({ run }: { run: RunLite }) {
  const vpk = vertPerKm(run.gain, run.km);
  return (
    <div className="space-y-4">
      <Facts items={[
        ['Distance', `${run.km.toFixed(1)} km`],
        ['Time', run.min ? `${Math.round(run.min)} min` : null],
        ['Pace', run.pace ? `${run.pace.replace('/km', '')} /km` : null],
        ['Average heart rate', run.hr ? `${Math.round(run.hr)} bpm` : null],
        ['Climb', run.gain === null ? 'Not measured' : `${Math.round(run.gain)} m${vpk !== null ? ` (${climbCategory(vpk)?.toLowerCase()})` : ''}`],
        ['Load', run.trimp ? Math.round(run.trimp) : null],
      ]} />
      {run.zones && <ZoneBar zones={run.zones} />}
      {run.note && <p className="text-[15px] leading-relaxed p-4 rounded-[14px]" style={{ background: 'var(--rc-surface-2)' }}>{run.note}</p>}
    </div>
  );
}

export interface DayView { day: string; plan: PlanDay | null; runs: RunLite[]; events: SeasonEvent[] }

/** Everything about one day: the race, what was planned, what was run. */
export function DaySheet({ view, today, onClose }: { view: DayView | null; today: string; onClose: () => void }) {
  const w = view?.plan?.workout;
  const kind = w ? sessionKind(w.type) : null;
  const title = view?.events[0]?.name || w?.type || view?.runs[0]?.name || view?.runs[0]?.type || 'Nothing planned';
  const alt = w?.indoor_alternative;
  return (
    <BottomSheet open={!!view} onClose={onClose} title={title} sub={view && `${fmtDayLong(view.day)}${view.day === today ? ', today' : ''}${view.plan ? `, plan week ${view.plan.week}` : ''}`}>
      {view && (
        <>
          {view.events.map((e) => (
            <div key={e.id} className="mb-5 p-4 rounded-[14px]" style={{ background: 'var(--rc-orange-soft)' }}>
              <p className="flex items-center gap-2 font-semibold"><Flag className="w-4 h-4" aria-hidden />{e.name || 'Training race'}, priority {e.priority}</p>
              <p className="text-[14px] mt-1">{[e.distance_km && `${e.distance_km} km`, e.elevation_gain_m && `${e.elevation_gain_m} m climb`, e.purpose].filter(Boolean).join('. ')}</p>
            </div>
          ))}
          {w && kind === 'rest' && !w.strength && (
            <p className="flex items-center gap-2 text-[16px]"><Moon className="w-5 h-5" style={{ color: 'var(--rc-ink-3)' }} aria-hidden />{w.description || 'Rest day. Recovery is part of the training.'}</p>
          )}
          {w && kind !== 'rest' && (
            <div className="space-y-5">
              <SessionShape workout={w} height={84} />
              <Facts items={[
                ['Distance', w.distance], ['Time', w.duration], ['Pace', w.target_pace], ['Heart rate', w.target_hr],
                ['Climb', typeof w.elevation_gain_m === 'number' ? `${w.elevation_gain_m} m` : null],
              ]} />
              {w.description && <p className="text-[16px] leading-relaxed whitespace-pre-wrap max-w-[60ch]">{w.description}</p>}
              {w.notes && <p className="text-[15px] leading-relaxed" style={soft}>{w.notes}</p>}
            </div>
          )}
          {view.runs.map((r) => (
            <Block key={r.id} icon={<span className="grid place-items-center w-5 h-5 rounded-full text-white" style={{ background: 'var(--rc-good)' }}><Check className="w-3 h-3" aria-hidden /></span>}
              title={w ? 'What you ran' : 'Your run'}>
              <RunFacts run={r} />
              <Link href="/coach/log" className="inline-flex items-center gap-2 min-h-11 mt-2 text-[15px] font-medium" style={{ color: 'var(--rc-blue)' }}>
                <Footprints className="w-4 h-4" aria-hidden />Add how it felt
              </Link>
            </Block>
          ))}
          {w && kind !== 'rest' && !view.runs.length && view.day < today && <Block title="What you ran"><p style={soft}>No run was recorded on this day.</p></Block>}
          {w?.strength && <Strength s={w.strength} />}
          {alt && (
            <Block icon={<House className="w-4 h-4" aria-hidden />} title="If you cannot get outside">
              <p className="text-[15px] font-medium">{[alt.type, alt.equipment, alt.duration].filter(Boolean).join(', ')}</p>
              {alt.description && <p className="text-[15px] mt-1" style={soft}>{alt.description}</p>}
            </Block>
          )}
          {!w && !view.runs.length && !view.events.length && <p style={soft}>No session, run or race on this day.</p>}
        </>
      )}
    </BottomSheet>
  );
}
