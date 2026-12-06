// Takes the 1920x1080 review screenshots from the recordings (replay mode), with no backend needed.
//   npm run shots            starts its own Vite dev server on a spare port
//   BASE=http://127.0.0.1:5173 npm run shots     uses a server that is already running
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'screenshots');
const only = process.argv.slice(2);

let server = null;
let base = process.env.BASE;
if (!base) {
  server = await createServer({ root, server: { port: 5183, strictPort: false, host: '127.0.0.1' }, logLevel: 'warn' });
  await server.listen();
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}

async function launch() {
  for (const opts of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) {
    try { return await chromium.launch(opts); } catch { /* try the next browser */ }
  }
  throw new Error('No Chromium found. Run: npx playwright install chromium');
}
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

/** Reports anything taller than the viewport or clipped inside a card. */
async function audit(page, name) {
  const r = await page.evaluate(() => {
    const doc = document.documentElement;
    const clipped = [];
    for (const el of document.querySelectorAll('button, article, section, header, footer, li, p, h2, h3, span, div')) {
      const cs = getComputedStyle(el);
      if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') {
        if (el.scrollHeight > el.clientHeight + 1) clipped.push(`scrolls: ${el.getAttribute('data-testid') || el.className.toString().slice(0, 50)} ${el.scrollHeight}>${el.clientHeight}`);
      } else if (cs.overflowY === 'hidden' && !cs.webkitLineClamp?.match(/\d/) && cs.textOverflow !== 'ellipsis' && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 0) {
        clipped.push(`clipped: ${el.getAttribute('data-testid') || el.tagName + '.' + el.className.toString().slice(0, 50)} ${el.scrollHeight}>${el.clientHeight}`);
      }
      if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) clipped.push(`ellipsis: "${el.textContent.trim().slice(0, 40)}"`);
      const b = el.getBoundingClientRect();
      if (b.width > 0 && (b.right > innerWidth + 1 || b.bottom > innerHeight + 1) && !el.closest('[role=dialog]') && !el.closest('[title][class*="overflow-hidden"]')) clipped.push(`off-screen: ${el.getAttribute('data-testid') || el.tagName + '.' + el.className.toString().slice(0, 40)}`);
    }
    return { scrollH: doc.scrollHeight, scrollW: doc.scrollWidth, clipped: [...new Set(clipped)].slice(0, 16) };
  });
  console.log(`${name}: page ${r.scrollW}x${r.scrollH}${r.clipped.length ? '\n   ' + r.clipped.join('\n   ') : '  (nothing clipped)'}`);
}

async function shot(name, url, steps) {
  if (only.length && !only.some((o) => name.includes(o))) return;
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`${name}: PAGE ERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') console.log(`${name}: console error ${m.text()}`); });
  await page.goto(base + url);
  await page.evaluate(() => document.fonts.ready);
  await steps(page);
  await audit(page, name);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  await page.close();
}
const finished = (page) => page.waitForSelector('[data-replay-status="finished"]', { timeout: 120_000 });
const settle = (page, ms = 1800) => page.waitForTimeout(ms);

await shot('a_empty_state', '/?replay=day180_before_first_run', async (p) => { await finished(p); await settle(p); });
await shot('b_day182_mid_translation', '/?replay=day182_steering&speed=4', async (p) => {
  await p.waitForSelector('[data-testid="note-running"]', { timeout: 60_000 });
  await p.waitForTimeout(8200);          // the second note is being translated, the first one's statements are in
});
await shot('c_day182_downtown_ebikes', '/?replay=day182_steering&speed=20&branch=B01_DOWNTOWN&category=commuter_ebike', async (p) => { await finished(p); await settle(p); });
await shot('d_day183_trailhead_gravel', '/?replay=day183_whiteboard&speed=20&branch=B02_TRAILHEAD&category=gravel_road', async (p) => { await finished(p); await settle(p); });
await shot('e_node4_drawer', '/?replay=day183_whiteboard&speed=20&branch=B02_TRAILHEAD&category=gravel_road', async (p) => {
  await finished(p); await settle(p, 800);
  await p.click('[data-testid="node-translate"]');
  await settle(p, 900);
});
// second review pass: running date pill, step-shifted notes
await shot('p2_a_empty_state', '/?replay=day180_before_first_run', async (p) => { await finished(p); await settle(p); });
await shot('p2_b_running_date_pill', '/?replay=day181_chaos&speed=4', async (p) => { await p.waitForSelector('[data-replay-status="playing"]'); await p.waitForTimeout(3300); });
await shot('p2_c_stage4_step_shifted', `/?replay=${process.env.CARRIED ?? 'day183_whiteboard'}&speed=4`, async (p) => {
  await p.waitForSelector('[data-testid="note-carried"]', { timeout: 60_000 });
  await p.waitForSelector('[data-testid="note-running"]', { timeout: 60_000 });
  await p.waitForTimeout(1500);
});
await shot('p2_d_drawer_step_shifted', `/?replay=${process.env.CARRIED ?? 'day183_whiteboard'}&speed=20&branch=B02_TRAILHEAD&category=gravel_road`, async (p) => {
  await finished(p); await settle(p, 800);
  await p.click('[data-testid="node-translate"]');
  await settle(p, 900);
});
// extra views, not in the required five
await shot('x_day181_chaos_trailhead', '/?replay=day181_chaos&speed=20&branch=B02_TRAILHEAD&category=commuter_ebike', async (p) => { await finished(p); await settle(p); });
await shot('x_day181_chaos_eastside_gap', '/?replay=day181_chaos&speed=20&branch=B03_SUBURBIA&category=commuter_ebike', async (p) => { await finished(p); await settle(p); });
await shot('x_day181_chaos_mid_parse', '/?replay=day181_chaos&speed=4', async (p) => { await p.waitForSelector('[data-replay-status="playing"]'); await p.waitForTimeout(3300); });
await shot('x_day184_promo_downtown', '/?replay=day184_promo&speed=20&branch=B01_DOWNTOWN&category=commuter_ebike', async (p) => { await finished(p); await settle(p); });
await shot('x_day183_service_bay', '/?replay=day183_whiteboard&speed=20&branch=B01_DOWNTOWN&category=service_bay', async (p) => { await finished(p); await settle(p); });
await shot('x_day185_normal_downtown', '/?replay=day185_normal&speed=20&branch=B01_DOWNTOWN&category=commuter_ebike', async (p) => { await finished(p); await settle(p); });
await shot('x_day186_normal_drawer', '/?replay=day186_normal&speed=20&branch=B02_TRAILHEAD&category=gravel_road', async (p) => { await finished(p); await settle(p, 800); await p.click('[data-testid="node-translate"]'); await settle(p, 900); });
await shot('x_day184_mid_brief', '/?replay=day184_promo&speed=4', async (p) => { await p.waitForSelector('[data-replay-status="playing"]'); await p.waitForTimeout(21500); });

await browser.close();
if (server) await server.close();
