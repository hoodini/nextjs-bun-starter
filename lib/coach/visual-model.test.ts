import { describe, expect, test } from 'bun:test';
import {
  addDays, effortProfile, fmtDay, fmtDayLong, fmtMonth, isSession, niceTicks, plannedKm, plannedMinutes, planDays, rollingMean, seasonRidge, sessionKind, sundayOf, weekBuckets, zoneLevel, type RunLite,
} from './visual-model';

const run = (day: string, o: Partial<RunLite> = {}): RunLite => ({
  id: day, at: `${day}T06:00:00Z`, day, name: null, type: null, km: 5, min: 40, pace: null, hr: null, gain: 50, trimp: null, treadmill: false, zones: null, note: null, ...o,
});

describe('sessionKind', () => {
  test.each([
    ['Rest', 'rest'], ['Off', 'rest'], ['Recovery Run', 'easy'], ['Short Hills + Strength', 'hills'], ['Vert / Hill', 'hills'],
    ['Easy Long Run', 'long'], ['Trail Long Run', 'long'], ['Tempo Run', 'quality'], ['Race-pace intervals', 'quality'], ['Race', 'race'],
    ['Strength', 'strength'], ['Easy Run + Strength', 'easy'], [undefined, 'easy'],
  ] as const)('%s → %s', (type, kind) => expect(sessionKind(type)).toBe(kind));
});

describe('reading plan text', () => {
  test('distance', () => {
    expect(plannedKm('15 km')).toBe(15);
    expect(plannedKm('6-7 km')).toBe(6.5);
    expect(plannedKm('45 min')).toBeNull();
  });
  test('duration', () => {
    expect(plannedMinutes('46 min')).toBe(46);
    expect(plannedMinutes('1h 20min')).toBe(80);
    expect(plannedMinutes('1:10 h')).toBe(70);
    expect(plannedMinutes(undefined)).toBeNull();
  });
  test('zone label, never the bpm in brackets', () => {
    expect(zoneLevel('Z3-Z4 (145-165)')).toBe(3.5);
    expect(zoneLevel('Z1 (110-124)')).toBe(1);
    expect(zoneLevel('145-165')).toBeNull();
  });
});

describe('effortProfile', () => {
  test('repeats are unrolled in order', () => {
    const p = effortProfile({ type: 'Hills', steps: [
      { kind: 'warmup', min: 10, hr: 'Z1' },
      { kind: 'repeat', reps: 3, steps: [{ kind: 'work', sec: 45, cue: 'Hard uphill' }, { kind: 'recovery', sec: 90 }] },
    ] });
    expect(p.map((s) => s.sec)).toEqual([600, 45, 90, 45, 90, 45, 90]);
    expect(p[1]).toMatchObject({ label: 'Hard uphill', assumed: true });
    expect(p[0].assumed).toBe(false);
  });
  test('no steps: one block from duration and target, or nothing', () => {
    expect(effortProfile({ type: 'Easy', duration: '40 min', target_hr: 'Z2' })).toHaveLength(1);
    expect(effortProfile({ type: 'Easy', duration: '40 min' })).toEqual([]);
    expect(effortProfile(null)).toEqual([]);
  });
});

describe('weekBuckets', () => {
  test('Sunday-Saturday, oldest first, empty weeks kept', () => {
    const w = weekBuckets([run('2026-12-26'), run('2026-12-27'), run('2026-12-13')], '2026-12-29', 3);
    expect(w.map((x) => [x.start, x.runs])).toEqual([['2026-12-13', 1], ['2026-12-20', 1], ['2026-12-27', 1]]);
  });
  test('unmeasured climbing is null, and a mixed week says it is partial', () => {
    const [a, b] = weekBuckets([run('2026-12-21', { gain: null }), run('2026-12-28', { gain: null }), run('2026-12-29')], '2026-12-29', 2);
    expect(a.gain).toBeNull();
    expect(b).toMatchObject({ gain: 50, gainPartial: true });
  });
  test('zone minutes ignore runs without zone data', () => {
    const [w] = weekBuckets([run('2026-12-28', { zones: [50, 30, 20, 0, 0, 0] }), run('2026-12-29')], '2026-12-29', 1);
    expect(Math.round(w.easyMin)).toBe(32);
    expect(Math.round(w.hardMin)).toBe(8);
  });
});

describe('seasonRidge', () => {
  const phases = [
    { name: 'Base', start: '2026-12-06', weeks: 4, vert: [100, 400] as [number, number] },
    { name: 'Taper', start: '2027-01-03', weeks: 1, vert: [100, 200] as [number, number] },
  ];
  test('rises through each phase and finds this week', () => {
    const r = seasonRidge({ goal: 'g', raceDate: '2027-01-09', phases }, '2026-12-27')!;
    expect(r.points.map((p) => p.climb)).toEqual([100, 200, 300, 400, 150]);
    expect(r.current).toBe(3);
    expect(r.daysToRace).toBe(13);
  });
  test('outside the season there is no current week', () => {
    expect(seasonRidge({ goal: 'g', raceDate: null, phases }, '2026-11-01')!.current).toBeNull();
  });
  test('no climbing range, no ridge', () => {
    expect(seasonRidge({ goal: 'g', raceDate: null, phases: [{ ...phases[0], vert: null }] }, '2026-12-27')).toBeNull();
  });
});

test('dates cross months and daylight saving', () => {
  expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
  expect(sundayOf('2027-01-02')).toBe('2026-12-27');
});
test('rollingMean waits for half a window and skips gaps', () => {
  expect(rollingMean([10, null, 20, 30], 4)).toEqual([null, null, 15, 20]);
});
test('niceTicks are round and inside the range', () => {
  expect(niceTicks(0, 100, 4)).toEqual([0, 25, 50, 75, 100]);
  expect(niceTicks(41, 73)).toEqual([60]);
});

test('date text', () => {
  expect(fmtDay('2026-12-27')).toBe('Sun 27 Dec');
  expect(fmtDayLong('2027-07-03')).toBe('Saturday 3 July');
  expect(fmtMonth('2027-01-01')).toBe('January 2027');
});
test('planDays: a midweek start belongs to that week, day names in any case', () => {
  const m = planDays('2026-12-30', [{ week_number: 1, phase: '', focus: '', total_km: 0, workouts: { friday: { type: 'Long' } } }, { week_number: 2, phase: '', focus: '', total_km: 0, workouts: { Sunday: { type: 'Rest' }, nonsense: { type: 'x' } } }]);
  expect([...m.keys()]).toEqual(['2027-01-01', '2027-01-03']);
  expect(isSession(m.get('2027-01-01')!.workout)).toBe(true);
  expect(isSession(m.get('2027-01-03')!.workout)).toBe(false);
});
