// Drives the LIVE control room end to end through the real buttons and records what it sees.
//   npm run dev            (in another shell; /api must reach the real pipeline with Qwen4 online)
//   node scripts/live-drive.mjs
// It presses Reset, Inject Chaos, Street Fair + Demo Day, uploads the sample whiteboard photo, +40% Promo,
// Step +1 Day twice, then Reset again. Seven real runs: allow about ten minutes. Screenshots go to screenshots/live_*.png.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '..', 'screenshots');
const photo = path.resolve(here, '..', '..', 'sample_assets', 'whiteboard_delay.jpg');
const base = process.env.BASE ?? 'http://127.0.0.1:5173';
const RUN_LIMIT = 240_000;
const t00 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t00) / 1000).toFixed(0).padStart(4)}s]`, ...a);

let browser;
for (const opts of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) {
  try { browser = await chromium.launch(opts); break; } catch { /* next */ }
}
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => log('PAGE ERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') log('console error', m.text()); });

const T = (id) => `[data-testid="${id}"]`;
const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const maybe = async (sel) => ((await page.locator(sel).count()) ? text(sel) : null);
const api = (url) => page.evaluate((u) => fetch(u).then((r) => r.json()), url);
const walls = {};

async function audit(name) {
  const r = await page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll('button, article, section, header, footer, li, p, h2, h3, span, div')) {
      const cs = getComputedStyle(el);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) bad.push(`scrolls: ${el.getAttribute('data-testid') || el.className.toString().slice(0, 40)} ${el.scrollHeight}>${el.clientHeight}`);
      else if (cs.overflowY === 'hidden' && !cs.webkitLineClamp?.match(/\d/) && cs.textOverflow !== 'ellipsis' && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 0) bad.push(`clipped: ${el.getAttribute('data-testid') || el.tagName + '.' + el.className.toString().slice(0, 40)}`);
      if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) bad.push(`ellipsis: "${el.textContent.trim().slice(0, 50)}"`);
      const b = el.getBoundingClientRect();
      if (b.width > 0 && (b.right > innerWidth + 1 || b.bottom > innerHeight + 1) && !el.closest('[role=dialog]') && !el.closest('[title][class*="overflow-hidden"]')) bad.push(`off-screen: ${el.getAttribute('data-testid') || el.tagName + '.' + el.className.toString().slice(0, 40)}`);
    }
    return { h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, bad: [...new Set(bad)].slice(0, 10) };
  });
  log(`  shot ${name}: page ${r.w}x${r.h}${r.bad.length ? ' !! ' + r.bad.join(' | ') : ' (nothing clipped)'}`);
}
async function shot(name) {
  await audit(name);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
}
async function select(branch, category) {
  await page.click(T(`branch-${branch}`));
  await page.click(T(`category-${category}`));
  await page.waitForTimeout(1800);
}

// in-page sampler: twice a second, what the header and ribbon say
async function installSampler() {
  await page.evaluate(() => {
    window.__s = [];
    const q = (id) => document.querySelector(`[data-testid="${id}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
    setInterval(() => {
      window.__s.push({
        pill: q('date-pill'), last: q('last-run'),
        gpu: [...document.querySelectorAll('[data-testid="gpu-meter"]')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
        stages: Object.fromEntries(['feed', 'parse', 'guard', 'translate', 'forecast', 'brief'].map((s) => [s, q(`stage-${s}-time`)])),
        contrast: q('time-contrast'),
      });
    }, 500);
  });
}
const drain = () => page.evaluate(() => { const s = window.__s; window.__s = []; return s; });
const gpuSeen = [new Set(), new Set()];

