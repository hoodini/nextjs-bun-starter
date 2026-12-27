/**
 * Invented data for the local UI demo. Nothing here comes from a real athlete:
 * the shapes match the database, the numbers are generated from a fixed seed.
 * Dates are relative to today, so the demo always has a "this week".
 */
export const DEMO_USER = 'demo@runcoach.test';
export type Row = Record<string, unknown>;
export type Db = Record<string, Row[]>;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const DAY = 86_400_000;
const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
const add = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const dow = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const pace = (m: number) => `${Math.floor(m)}:${String(Math.round((m % 1) * 60) % 60).padStart(2, '0')}`;

const PHASES = [
  { name: 'Rebuild', weeks: 8, km: [14, 26], vert: [120, 300], goal: 'Get the running habit back and introduce hills.' },
  { name: 'Climbing base', weeks: 9, km: [24, 36], vert: [300, 700], goal: 'Make climbing ordinary.' },
  { name: 'Mountain strength', weeks: 8, km: [32, 44], vert: [700, 1200], goal: 'Carry strength into long climbs and descents.' },
  { name: 'Race specific', weeks: 6, km: [34, 46], vert: [1000, 1500], goal: 'Rehearse the race: gradient, fuel, poles.' },
  { name: 'Taper', weeks: 2, km: [16, 24], vert: [250, 450], goal: 'Arrive fresh.' },
];

