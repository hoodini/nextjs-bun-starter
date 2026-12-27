/**
 * bun run ui:speed — first paint, largest paint, layout shift and script weight
 * on a throttled phone (4x slower CPU, ~4G), against `ui:demo --prod`. The demo
 * database answers instantly, so real pages add the live database's own time.
 */
import { encode } from 'next-auth/jwt';
import { chromium } from 'playwright-core';
import { BASE, DEMO_SECRET } from './env';
import { DEMO_USER } from './seed';

async function main() {
  const token = await encode({ token: { name: 'Demo Runner', email: DEMO_USER, sub: 'demo' }, secret: DEMO_SECRET });
  const browser = await chromium.launch({ channel: 'chrome', timeout: 15_000 });
  for (const path of ['/coach', '/coach/plan', '/coach/trends']) {
    const runs: { fcp: number; lcp: number; cls: number; kb: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      await ctx.addCookies([{ name: 'next-auth.session-token', value: token, url: BASE }]);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 1_250_000, uploadThroughput: 500_000 });
      await page.goto(BASE + path, { waitUntil: 'load' });
      await page.waitForTimeout(2_500);
      runs.push(await page.evaluate(() => new Promise<{ fcp: number; lcp: number; cls: number; kb: number }>((done) => {
        let lcp = 0, cls = 0;
        new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { value: number })[]) cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => done({
          fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0, lcp, cls,
          kb: (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((r) => r.name.includes('.js')).reduce((a, r) => a + r.encodedBodySize, 0) / 1024,
        }), 200);
      })));
      await ctx.close();
    }
    const mid = (k: 'fcp' | 'lcp' | 'cls' | 'kb') => runs.map((r) => r[k]).sort((a, b) => a - b)[1];
    console.log(`${path.padEnd(14)} first paint ${Math.round(mid('fcp'))} ms, largest ${Math.round(mid('lcp'))} ms, layout shift ${mid('cls').toFixed(3)}, scripts ${Math.round(mid('kb'))} KB`);
  }
  await browser.close();
}
main().then(() => process.exit(0), (e) => { console.error(String(e)); process.exit(1); });
