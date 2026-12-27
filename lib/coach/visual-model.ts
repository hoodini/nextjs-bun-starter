/**
 * What the charts draw, worked out from stored rows. Pure: no database, no
 * React, safe in the browser. The rule everywhere is the app's own rule:
 * absent is null and is drawn as a gap, never as zero.
 */
import type { PlanStep, PlanWeek, Workout } from '@/lib/db/types';

// ── Sessions ────────────────────────────────────────────────────────────

export type SessionKind = 'easy' | 'long' | 'hills' | 'quality' | 'race' | 'strength' | 'rest';

/** One colour per kind, everywhere in the app. Text beside it always names the kind. */
export const KIND: Record<SessionKind, { label: string; color: string; soft: string }> = {
  easy: { label: 'Easy', color: '#12926B', soft: '#DDF3EA' },
  long: { label: 'Long', color: '#2563C9', soft: '#E1EBFA' },
  hills: { label: 'Hills', color: '#E8590C', soft: '#FDE8DB' },
  quality: { label: 'Quality', color: '#8A4FD0', soft: '#EEE5F9' },
  race: { label: 'Race', color: '#14212E', soft: '#DDE3E9' },
  strength: { label: 'Strength', color: '#5B6B79', soft: '#E6EBEF' },
  rest: { label: 'Rest', color: '#8A97A3', soft: '#EDF1F4' },
};

/** Free text from the plan or the run classifier → one of the kinds above. */
export function sessionKind(type: string | null | undefined): SessionKind {
  const t = (type ?? '').toLowerCase();
  if (!t) return 'easy';
  if (/^\s*(rest|off)\b|\brest day\b|\bday off\b/.test(t)) return 'rest';
  if (/\brace\b/.test(t) && !/race.?(pace|specific)/.test(t)) return 'race';
  if (/\blong\b/.test(t)) return 'long';
  if (/hill|climb|vert|mountain|stair|incline/.test(t)) return 'hills';
  if (/interval|tempo|threshold|fartlek|speed|vo2|quality|race.?pace/.test(t)) return 'quality';
  if (/^\s*(strength|gym)/.test(t)) return 'strength';
  return 'easy';
}

/** "15 km" → 15; "6-7 km" → 6.5. Null for time-only prescriptions. */
export function plannedKm(distance: string | undefined | null): number | null {
  const m = /([\d.]+)(?:\s*[-–]\s*([\d.]+))?\s*k/i.exec(distance ?? '');
  if (!m) return null;
  const a = Number.parseFloat(m[1]), b = m[2] ? Number.parseFloat(m[2]) : a;
  return Number.isFinite(a) && Number.isFinite(b) ? (a + b) / 2 : null;
}