export function seed(scenario: 'full' | 'empty' = 'full'): Db {
  const db: Db = {
    runs: [], laps: [], run_feedback: [], training_plans: [], macro_plans: [], season_events: [], athlete_profile: [],
    daily_wellness: [], garmin_daily_wellness: [], weekly_summaries: [], coach_reports: [], plan_proposals: [],
    coach_chat_sessions: [], coach_chat_messages: [], coaching_books: [], user_resources: [], coach_calls: [],
  };
  db.athlete_profile.push({
    id: 'prof', user_id: DEMO_USER, name: 'Demo Runner', age: 40, weight_kg: 72, resting_hr: 50, max_hr: 190,
    training_days: 'Sunday, Monday (quality), Wednesday, Friday (long run)', hr_zone_z1: '0-124', hr_zone_z2: '124-143',
    hr_zone_z3: '143-155', hr_zone_z4: '155-168', hr_zone_z5: '168-181', hr_zone_z6: '181-190', long_term_goal: '21K mountain race',
  });
  if (scenario === 'empty') return db;

  const r = rng(42);
  const today = todayStr();
  const sunday = add(today, -dow(today));
  const start = add(sunday, -4 * 7); // week 5 of 8
  const stamp = (d: string, h = 6) => `${d}T${String(h).padStart(2, '0')}:10:00.000Z`;

  // Season
  const phases = PHASES.map((p, i) => ({
    phase_number: i + 1, name: p.name, focus: p.goal, weeks: p.weeks, weekly_km_range: p.km, weekly_vert_range_m: p.vert,
    long_run_vert_ceiling_m: p.vert[1] / 2, capability: p.goal, exit_criteria: ['Two loading weeks in range'], key_sessions: ['Short hills'],
    goal: p.goal, must_haves: ['One hill session a week'], avoid: ['Back-to-back hard days'], watch_for: ['First-step heel pain'],
    handoff: 'Healthy and consistent.',
    kpis: [
      { id: 'km', label: `2 weeks in a row at ${p.km[1] - 4}+ km`, metric: 'weekly_km', comparator: 'gte', target: p.km[1] - 4, consecutive_weeks: 2 },
      { id: 'lr', label: `Long run of ${10 + i * 3}+ km`, metric: 'long_run_km', comparator: 'gte', target: 10 + i * 3 },
      { id: 'ad', label: '75%+ of runs on stated days', metric: 'adherence_pct', comparator: 'gte', target: 75 },
    ],
  }));
  const seasonWeeks = PHASES.reduce((s, p) => s + p.weeks, 0);
  db.macro_plans.push({
    id: 'macro-1', user_id: DEMO_USER, goal_name: '21K mountain race', race_date: add(start, seasonWeeks * 7 - 1), race_distance_km: 21,
    race_elevation_gain_m: 1300, terrain_access: 'Flat city, hills 30 min away', horizon_weeks: seasonWeeks, phases,
    rationale: 'Climbing is the limiter, so climbing grows before distance does.', start_date: start, status: 'active', revision: 1, supersedes: null, intake: null,
    phase_progress: phases.map((p, i) => ({ phase_number: p.phase_number, status: i ? 'planned' : 'active', start_date: i ? null : start, extension_weeks: 0, plan_ids: i ? [] : ['plan-1'], ended_on: null })),
    created_at: stamp(start), updated_at: stamp(start),
  });

  // Plan: 8 weeks
  const kmByWeek = [15, 17, 19, 14, 20, 22, 24, 18];
  const weeks = kmByWeek.map((km, w) => {
    const long = Math.round(km * 0.42), rest = km - long;
    return {
      week_number: w + 1, phase: w < 4 ? 'Habit' : 'Hill habit', focus: w === 3 || w === 7 ? 'Recovery week: absorb the work' : 'Easy volume and short hills',
      total_km: km, total_elevation_gain_m: 120 + w * 25,
      workouts: {
        Sunday: { type: 'Recovery Run', distance: `${Math.round(rest * 0.25)} km`, duration: '28 min', target_hr: 'Z1 (110-124)', target_pace: '7:45-8:15/km', description: 'Flat and very easy.', steps: [{ kind: 'steady', min: 28, hr: 'Z1 (110-124)', cue: 'Recovery jog' }], indoor_alternative: { type: 'Easy spin', equipment: 'Spin bike', duration: '30 min' } },
        Monday: { type: 'Short Hills + Strength', distance: `${Math.round(rest * 0.42)} km`, duration: '46 min', target_hr: 'Z2-Z4 (130-165)', target_pace: 'By effort', elevation_gain_m: 90 + w * 10, description: 'Warm up, then 8 x 45 s uphill at a strong, controlled effort. Walk down.',
          steps: [{ kind: 'warmup', min: 12, hr: 'Z1-Z2 (115-140)', cue: 'Easy jog' }, { kind: 'repeat', reps: 8, steps: [{ kind: 'work', sec: 45, hr: 'Z4 (155-168)', cue: 'Hard uphill' }, { kind: 'recovery', sec: 120, cue: 'Walk down' }] }, { kind: 'cooldown', min: 12, hr: 'Z1 (100-124)', cue: 'Easy jog' }],
          strength: { name: 'Calf and hip strength', duration_minutes: 25, focus: 'Protect the calves before hill volume grows.', exercises: [{ exercise: 'Heel raises', sets: 3, reps: 12, load: 'bodyweight', each_side: true, rest_seconds: 45 }, { exercise: 'Step-downs', sets: 3, reps: 8, load: 'slow', each_side: true }, { exercise: 'Side plank', sets: 2, seconds: 30, each_side: true }] },
          indoor_alternative: { type: 'Incline treadmill', equipment: 'Treadmill', duration: '40 min', description: '8 x 45 s at 10%.' } },
        Tuesday: { type: 'Rest' },
        Wednesday: { type: w % 2 ? 'Tempo Run' : 'Easy Run', distance: `${Math.round(rest * 0.33)} km`, duration: '40 min', target_hr: w % 2 ? 'Z3-Z4 (145-165)' : 'Z1-Z2 (120-140)', target_pace: w % 2 ? '6:00-6:20/km' : '7:10-7:40/km', description: w % 2 ? '20 minutes steady at tempo.' : 'Conversational.', steps: w % 2 ? [{ kind: 'warmup', min: 10, hr: 'Z1-Z2 (115-140)' }, { kind: 'work', min: 20, hr: 'Z3-Z4 (145-165)', cue: 'Steady tempo' }, { kind: 'cooldown', min: 10, hr: 'Z1 (100-124)' }] : [{ kind: 'steady', min: 40, hr: 'Z1-Z2 (120-140)' }] },
        Thursday: { type: 'Rest' },
        Friday: { type: 'Long Run', distance: `${long} km`, duration: `${Math.round(long * 7.6)} min`, target_hr: 'Z1-Z2 (120-143)', target_pace: '7:20-7:50/km', elevation_gain_m: 80 + w * 15, description: 'Rolling route, conversational throughout.', steps: [{ kind: 'steady', min: Math.round(long * 7.6), hr: 'Z1-Z2 (120-143)', cue: 'Easy long' }] },
        Saturday: { type: 'Rest' },
      },
    };
  });
  db.training_plans.push({ id: 'plan-1', user_id: DEMO_USER, plan_type: 'Phase 1: Rebuild', status: 'active', duration_weeks: 8, start_date: start, current_week_num: 1, created_at: stamp(start), plan_json: { plan_name: 'Phase 1: Rebuild', goal: 'Two steady weeks and a 10 km long run.', weeks } });

  // Runs: 26 weeks back; older weeks lighter and patchier
  let n = 0;
  for (let i = 182; i >= 0; i--) {
    const d = add(today, -i), k = dow(d);
    const chance = { 0: 0.6, 1: 0.9, 3: 0.75, 5: 0.92, 6: 0.12 }[k] ?? 0.03;
    if (r() > chance * (i > 60 ? 0.7 : 1) || (i > 75 && i < 92) || (i === 0 && r() > 0.2)) continue;
    n++;
    const type = k === 1 ? 'Vert / Hill' : k === 5 ? 'Long Run' : k === 3 ? 'Easy' : 'Recovery';
    const km = Math.round((k === 5 ? 7 + r() * 4 : k === 1 ? 5 + r() * 2 : 3 + r() * 3) * 100) / 100;
    const p = 6.6 + r() * 1.2, hr = Math.round(k === 1 ? 146 + r() * 10 : 130 + r() * 10);
    const measured = r() > 0.08;
    const gain = measured ? Math.round(km * (k === 1 ? 24 + r() * 12 : 6 + r() * 6)) : null;
    const z = k === 1 ? [30, 28, 16, 17, 8, 1] : [22, 60, 14, 4, 0, 0];
    const id = `run-${n}`;
    db.runs.push({
      id, user_id: DEMO_USER, filename: `demo_${n}`, date: stamp(d, 4), distance_km: km, duration_min: Math.round(km * p * 10) / 10, duration_sec: Math.round(km * p * 60),
      avg_hr: hr, max_hr: hr + 22, avg_pace_min_km: p, avg_pace_str: pace(p), gap_pace_min_km: p - 0.3, cadence_spm: 162, elevation_gain_m: gain, elevation_loss_m: gain,
      vert_per_km: gain == null ? null : gain / km, trimp: Math.round(km * (k === 1 ? 11 : 8)), run_type: type, workout_name: type === 'Vert / Hill' ? 'Short hills' : `${type}${type.includes('Run') ? '' : ' run'}`,
      data_source: 'demo', decoupling_pct: k === 5 ? 3 + r() * 6 : null, coach_notes: i < 3 ? 'Average heart rate sat inside today’s target the whole way. That is the easy discipline this phase asks for.' : null,
      pct_z1: z[0], pct_z2: z[1], pct_z3: z[2], pct_z4: z[3], pct_z5: z[4], pct_z6: z[5], created_at: stamp(d, 5),
    });
    if (i > 7) db.run_feedback.push({ id: `fb-${n}`, user_id: DEMO_USER, run_id: id, run_date: d, rating: 7, effort_level: 5, feeling: 'Good', followed_plan: 'yes', created_at: stamp(d, 9) });
  }

  // Wellness: 200 days, with gaps
  let ctl = 8, atl = 8, hrv = 56;
  for (let i = 200; i >= 0; i--) {
    const d = add(today, -i);
    const load = db.runs.filter((x) => String(x.date).startsWith(d)).reduce((s, x) => s + Number(x.trimp), 0);
    ctl += (load - ctl) / 42; atl += (load - atl) / 7;
    hrv = Math.max(38, Math.min(74, 56 + (hrv - 56) * 0.6 + (r() - 0.5) * 16));
    const missing = r() < 0.1 && i > 0;
    const sleep = Math.round((5.6 + r() * 2.4) * 3600), rhr = Math.round(51 + r() * 5);
    db.daily_wellness.push({ id: `w-${i}`, user_id: DEMO_USER, day: d, ctl, atl, hrv: missing ? null : Math.round(hrv), resting_hr: missing ? null : rhr, sleep_secs: missing ? null : sleep, sleep_score: missing ? null : Math.round(58 + (sleep / 3600 - 5) * 12 + r() * 6), vo2max: 43, steps: 8000 });
    if (missing) continue;
    const deep = Math.round(sleep * (0.14 + r() * 0.08)), rem = Math.round(sleep * (0.18 + r() * 0.08));
    const peak = Math.round(68 + r() * 30);
    db.garmin_daily_wellness.push({ id: `g-${i}`, user_id: DEMO_USER, day: d, body_battery_max: peak, body_battery_min: Math.round(10 + r() * 20), stress_avg: Math.round(24 + r() * 16), sleep_secs: sleep, sleep_score: Math.round(60 + r() * 32), sleep_deep_secs: deep, sleep_rem_secs: rem, sleep_light_secs: sleep - deep - rem, sleep_awake_secs: Math.round(r() * 2400), sleep_need_mins: 470, hrv_last_night: Math.round(hrv), hrv_weekly_avg: 55, hrv_baseline_low: 48, hrv_baseline_high: 64, hrv_status: 'BALANCED', resting_hr: rhr, sleep_start: stamp(add(d, -1), 21), sleep_end: stamp(d, 4) });
  }

  db.season_events.push(
    { id: 'ev-1', user_id: DEMO_USER, source: 'athlete', status: 'planned', priority: 'C', name: 'Forest 10K', event_date: add(sunday, 13), window_start: null, window_end: null, distance_km: 10, elevation_gain_m: 220, purpose: 'Practise race-morning routine', url: null, notes: null, macro_plan_id: null, run_id: null, created_at: stamp(start), updated_at: stamp(start) },
    { id: 'ev-2', user_id: DEMO_USER, source: 'coach', status: 'suggested', priority: 'B', name: null, event_date: null, window_start: add(start, 105), window_end: add(start, 118), distance_km: 15, elevation_gain_m: 700, purpose: 'First real test of sustained climbing', url: null, notes: null, macro_plan_id: 'macro-1', run_id: null, created_at: stamp(start), updated_at: stamp(start) },
  );
  for (let i = 1; i <= 5; i++) db.coach_reports.push({ id: `rep-${i}`, user_id: DEMO_USER, report_type: i === 5 ? 'system_health' : 'weekly_review', week_start: add(sunday, -7 * i), title: `Week of ${add(sunday, -7 * i)}`, content: '## What went well\n\nThree of four sessions done, and the easy runs stayed easy.\n\n## Next week\n\n- Keep Monday hills short\n- Protect sleep before Friday', analysis: 'Three of four sessions done.', created_at: stamp(add(sunday, -7 * i + 7)) });
  db.coach_chat_sessions.push({ id: 'chat-1', user_id: DEMO_USER, title: 'Can I move the long run?', status: 'active', created_at: stamp(today), updated_at: stamp(today) });
  return db;
}
