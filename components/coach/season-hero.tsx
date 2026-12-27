'use client';

/**
 * The top of the home screen: the season as a mountain range (planned climbing
 * per week, from the season plan), where the athlete stands on it, and today's
 * session in the mountain's body. The sky follows the hour in Israel.
 */
import type { ReactNode } from 'react';
import { Flag } from 'lucide-react';
import type { SeasonRidge } from '@/lib/coach/visual-model';

const SKIES = {
  dawn: { from: '#8DB4DA', to: '#F9D9B8', ink: '#12202E' },
  day: { from: '#7FB3E6', to: '#DCEBF7', ink: '#12202E' },
  dusk: { from: '#24325F', to: '#E98A5B', ink: '#FFFFFF' },
  night: { from: '#0A1524', to: '#2C4A6B', ink: '#FFFFFF' },
} as const;
export const skyAt = (h: number): keyof typeof SKIES => (h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night');

/** With no season there is nothing measured to draw: a plain hill, no marks. */
const HILL = 'M0 100V72C18 66 30 40 48 38S78 62 100 50V100Z';

export function SeasonHero({ hour, ridge, greeting, action, children }: { hour: number; ridge: SeasonRidge | null; greeting: ReactNode; action: ReactNode; children: ReactNode }) {
  const sky = SKIES[skyAt(hour)];
  const pts = ridge?.points ?? [];
  const max = Math.max(1, ...pts.map((p) => p.climb));
  // The first and last weeks sit on the edges' inside, so the marker and flag are never cut.
  const x = (i: number) => 6 + (i / Math.max(1, pts.length - 1)) * 86;
  const y = (climb: number) => 96 - (climb / max) * 78;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(p.climb).toFixed(2)}`).join('');
  const now = ridge?.current ?? null;
  const here = now === null ? null : pts[now];
  const end = pts.at(-1);

  return (
    <section className="relative overflow-hidden -mx-4 md:mx-0 md:rounded-[26px]" style={{ background: 'var(--rc-ink)' }}>
      <div style={{ background: `linear-gradient(${sky.from}, ${sky.to})`, color: sky.ink }}>
        <div className="flex items-start justify-between gap-3 px-5 md:px-8 pt-5 md:pt-7">{greeting}{action}</div>
        <div className="relative h-[158px] md:h-[210px] mt-2">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
            <path d={pts.length ? `M0 100V${y(pts[0].climb)}L${line.slice(1)}L100 ${y(end!.climb)}V100Z` : HILL} fill="#12202E" />
          </svg>
          {pts.length > 0 && (
            <div role="img" aria-label={`Season climbing plan, ${pts.length} weeks, from ${pts[0].climb} to ${max} metres a week at its highest.${here ? ` You are in week ${now! + 1}: ${here.climb} metres planned.` : ''}`} className="absolute inset-0">
              {/* Upcoming weeks: dashed. Walked so far: the solid orange blaze. */}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
                <path d={line} fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
              {now !== null && now > 0 && (
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="rc-route absolute inset-0 w-full h-full" aria-hidden>
                  <path d={line.split('L').slice(0, now + 1).join('L')} fill="none" stroke="#FF7A2F" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>
              )}
              {here && (
                <div className="absolute" style={{ left: `${x(now!)}%`, top: `${y(here.climb)}%` }} aria-hidden>
                  <div className="rc-marker absolute" style={{ left: 0, top: 0 }}>
                    <span className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: '#fff', border: '4px solid #E8590C' }} />
                    <span className="absolute bottom-3.5 whitespace-nowrap px-2.5 py-1 rounded-[8px] text-[13px] font-semibold rc-mono"
                      style={{ transform: `translateX(-${x(now!)}%)`, background: '#fff', color: '#12202E' }}>
                      Week {now! + 1}: {here.climb} m
                    </span>
                  </div>
                </div>
              )}
              {ridge!.raceDate && (
                <Flag className="absolute w-5 h-5 -translate-y-full" style={{ left: `calc(${x(pts.length - 1)}% - 3px)`, top: `${y(end!.climb)}%`, color: sky.ink, fill: '#FF7A2F' }} aria-hidden />
              )}
            </div>
          )}
        </div>
      </div>
      <div className="px-5 md:px-8 pb-6 md:pb-8 pt-1 text-white">{children}</div>
    </section>
  );
}