async function run(label, trigger, during) {
  const before = await text(T('date-pill'));
  await drain();
  const t0 = Date.now();
  log(`RUN ${label}: clicking (pill was "${before}")`);
  await trigger();
  const started = await page.waitForFunction(() => /running/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? ''), null, { timeout: 45_000, polling: 100 }).then(() => true).catch(() => false);
  log(`  pill during run: "${await text(T('date-pill'))}" (run_start seen after ${((Date.now() - t0) / 1000).toFixed(1)} s)${started ? '' : '  !! never showed running'}`);
  if (during) { try { await during(); } catch (e) { log('  !! during-run step failed:', e.message.split('\n')[0]); } }
  const end = await page.waitForFunction((b) => {
    if (/The run failed/.test(document.body.innerText)) return 'error';
    const p = document.querySelector('[data-testid="date-pill"]')?.textContent ?? '';
    const l = document.querySelector('[data-testid="last-run"]')?.textContent ?? '';
    return !/running/.test(p) && p !== b && / - /.test(p) && /^Last run/.test(l) ? 'done' : false;
  }, before, { timeout: RUN_LIMIT, polling: 200 }).then((h) => h.jsonValue()).catch(() => 'stuck');
  const wall = (Date.now() - t0) / 1000;
  walls[label] = wall;
  if (end !== 'done') {
    log(`  !! run ${label} ended as ${end} after ${wall.toFixed(1)} s: ${(await maybe('[role="status"]')) ?? ''}`);
    await page.screenshot({ path: path.join(out, `live_error_${label}.png`) });
  }
  await page.waitForTimeout(1500);
  // what the samples say
  const s = await drain();
  const pills = [...new Set(s.map((x) => x.pill))];
  s.forEach((x) => x.gpu.forEach((g, i) => gpuSeen[i]?.add(g)));
  const ticks = Object.fromEntries(['feed', 'parse', 'guard', 'translate', 'forecast', 'brief'].map((st) => [st, new Set(s.map((x) => x.stages[st]).filter((v) => v && /^\d+\.\d s$/.test(v))).size]));
  const a = Object.values((await drain(), await page.evaluate(() => new Promise((r) => setTimeout(() => r(window.__s.at(-1)?.stages ?? {}), 1600)))));
  await page.waitForTimeout(1300);
  const b = Object.values(await page.evaluate(() => window.__s.at(-1)?.stages ?? {}));
  log(`  wall ${wall.toFixed(1)} s | pill texts: ${JSON.stringify(pills)}`);
  log(`  timer values seen while ticking, per stage: ${JSON.stringify(ticks)} | stopped after run: ${JSON.stringify(a) === JSON.stringify(b)} ${JSON.stringify(b)}`);
  const st = await api('/api/state');
  const lr = st.last_run;
  log(`  header: "${await text(T('last-run'))}" / "${await text(T('local-badge'))}" / api calls ${JSON.stringify(st.calls)} / contrast "${await text(T('time-contrast'))}"`);
  if (lr) {
    const headline = await maybe(T('brief-headline'));
    log(`  api: total_ms ${lr.total_ms} qwen_used ${lr.qwen_used} unverified ${JSON.stringify(lr.unverified_numbers)} count_problems ${JSON.stringify(lr.count_problems)} played_out ${JSON.stringify(lr.announced_events_played_out)} anomalies ${lr.anomalies.length} alerts ${lr.alerts.length} carried ${lr.translation_notes.filter((n) => n.carried_forward).length}/${lr.translation_notes.length}`);
    log(`  headline: "${headline}"  spelled-out numbers: ${/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.test(headline ?? '') ? 'YES !!' : 'none'}`);
    log(`  footer: "${await maybe(T('brief-footer'))}" | baseline badges on cards: ${await page.locator(T('baseline-badge')).count()} | aggregates note: "${(await text(T('aggregates-note'))).slice(0, 70)}..."`);
  }
  return end;
}

// ------------------------------------------------------------------ go
await page.goto(base + '/');
await page.waitForFunction(() => !/no date/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? 'no date'), null, { timeout: 30_000 });
await page.evaluate(() => document.fonts.ready);
await installSampler();
log('loaded; replay strip present:', await page.locator('[data-replay-status]').count(), '| services', JSON.stringify(Object.fromEntries(Object.entries((await api('/api/state')).services).map(([k, v]) => [k, v.status]))));

// 1 reset
await page.getByRole('button', { name: 'Reset', exact: true }).click();
await page.waitForFunction(() => /Day 180/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? '') && /No run yet/.test(document.querySelector('[data-testid="last-run"]')?.textContent ?? ''), null, { timeout: 30_000 });
await page.waitForTimeout(2500);
log('after reset:', await text(T('date-pill')), '/', await text(T('last-run')), '/', await text(T('local-badge')), '/ gpu', (await page.locator(T('gpu-meter')).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '));
await shot('live_01_reset_empty');

// 2 chaos
await run('chaos', () => page.getByRole('button', { name: 'Inject Chaos', exact: true }).click(), async () => {
  await page.waitForFunction(() => /[123] of 4 read/.test(document.querySelector('[aria-label="Branch inbox"]')?.textContent ?? ''), null, { timeout: 120_000, polling: 100 });
  await page.waitForTimeout(1200);
  log('  mid stage 2: inbox says', (await text('[aria-label="Branch inbox"] header')), '| parse timer', await text(T('stage-parse-time')));
  await shot('live_02_chaos_parsing');
});
log('  branch pill dots:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-testid^="branch-"]')].map((b) => `${b.textContent.trim()}:${b.querySelector('.bg-coral') ? 'red' : b.querySelector('.bg-amber') ? 'amber' : b.querySelector('.bg-steer') ? 'cyan' : '-'}`))));
await select('B02_TRAILHEAD', 'service_bay');
log('  series Trailhead/service_bay anomaly:', JSON.stringify((await api('/api/series?branch=B02_TRAILHEAD&category=service_bay')).anomaly));
await shot('live_03_chaos_trailhead_alert');
await select('B03_SUBURBIA', 'commuter_ebike');
log('  series Eastside/commuter last 2 history rows:', JSON.stringify((await api('/api/series?branch=B03_SUBURBIA&category=commuter_ebike')).history.slice(-2)));
await shot('live_04_chaos_eastside_gap');

