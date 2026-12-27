/**
 * Database reads behind the home visuals, the plan calendar and the Trends
 * page. Narrow columns on purpose: `select *` drags the raw provider payloads
 * along, and these pages read months of rows.
 */
import { supabase } from '@/lib/db/supabase';
import { getActiveMacroPlan } from '@/lib/coach/macro-plan';
import { timelineOf } from '@/lib/coach/season-progress';
import { listEvents } from '@/lib/db/season-events';
import type { SeasonEvent } from '@/lib/coach/season-events';
import { nowInUserTz, userDateStr, userDateStrDaysAgo } from '@/lib/utils/user-time';
import { planStartDate } from '@/lib/utils/plan-start';
import type { TrainingPlan } from '@/lib/db/types';
import { addDays, daysUntil, isSession, planDays, seasonRidge, sundayOf, weekBuckets, type PlanDay, type RunLite, type SeasonRidge, type WeekBucket } from '@/lib/coach/visual-model';

const RUN_COLUMNS =
  'id,date,workout_name,run_type,distance_km,duration_min,avg_pace_str,avg_hr,elevation_gain_m,trimp,is_treadmill,coach_notes,pct_z1,pct_z2,pct_z3,pct_z4,pct_z5,pct_z6';

export async function getRunsLite(userId: string, fromDay: string): Promise<RunLite[]> {
  const { data, error } = await supabase
    .from('runs').select(RUN_COLUMNS).eq('user_id', userId)
    // One day of slack: the stored instant is UTC, the day is Israel's.
    .gte('date', `${addDays(fromDay, -1)}T00:00:00Z`)
    .order('date', { ascending: true });
  if (error) throw new Error(`Failed to read runs: ${error.message}`);
  return (data ?? []).map((r): RunLite => ({
    id: r.id, at: r.date, day: userDateStr(new Date(r.date)), name: r.workout_name ?? null, type: r.run_type ?? null,
    km: r.distance_km ?? 0, min: r.duration_min ?? null, pace: r.avg_pace_str ?? null, hr: r.avg_hr ?? null,
    gain: r.elevation_gain_m ?? null, trimp: r.trimp ?? null, treadmill: !!r.is_treadmill, note: r.coach_notes ?? null,
    zones: r.pct_z1 == null ? null : [r.pct_z1, r.pct_z2, r.pct_z3, r.pct_z4, r.pct_z5, r.pct_z6].map((z) => z ?? 0),
  })).filter((r) => r.day >= fromDay);
}

export interface BodyDay {
  day: string;
  hrv: number | null;
  rhr: number | null;
  sleepH: number | null;
  sleepScore: number | null;
  ctl: number | null;
  atl: number | null;
  battery: number | null;
  stress: number | null;
  deepH: number | null;
  remH: number | null;
  lightH: number | null;
}

/** One row per calendar day, oldest first; a day with nothing is all nulls. */
export async function getBodyDays(userId: string, days: number): Promise<BodyDay[]> {
  const from = userDateStrDaysAgo(days - 1);
  const [well, garmin] = await Promise.all([
    supabase.from('daily_wellness').select('day,hrv,resting_hr,sleep_secs,sleep_score,ctl,atl').eq('user_id', userId).gte('day', from),
    supabase.from('garmin_daily_wellness').select('day,body_battery_max,stress_avg,sleep_deep_secs,sleep_rem_secs,sleep_light_secs').eq('user_id', userId).gte('day', from),
  ]);
  if (well.error) throw new Error(`Failed to read wellness: ${well.error.message}`);
  // Garmin is a second, optional source: without it those charts are empty, not broken.
  if (garmin.error) console.error('visuals: garmin wellness unavailable:', garmin.error.message);
  const w = new Map((well.data ?? []).map((r) => [r.day, r]));
  const g = new Map((garmin.data ?? []).map((r) => [r.day, r]));
  const today = userDateStr();
  const h = (s: number | null | undefined) => (s == null ? null : Math.round((s / 3600) * 100) / 100);
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(from, i), a = w.get(day), b = g.get(day);
    return {
      day, hrv: a?.hrv ?? null, rhr: a?.resting_hr ?? null, sleepH: h(a?.sleep_secs), sleepScore: a?.sleep_score ?? null, ctl: a?.ctl ?? null, atl: a?.atl ?? null,
      battery: b?.body_battery_max ?? null,
      // Today's stress is still accumulating.
      stress: day === today ? null : b?.stress_avg ?? null,
      deepH: h(b?.sleep_deep_secs), remH: h(b?.sleep_rem_secs), lightH: h(b?.sleep_light_secs),
    };
  });
}

