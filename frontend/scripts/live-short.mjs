// Short LIVE check through the real buttons: Reset, Inject Chaos, Street Fair + Demo Day, Reset (two real runs).
//   npm run dev   (in another shell)   then   node scripts/live-short.mjs
// Writes screenshots/final_0*.png and logs what the inbox, brief and header showed.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
const base = process.env.BASE ?? 'http://127.0.0.1:5173';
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
const text = async (sel) => ((await page.locator(sel).count()) ? (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim() : null);
const api = (url) => page.evaluate((u) => fetch(u).then((r) => r.json()), url);

async function shot(name) {
  const r = await page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll('button, article, section, header, footer, li, p, h2, h3, span, div')) {
      const cs = getComputedStyle(el);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) bad.push(`scrolls: ${el.getAttribute('data-testid') || el.className.toString().slice(0, 40)} ${el.scrollHeight}>${el.clientHeight}`);
      if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) bad.push(`ellipsis: "${el.textContent.trim().slice(0, 50)}"`);
      const b = el.getBoundingClientRect();
      if (b.width > 0 && (b.right > innerWidth + 1 || b.bottom > innerHeight + 1) && !el.closest('[role=dialog]') && !el.closest('[title][class*="overflow-hidden"]')) bad.push(`off-screen: ${el.getAttribute('data-testid') || el.tagName + '.' + el.className.toString().slice(0, 40)}`);
    }
    // header blocks must not run into each other
    const kids = [...document.querySelector('header').children].map((e) => e.getBoundingClientRect());
    for (let i = 1; i < kids.length; i++) if (kids[i].left < kids[i - 1].right - 1) bad.push(`header blocks ${i - 1} and ${i} overlap by ${Math.round(kids[i - 1].right - kids[i].left)}px`);
    return { h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, bad: [...new Set(bad)].slice(0, 10) };
  });
  log(`  shot ${name}: page ${r.w}x${r.h}${r.bad.length ? ' !! ' + r.bad.join(' | ') : ' (nothing clipped)'}`);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
}
async function reset() {
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.waitForFunction(() => /Day 180/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? '') && /No run yet/.test(document.querySelector('[data-testid="last-run"]')?.textContent ?? ''), null, { timeout: 30_000 });
  await page.waitForTimeout(1500);
}
async function run(label, trigger, during) {
  const before = await text(T('date-pill'));
  const t0 = Date.now();
  await trigger();
  if (during) { try { await during(); } catch (e) { log('  !! during-run step failed:', e.message.split('\n')[0]); } }
  const end = await page.waitForFunction((b) => {
    if (/The run failed/.test(document.body.innerText)) return 'error';
    const p = document.querySelector('[data-testid="date-pill"]')?.textContent ?? '';
    return !/running/.test(p) && p !== b && / - /.test(p) && /^Last run/.test(document.querySelector('[data-testid="last-run"]')?.textContent ?? '') ? 'done' : false;
  }, before, { timeout: 240_000, polling: 200 }).then((h) => h.jsonValue()).catch(() => 'stuck');
  const wall = (Date.now() - t0) / 1000;
  await page.waitForTimeout(1800);
  const st = await api('/api/state');
  const lr = st.last_run;
  log(`RUN ${label}: ${end} in ${wall.toFixed(1)} s wall (total_ms ${lr?.total_ms}) | ${await text(T('date-pill'))} | "${await text(T('last-run'))}" / "${await text(T('local-calls'))}" / "${await text(T('local-badge'))}" | api calls ${JSON.stringify(st.calls)} local_calls ${JSON.stringify(lr?.local_calls)}`);
  if (end !== 'done') { log('  toast:', await text('[role="status"]')); await page.screenshot({ path: path.join(out, `final_error_${label}.png`) }); }
  if (lr?.brief) {
    log(`  facts tag+line: "${await text(T('brief-facts'))}"`);
    log(`  commentary: "${await text(T('brief-commentary'))}"`);
    log(`  api brief keys ${Object.keys(lr.brief).join(',')} | alerts_written_by ${lr.brief.alerts_written_by} | brief.alerts ${lr.brief.alerts.length} vs last_run alerts ${lr.alerts.length} + anomalies ${lr.anomalies.length} | banners on screen ${await page.locator(`${T('ops-brief')} [class*="border-l-"]`).count()} | action branch ids ${lr.brief.actions.map((a) => a.branch_id).join(' ')} | removed ${JSON.stringify(lr.brief.alerts_removed_by_python ?? null)}`);
    log(`  footer "${await text(T('brief-footer'))}" | unverified ${JSON.stringify(lr.unverified_numbers)} count_problems ${JSON.stringify(lr.count_problems)} | brief fit level ${await page.locator('[data-tight]').getAttribute('data-tight')}`);
  }
  return end;
}

await page.goto(base + '/');
await page.waitForFunction(() => !/no date/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? 'no date'), null, { timeout: 30_000 });
await page.evaluate(() => document.fonts.ready);
await reset();
log('after reset:', await text(T('date-pill')), '/', await text(T('last-run')));

await run('chaos', () => page.getByRole('button', { name: 'Inject Chaos', exact: true }).click(), async () => {
  await page.waitForSelector(T('received'), { timeout: 60_000 });
  const first = { received: await page.locator(T('received')).count(), read: await text('[aria-label="Branch inbox"] header'), parse: await text(T('stage-parse-time')) };
  await page.waitForTimeout(700);
  log(`  feed event landed: ${first.received} cards "received", header "${first.read}", parse timer ${first.parse} | Downtown card: "${(await text(T('inbox-B01_DOWNTOWN')))?.slice(0, 150)}"`);
  log(`  Eastside card (typed message, not read yet): "${(await text(T('inbox-B03_SUBURBIA')))?.slice(0, 190)}"`);
  await shot('final_01_chaos_feed_stage1');
});
await page.click(T('branch-B02_TRAILHEAD'));
await page.click(T('category-service_bay'));
await page.waitForTimeout(1800);
await shot('final_02_chaos_done');

await run('steering', () => page.getByRole('button', { name: /Street Fair/ }).click({ position: { x: 20, y: 12 } }));
await page.click(T('branch-B01_DOWNTOWN'));
await page.click(T('category-commuter_ebike'));
await page.waitForTimeout(1800);
await shot('final_03_steering_done_downtown');

await reset();
const fin = await api('/api/state');
log('FINAL after reset:', await text(T('date-pill')), '/ api', fin.label, '/ last_run', fin.last_run ? fin.last_run.run_id : null, '/ calls', JSON.stringify(fin.calls));
await browser.close();
console.log('SHORT_DONE');