// 3 street fair + demo day
await run('steering', () => page.getByRole('button', { name: /Street Fair/ }).click({ position: { x: 20, y: 12 } }), async () => {
  await page.waitForSelector(T('note-running'), { timeout: 150_000 });
  await page.waitForTimeout(4000);
  const t1 = await text(T('note-timer'));
  await page.waitForTimeout(1200);
  log(`  mid stage 4: note timer ${t1} then ${await text(T('note-timer'))} | feed count "${await text(T('feed-count'))}"`);
  await shot('live_05_steering_translating');
  await page.waitForSelector(`${T('translation-feed')} ${T('note-done')} li`, { timeout: 150_000 });
  await page.waitForTimeout(2500);
  log(`  statements revealed while the run is still going: ${await page.locator(`${T('translation-feed')} ${T('note-done')} li`).count()} (pill "${await text(T('date-pill'))}")`);
});
await select('B01_DOWNTOWN', 'commuter_ebike');
{
  const s = await api('/api/series?branch=B01_DOWNTOWN&category=commuter_ebike');
  log('  Downtown/commuter baseline vs steered p50:', s.baseline.map((r, i) => `${r.date.slice(5)} ${r.p50}/${s.steered?.[i]?.p50}`).join('  '), '| steering', JSON.stringify(s.steering));
}
await shot('live_06_steering_downtown');
await page.click(T('node-translate'));
await page.waitForTimeout(900);
await shot('live_07_drawer');
await page.keyboard.press('Escape');

// 4 whiteboard photo through the real file input
await run('whiteboard', async () => {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Upload Whiteboard Photo/ }).click({ position: { x: 20, y: 12 } })]);
  await chooser.setFiles(photo);
}, async () => {
  await page.waitForSelector(T('note-running'), { timeout: 150_000 });
  await page.waitForTimeout(3000);
  const carried = page.locator(`${T('translation-feed')} ${T('note-carried')}`);
  log(`  mid stage 4: step-shifted notes ${await carried.count()}, badges ${JSON.stringify(await page.locator(T('carried-badge')).allInnerTexts())}, timers inside them ${await carried.locator(T('note-timer')).count()}, statements already shown in them ${await carried.locator('li').count()} | running note timer ${await text(T('note-timer'))} | feed count "${await text(T('feed-count'))}"`);
  await shot('live_08_whiteboard_stage4');
});
await select('B02_TRAILHEAD', 'gravel_road');
{
  const s = await api('/api/series?branch=B02_TRAILHEAD&category=gravel_road');
  log('  Trailhead/gravel steered p50:', (s.steered ?? []).map((r) => r.p50).join(','), '| baseline', s.baseline.map((r) => r.p50).join(','));
  const img = await page.evaluate(() => { const i = document.querySelector('[data-testid="inbox-B02_TRAILHEAD"] img'); return i ? { src: decodeURIComponent(i.src), ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth } : null; });
  log('  inbox thumbnail:', JSON.stringify(img));
}
await shot('live_09_whiteboard_trailhead_gravel');

// 5 promo
await run('promo', () => page.getByRole('button', { name: /40% Promo/ }).click({ position: { x: 20, y: 12 } }));
await select('B01_DOWNTOWN', 'commuter_ebike');
{
  const s = await api('/api/series?branch=B01_DOWNTOWN&category=commuter_ebike');
  log('  Downtown/commuter baseline/steered p50 by day:', s.baseline.map((r, i) => `${r.date.slice(5)} ${r.p50}/${s.steered?.[i]?.p50}`).join('  '));
}
await shot('live_10_promo_downtown');

// 6 two plain days
await run('step185', () => page.getByRole('button', { name: 'Step +1 Day', exact: true }).click());
await run('step186', () => page.getByRole('button', { name: 'Step +1 Day', exact: true }).click());
await select('B01_DOWNTOWN', 'commuter_ebike');
await shot('live_11_day186');

// 7 leave the demo database clean
await page.getByRole('button', { name: 'Reset', exact: true }).click();
await page.waitForFunction(() => /Day 180/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? ''), null, { timeout: 30_000 }).catch(() => log('!! reset did not bring Day 180 back'));
await page.waitForTimeout(2000);
const fin = await api('/api/state');
log('FINAL after reset:', await text(T('date-pill')), '/ api label', fin.label, '/ last_run', fin.last_run ? fin.last_run.run_id : null, '/ calls', JSON.stringify(fin.calls));
log('GPU meter readings seen (distinct):', gpuSeen.map((s) => s.size).join(' and '), '| examples', [...gpuSeen[0]].slice(0, 4).join(' ; '), '||', [...gpuSeen[1]].slice(0, 4).join(' ; '));
log('WALL TIMES', JSON.stringify(walls));
await browser.close();
console.log('DRIVE_DONE');