export async function getSeasonRidge(userId: string): Promise<SeasonRidge | null> {
  const macro = await getActiveMacroPlan(userId);
  if (!macro) return null;
  return seasonRidge({
    goal: macro.goal_name, raceDate: macro.race_date,
    phases: timelineOf(macro).map((t) => ({ name: t.phase.name, start: t.start, weeks: t.weeks, vert: t.phase.weekly_vert_range_m })),
  }, userDateStr());
}

export interface HomePlan {
  type: string;
  week: number;
  weeks: number;
  focus: string | null;
  phase: string | null;
  km: number | null;
  climb: number | null;
  /** Set when the plan has not begun yet. */
  startsOn: string | null;
  ended: boolean;
  /** This week's planned days, and the next session after today even when it is next week. */
  days: PlanDay[];
  next: PlanDay | null;
}

/** The part of the plan the home screen shows. The whole plan is 100+ KB; this is not. */
export function homePlan(plan: TrainingPlan | null, today: string): HomePlan | null {
  if (!plan) return null;
  const start = planStartDate(plan).slice(0, 10), weeks = plan.plan_json?.weeks;
  const days = [...planDays(start, weeks).values()].sort((a, b) => a.day.localeCompare(b.day));
  const sunday = sundayOf(today), firstSunday = sundayOf(start);
  const num = Math.floor(daysUntil(firstSunday, sunday) / 7) + 1;
  const w = weeks?.find((x) => x.week_number === num);
  return {
    type: plan.plan_type, week: num, weeks: plan.duration_weeks, focus: w?.focus || null, phase: w?.phase || null,
    km: w?.total_km ?? null, climb: w?.total_elevation_gain_m ?? null,
    startsOn: num < 1 ? firstSunday : null, ended: num > plan.duration_weeks,
    days: days.filter((d) => d.day >= sunday && d.day <= addDays(sunday, 6)),
    next: days.find((d) => d.day > today && isSession(d.workout)) ?? null,
  };
}

export interface HomeVisuals {
  today: string;
  /** 0-23 in Israel: picks the sky and the greeting. */
  hour: number;
  ridge: SeasonRidge | null;
  /** 28 days, oldest first. */
  body: BodyDay[];
  weeks: WeekBucket[];
  /** This week's runs, for the week strip. */
  weekRuns: RunLite[];
  /** Newest first. */
  recent: RunLite[];
  /** The coach's note on the last run, for 36 hours: a reaction, not an archive. */
  freshNote: RunLite | null;
}

export async function getHomeVisuals(userId: string): Promise<HomeVisuals> {
  const today = userDateStr(), sunday = sundayOf(today);
  const [ridge, body, runs] = await Promise.all([
    getSeasonRidge(userId).catch((e) => { console.error('visuals: season unavailable:', e); return null; }),
    getBodyDays(userId, 28).catch((e) => { console.error('visuals: body data unavailable:', e); return []; }),
    getRunsLite(userId, addDays(sunday, -49)),
  ]);
  const last = runs.at(-1);
  return {
    today, hour: nowInUserTz().getHours(), ridge, body, weeks: weekBuckets(runs, today, 8),
    weekRuns: runs.filter((r) => r.day >= sunday), recent: runs.slice(-5).reverse(),
    freshNote: last?.note && Date.now() - Date.parse(last.at) < 36 * 3_600_000 ? last : null,
  };
}

export interface TrendsData { today: string; body: BodyDay[]; runs: RunLite[] }
export const TRENDS_DAYS = 182;

export async function getTrends(userId: string): Promise<TrendsData> {
  const today = userDateStr();
  const [body, runs] = await Promise.all([getBodyDays(userId, TRENDS_DAYS), getRunsLite(userId, addDays(sundayOf(today), -7 * 25))]);
  return { today, body, runs };
}

export interface CalendarData { today: string; runs: RunLite[]; events: SeasonEvent[] }

export async function getCalendar(userId: string): Promise<CalendarData> {
  const [runs, events] = await Promise.all([getRunsLite(userId, userDateStrDaysAgo(365)), listEvents(userId)]);
  return { today: userDateStr(), runs, events };
}
