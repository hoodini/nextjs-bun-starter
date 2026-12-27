/**
 * bun run ui:check [--pages home,plan] [--sizes phone,desktop] [--out dir]
 *
 * Signs in as the demo user, opens every coach page at phone and desktop size
 * in the installed Chrome, saves a full-page screenshot, and FAILS on: page
 * errors, failed API calls, sideways scrolling, text under 11px, and phone tap
 * targets under 40px. Pages run in parallel, four at a time.
 * Runs under Node (tsx): Playwright cannot launch Chrome from Bun on Windows.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { encode } from 'next-auth/jwt';
import { chromium, type Browser } from 'playwright-core';
import { BASE, DEMO_SECRET } from './env';
import { DEMO_USER } from './seed';

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const PAGES: Record<string, string> = {
  home: '/coach', plan: '/coach/plan', trends: '/coach/trends', log: '/coach/log', review: '/coach/review', ask: '/coach/ask',
  grocky: '/coach/grocky', reports: '/coach/reports', resources: '/coach/resources', intervals: '/coach/intervals', settings: '/coach/settings',
};
/** Screens you only reach by tapping: [page, what to tap, in order]. */
const TAPS: Record<string, [string, string[]]> = {
  'plan-week': ['plan', ['button:text-is("Week")']],
  'plan-day': ['plan', ['button[aria-current="date"]']],
  'plan-season': ['plan', ['button:text-is("Season")']],
  'plan-new': ['plan', ['button:text-is("New plan")']],
  'log-run': ['log', ['main button:has-text("km"), main [role="button"]:has-text("km")']],
  'reports-open': ['reports', ['main :text("Week of")']],
  menu: ['home', ['button[aria-label="Open menu"]']],
};
const SIZES = { phone: { width: 390, height: 844 }, small: { width: 320, height: 640 }, desktop: { width: 1440, height: 900 } } as const;
const pages = (arg('pages')?.split(',') ?? [...Object.keys(PAGES), ...Object.keys(TAPS)]);
const sizes = (arg('sizes')?.split(',') ?? ['phone', 'desktop']) as (keyof typeof SIZES)[];
const out = arg('out') ?? 'ui-shots';
mkdirSync(out, { recursive: true });

async function main() {
const token = await encode({ token: { name: 'Demo Runner', email: DEMO_USER, sub: 'demo' }, secret: DEMO_SECRET });
let failed = 0;

async function check(browser: Browser, name: string, size: keyof typeof SIZES) {
  const phone = size !== 'desktop';
  const ctx = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, timezoneId: 'Asia/Jerusalem', reducedMotion: 'reduce', serviceWorkers: 'block' });
  await ctx.addCookies([{ name: 'next-auth.session-token', value: token, url: BASE }]);
  await ctx.addInitScript('globalThis.__name = (f) => f'); // esbuild helper that page.evaluate code refers to
  const page = await ctx.newPage();
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`page error: ${e.message.slice(0, 200)}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Service Worker registration failed/.test(m.text())) problems.push(`console: ${/hydrat/.test(m.text()) ? 'hydration mismatch: ' + (m.text().match(/^\s*[+-] .*$/gm) ?? []).slice(-4).join(' ') : m.text().slice(0, 200)}`); });
  page.on('response', (r) => { if (r.status() >= 500) problems.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  const t = Date.now();
  await page.goto(BASE + PAGES[TAPS[name]?.[0] ?? name], { waitUntil: 'load', timeout: 25_000 });
  await page.waitForFunction(() => !document.querySelector('[data-loading]'), null, { timeout: 8_000 }).catch(() => problems.push('still loading after 8 s'));
  await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});
  for (const tap of TAPS[name]?.[1] ?? []) {
    await page.locator(tap).first().click({ timeout: 5_000 }).catch(() => problems.push(`nothing to tap: ${tap}`));
    await page.waitForTimeout(500);
  }
  problems.push(...await page.evaluate((isPhone) => {
    const bad: string[] = [];
    const shown = (e: Element) => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1 && getComputedStyle(e).visibility !== 'hidden'; };
    const label = (e: Element) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 28);
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(`sideways scroll: ${document.documentElement.scrollWidth} > ${innerWidth}`);
    if (!document.querySelector('.runcoach-theme')) return [...bad, 'not signed in or the page did not render'];
    // Overflow is hidden on <body>, so also look for elements past the right edge.
    const wide = [...document.querySelectorAll('main *')].filter((e) => shown(e) && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[data-scroll-x], svg'));
    if (wide.length) bad.push(`past the right edge: "${label(wide[0])}" (+${wide.length - 1})`);
    const small = new Set<string>();
    for (const e of document.querySelectorAll('.runcoach-theme *')) {
      if (e.closest('svg') || ![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim()) || !shown(e)) continue;
      if (parseFloat(getComputedStyle(e).fontSize) < 11) small.add(label(e));
    }
    if (small.size) bad.push(`text under 11px: ${[...small].slice(0, 4).join(' | ')} (${small.size})`);
    if (isPhone) {
      const tiny = [...document.querySelectorAll('button, a[href], select, input:not([type=range]):not([type=file])')].filter((e) => shown(e) && e.getBoundingClientRect().height < 40 && !e.closest('p, li, .prose'));
      if (tiny.length) bad.push(`tap targets under 40px: ${tiny.slice(0, 4).map((e) => `"${label(e)}" ${Math.round(e.getBoundingClientRect().height)}px`).join(', ')} (${tiny.length})`);
    }
    return bad;
  }, phone));
  // Workers are blocked above, which the app logs as an error: hide Next's badge about it.
  await page.addStyleTag({ content: 'nextjs-portal{display:none}' });
  await page.screenshot({ path: join(out, `${name}-${size}.png`), fullPage: !(await page.locator('dialog[open]').count()) });
  await ctx.close();
  if (problems.length) failed++;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name} ${size} ${Date.now() - t} ms${[...new Set(problems.map((p) => p.replace(/\s+/g, ' ')))].slice(0, 8).map((p) => `\n       - ${p}`).join('')}`);
}

const browser = await chromium.launch({ channel: 'chrome', timeout: 15_000 });
const queue = pages.flatMap((p) => sizes.filter((s) => p !== 'menu' || s !== 'desktop').map((s) => [p, s] as const));
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const [p, s] = job;
    await check(browser, p, s).catch((e) => { failed++; console.log(`FAIL ${p} ${s}\n       - ${String(e).slice(0, 300)}`); });
  }
}));
await browser.close();
console.log(failed ? `${failed} page(s) with problems` : 'all pages clean');
process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(String(e)); process.exit(1); });