/** "46 min" → 46; "1h 20min" → 80; "1:10 h" → 70. Null when it cannot be read. */
export function plannedMinutes(duration: string | undefined | null): number | null {
  const s = (duration ?? '').toLowerCase();
  const clock = /(\d+):(\d{2})\s*h?/.exec(s);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const h = /([\d.]+)\s*h/.exec(s), m = /([\d.]+)\s*(?:m|')/.exec(s);
  if (!h && !m) return null;
  return Math.round((h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0));
}

// ── Effort profile: the shape of a session ──────────────────────────────

export interface EffortSegment {
  sec: number;
  /** 1-6, the HR zone; a half step for a range like Z1-Z2. */
  level: number;
  label: string;
  /** True when the plan gave no HR target and the level comes from the step's kind. */
  assumed: boolean;
}

/** "Z3-Z4 (145-165)" → 3.5. Null with no zone label. */
export function zoneLevel(hr: string | undefined | null): number | null {
  const m = /z(\d)(?:\s*[-–]\s*z?(\d)(?!\d))?/i.exec(hr ?? '');
  if (!m) return null;
  const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
  return Math.min(6, Math.max(1, (a + b) / 2));
}

const KIND_LEVEL: Record<PlanStep['kind'], number> = { warmup: 1.5, steady: 2, work: 4.5, recovery: 1, cooldown: 1, repeat: 2 };
const KIND_LABEL: Record<PlanStep['kind'], string> = { warmup: 'Warm-up', steady: 'Steady', work: 'Work', recovery: 'Recovery', cooldown: 'Cool-down', repeat: 'Repeat' };

export function effortProfile(workout: Workout | null | undefined): EffortSegment[] {
  if (!workout) return [];
  const one = (s: PlanStep): EffortSegment[] => {
    if (s.kind === 'repeat') {
      const inner = (s.steps ?? []).flatMap(one);
      return Array.from({ length: Math.min(40, Math.max(0, s.reps ?? 0)) }, () => inner).flat();
    }
    const sec = s.sec ?? (s.min ?? 0) * 60;
    const zone = zoneLevel(s.hr);
    return sec > 0 ? [{ sec, level: zone ?? KIND_LEVEL[s.kind], label: s.cue || KIND_LABEL[s.kind], assumed: zone === null }] : [];
  };
  const fromSteps = (workout.steps ?? []).flatMap(one);
  if (fromSteps.length) return fromSteps;
  const min = plannedMinutes(workout.duration), zone = zoneLevel(workout.target_hr);
  return min && zone !== null ? [{ sec: min * 60, level: zone, label: workout.type, assumed: false }] : [];
}

// ── Dates (YYYY-MM-DD strings; the timezone was applied when they were made) ──

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const at = (day: string) => new Date(`${day.slice(0, 10)}T12:00:00Z`);
export function addDays(day: string, n: number): string {
  const d = at(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekday = (day: string) => at(day).getUTCDay();
export const sundayOf = (day: string) => addDays(day, -weekday(day));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Written out rather than Intl: the server and the browser must print the same text.
/** "Sun 27 Dec" */
export const fmtDay = (day: string) => `${DAY_NAMES[weekday(day)].slice(0, 3)} ${fmtDate(day)}`;
/** "Sunday 27 December" */
export const fmtDayLong = (day: string) => `${DAY_NAMES[weekday(day)]} ${at(day).getUTCDate()} ${MONTHS[at(day).getUTCMonth()]}`;
/** "27 Dec" */
export const fmtDate = (day: string) => `${at(day).getUTCDate()} ${MONTHS[at(day).getUTCMonth()].slice(0, 3)}`;
/** "December 2026" */
export const fmtMonth = (day: string) => `${MONTHS[at(day).getUTCMonth()]} ${at(day).getUTCFullYear()}`;
export function daysUntil(from: string, to: string): number {
  return Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000);
}

// ── The plan laid on the calendar ───────────────────────────────────────

export interface PlanDay { day: string; name: string; week: number; workout: Workout }

/** Every planned day by its date. Week 1 is the Sunday-Saturday week containing `start`. */
export function planDays(start: string, weeks: PlanWeek[] | undefined): Map<string, PlanDay> {
  const out = new Map<string, PlanDay>(), first = sundayOf(start);
  for (const w of weeks ?? []) {
    for (const [name, workout] of Object.entries(w.workouts ?? {})) {
      const i = DAY_NAMES.findIndex((d) => d.toLowerCase() === name.toLowerCase());
      if (i === -1 || !workout) continue;
      const day = addDays(first, (w.week_number - 1) * 7 + i);
      out.set(day, { day, name: DAY_NAMES[i], week: w.week_number, workout: typeof workout === 'string' ? { type: workout } : workout });
    }
  }
  return out;
}

/** Something to do that day, as opposed to rest or nothing planned. */
export const isSession = (w: Workout | null | undefined): w is Workout => !!w && (sessionKind(w.type) !== 'rest' || !!w.strength);

// ── Runs ────────────────────────────────────────────────────────────────

/** The columns the visuals need, with the Israel calendar day already resolved. */
export interface RunLite {
  id: string;
  /** The instant it started, ISO. */
  at: string;
  /** Its calendar day in Israel. */
  day: string;
  name: string | null;
  type: string | null;
  km: number;
  min: number | null;
  pace: string | null;
  hr: number | null;
  gain: number | null;
  trimp: number | null;
  treadmill: boolean;
  /** Percent of time in Z1..Z6, or null when the run has no zone data. */
  zones: number[] | null;
  /** The coach's morning-after note. */
  note: string | null;
}

export interface WeekBucket {
  start: string;
  runs: number;
  km: number;
  /** Null when nothing that week measured climbing. */
  gain: number | null;
  /** True when some runs had no climb reading: the total is a floor. */
  gainPartial: boolean;
  longest: number;
  /** Minutes at Z1-Z2 and at Z3+, from runs with zone data only. */
  easyMin: number;
  hardMin: number;
}

/** Sunday-Saturday weeks ending with the one containing `today`, oldest first. */
export function weekBuckets(runs: RunLite[], today: string, weeks: number): WeekBucket[] {
  const last = sundayOf(today);
  const out: WeekBucket[] = Array.from({ length: weeks }, (_, i) => ({
    start: addDays(last, -7 * (weeks - 1 - i)), runs: 0, km: 0, gain: null, gainPartial: false, longest: 0, easyMin: 0, hardMin: 0,
  }));
  const byStart = new Map(out.map((w) => [w.start, w]));
  for (const r of runs) {
    const w = byStart.get(sundayOf(r.day));
    if (!w) continue;
    w.runs += 1;
    w.km += r.km;
    w.longest = Math.max(w.longest, r.km);
    if (r.gain === null) w.gainPartial = true;
    else w.gain = (w.gain ?? 0) + r.gain;
    if (r.zones && r.min) {
      const total = r.zones.reduce((a, b) => a + b, 0);
      if (total > 0) {
        const easy = (r.zones[0] + r.zones[1]) / total;
        w.easyMin += r.min * easy;
        w.hardMin += r.min * (1 - easy);
      }
    }
  }
  return out;
}

// ── Season ridge ────────────────────────────────────────────────────────

export interface RidgePoint { start: string; climb: number; phase: number }
export interface SeasonRidge {
  goal: string;
  raceDate: string | null;
  daysToRace: number | null;
  points: RidgePoint[];
  /** Index of the week containing today; null before the start or after the end. */
  current: number | null;
  phases: { name: string; from: number; weeks: number }[];
}

/**
 * The season as a mountain: planned weekly climbing, week by week. Each phase
 * rises from the bottom to the top of its own range. Null when any phase has
 * no climbing range — a road season has no ridge to draw.
 */
export function seasonRidge(
  season: { goal: string; raceDate: string | null; phases: { name: string; start: string; weeks: number; vert: [number, number] | null }[] },
  today: string,
): SeasonRidge | null {
  if (!season.phases.length || season.phases.some((p) => !p.vert || p.weeks < 1)) return null;
  const points: RidgePoint[] = [];
  const phases: SeasonRidge['phases'] = [];
  season.phases.forEach((p, i) => {
    phases.push({ name: p.name, from: points.length, weeks: p.weeks });
    const [lo, hi] = p.vert!;
    for (let w = 0; w < p.weeks; w++) {
      points.push({ start: addDays(p.start, w * 7), climb: Math.round(lo + (hi - lo) * (p.weeks === 1 ? 0.5 : w / (p.weeks - 1))), phase: i });
    }
  });
  const idx = points.findIndex((p) => today >= p.start && today < addDays(p.start, 7));
  return {
    goal: season.goal, raceDate: season.raceDate,
    daysToRace: season.raceDate ? daysUntil(today, season.raceDate) : null,
    points, current: idx === -1 ? null : idx, phases,
  };
}

// ── Small statistics ────────────────────────────────────────────────────

const nums = (v: (number | null)[]) => v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
export const mean = (v: (number | null)[]): number | null => { const n = nums(v); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null; };

/** Trailing mean over `window` days; null until at least half the window has readings. */
export function rollingMean(values: (number | null)[], window: number): (number | null)[] {
  return values.map((_, i) => {
    const n = nums(values.slice(Math.max(0, i - window + 1), i + 1));
    return n.length >= window / 2 ? n.reduce((a, b) => a + b, 0) / n.length : null;
  });
}

/** Round tick values covering [min, max]. */
export function niceTicks(min: number, max: number, count = 3): number[] {
  if (!(max > min)) return [min];
  const raw = (max - min) / count, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-6; v += step) out.push(Math.round(v * 1000) / 1000);
  return out;
}
