// LIVE pass for the polish work: drives the real control room through the real buttons with Qwen4 and Chronos-3 online.
//   node scripts/live-polish.mjs        (dev server on :5173, API on :8000, Qwen4 on :8081, Chronos-3 on :8082)
// Sequence: Reset, Inject Chaos, Street Fair + Demo Day, whiteboard upload, +40% Promo (day 184), then two Custom Note
// days typed through the bar (a routine note that should be ignored, then a new disruption), the Sovereign Ledger, Reset.
// Six real runs, about six minutes. Screenshots: screenshots/livep_*.png. Prints what the API says after each run.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '..', 'screenshots');
const photo = path.resolve(here, '..', '..', 'sample_assets', 'whiteboard_delay.jpg');
const base = process.env.BASE ?? 'http://127.0.0.1:5173';
const RUN_LIMIT = 300_000;
const t00 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t00) / 1000).toFixed(0).padStart(4)}s]`, ...a);
const problems = [];
const bad = (m) => { problems.push(m); log('  !!', m); };

let browser;
for (const opts of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) {
  try { browser = await chromium.launch(opts); break; } catch { /* next */ }
}
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => bad('PAGE ERROR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') log('console error', m.text().slice(0, 200)); });

const T = (id) => `[data-testid="${id}"]`;
const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const api = (url) => page.evaluate((u) => fetch(u).then((r) => r.json()), url);
const body = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));

async function shot(name) {
  const r = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, ih: innerHeight, iw: innerWidth }));
  if (r.h > r.ih || r.w > r.iw) bad(`${name}: page ${r.w}x${r.h} is larger than the ${r.iw}x${r.ih} viewport`);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  log(`  shot ${name} (page ${r.w}x${r.h})`);
}
async function select(branch, category) {
  await page.click(T(`branch-${branch}`));
  await page.click(T(`category-${category}`));
  await page.waitForTimeout(1800);
}
async function run(label, trigger) {
  const before = await text(T('date-pill'));
  const t0 = Date.now();
  log(`RUN ${label}: starting (pill "${before}")`);
  await trigger();
  const started = await page.waitForFunction(() => /running/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? ''), null, { timeout: 45_000, polling: 100 }).then(() => true).catch(() => false);
  if (!started) bad(`${label}: the date pill never showed "running"`);
  const end = await page.waitForFunction((b) => {
    if (/The run failed/.test(document.body.innerText)) return 'error';
    const p = document.querySelector('[data-testid="date-pill"]')?.textContent ?? '';
    const l = document.querySelector('[data-testid="last-run"]')?.textContent ?? '';
    return !/running/.test(p) && p !== b && / - /.test(p) && /^Last run/.test(l) ? 'done' : false;
  }, before, { timeout: RUN_LIMIT, polling: 200 }).then((h) => h.jsonValue()).catch(() => 'stuck');
  const wall = (Date.now() - t0) / 1000;
  if (end !== 'done') { bad(`${label}: run ended as ${end} after ${wall.toFixed(1)} s`); await page.screenshot({ path: path.join(out, `livep_error_${label}.png`) }); }
  await page.waitForTimeout(1500);
  const lr = (await api('/api/state')).last_run ?? {};
  const over = Object.entries(lr.staffing ?? {}).filter(([, v]) => v.over_capacity).map(([k]) => k);
  const staffed = (lr.brief?.actions ?? []).filter((a) => over.includes(a.branch_id) && /mechanic|staff|capacity|work order/i.test(a.text)).map((a) => a.branch_id);
  log(`  ${label}: wall ${wall.toFixed(1)} s | api total ${lr.total_ms} ms preset ${lr.preset} qwen_used ${lr.qwen_used} | pill "${await text(T('date-pill'))}" | header "${await text(T('last-run'))}"`);
  log(`  anomalies ${JSON.stringify((lr.anomalies ?? []).map((a) => [a.branch_id, a.category, a.actual, a.flag]))} | false alarms prevented ${JSON.stringify((lr.false_alarms_prevented ?? []).map((a) => [a.branch_id, a.category, a.actual, a.steered_p50, a.numbers_only_p05]))}`);
  log(`  brief: count_problems ${JSON.stringify(lr.count_problems)} unverified ${JSON.stringify(lr.unverified_numbers)} | over capacity ${JSON.stringify(over)} staffing action for ${JSON.stringify(staffed)} written by ${lr.brief?.staffing_action_written_by ?? 'qwen4'}`);
  if ((lr.count_problems ?? []).length || (lr.unverified_numbers ?? []).length) bad(`${label}: brief has count problems or unverified numbers`);
  if (over.length && !staffed.length) bad(`${label}: a shop is over capacity and no action is a staffing action`);
  if (lr.qwen_used === false) bad(`${label}: Qwen4 was offline for this run`);
  return lr;
}
async function customNote(label, branch, fill) {
  await page.click(T('custom-note-button'));
  await page.waitForSelector(T('custom-note-bar'), { timeout: 5000 });
  await page.click(T(`note-branch-${branch}`));
  await page.click(T(`note-fill-${fill}`));
  await page.waitForTimeout(600);
  const typed = await page.locator(T('note-text')).inputValue();
  log(`  bar open: shop ${branch}, text "${typed}"`);
  await shot(`livep_${label}_bar`);
  const lr = await run(label, () => page.click(T('note-run')));
  const barGone = (await page.locator(T('custom-note-bar')).count()) === 0;
  if (!barGone) bad(`${label}: the Custom Note bar is still open after the run started`);
  const m = (lr.feed ?? []).find((x) => x.branch_id === branch) ?? {};
  const st = (lr.statements ?? {})[branch] ?? [];
  log(`  ${label}: custom_note ${JSON.stringify(lr.custom_note)} | parsed event_detected ${m.parsed?.event_detected} dates ${m.parsed?.event_start_date}..${m.parsed?.event_end_date} | statements for ${branch}: ${st.length} | translate stage ${JSON.stringify({ notes: lr.stages?.translate?.notes, llm_calls: lr.stages?.translate?.llm_calls, cached: lr.stages?.translate?.cached })}`);
  if (lr.preset !== 'custom' || lr.custom_note?.text !== typed) bad(`${label}: the run does not carry the typed note`);
  return { lr, m, st };
}

// ------------------------------------------------------------------ go
await page.goto(base + '/');
await page.waitForFunction(() => !/no date/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? 'no date'), null, { timeout: 30_000 });
await page.evaluate(() => document.fonts.ready);
const svc = (await api('/api/state')).services;
log('loaded | services', JSON.stringify(Object.fromEntries(Object.entries(svc).map(([k, v]) => [k, v.status]))));
if (svc.qwen4.status !== 'ok') { console.log('Qwen4 is not online; stopping.'); await browser.close(); process.exit(2); }

await page.getByRole('button', { name: 'Reset', exact: true }).click();
await page.waitForFunction(() => /Day 180/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? ''), null, { timeout: 30_000 });
await page.waitForTimeout(2500);
await shot('livep_01_reset_empty');

await run('chaos', () => page.getByRole('button', { name: 'Inject Chaos', exact: true }).click());
await select('B02_TRAILHEAD', 'service_bay');
await shot('livep_02_chaos_trailhead');

const steer = await run('steering', () => page.getByRole('button', { name: /Street Fair/ }).click({ position: { x: 20, y: 12 } }));
log('  Downtown note as sent:', JSON.stringify((steer.feed ?? []).find((x) => x.branch_id === 'B01_DOWNTOWN')?.note));
log('  Downtown statements:', JSON.stringify(((steer.statements ?? {}).B01_DOWNTOWN ?? []).map((s) => [s.variate, s.episodes, (s.sentence.match(/with a height.*$/) ?? [''])[0]])));
await select('B01_DOWNTOWN', 'commuter_ebike');
{
  const s = await api('/api/series?branch=B01_DOWNTOWN&category=commuter_ebike');
  log('  Downtown e-bikes baseline/steered p50:', s.baseline.slice(0, 7).map((r, i) => `${r.date.slice(5)} ${r.p50}/${s.steered?.[i]?.p50}`).join('  '));
}
if (!(await page.locator(T('steer-toggle')).count())) bad('steering: no Text Steering toggle on Downtown e-bikes');
await shot('livep_03_steering_on');
await page.click(T('steer-toggle'));
await page.waitForTimeout(900);
log('  toggle now', await page.locator(T('steer-toggle')).getAttribute('data-on'));
await shot('livep_04_steering_off');
await page.click(T('steer-toggle'));
await page.waitForTimeout(900);

await run('whiteboard', async () => {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Upload Whiteboard Photo/ }).click({ position: { x: 20, y: 12 } })]);
  await chooser.setFiles(photo);
});
await select('B02_TRAILHEAD', 'gravel_road');
{
  const s = await api('/api/series?branch=B02_TRAILHEAD&category=gravel_road');
  log('  Trailhead gravel steered p50:', (s.steered ?? []).map((r) => r.p50).join(','));
}
await shot('livep_05_whiteboard_trailhead_gravel');

const d184 = await run('promo_day184', () => page.getByRole('button', { name: /40% Promo/ }).click({ position: { x: 20, y: 12 } }));
await select('B01_DOWNTOWN', 'service_bay');
{
  const fa = (d184.false_alarms_prevented ?? []).filter((a) => a.branch_id === 'B01_DOWNTOWN');
  const onScreen = /False alarm prevented/.test(await body());
  log(`  day 184: Downtown anomalies ${(d184.anomalies ?? []).filter((a) => a.branch_id === 'B01_DOWNTOWN').length}, prevented false alarms ${fa.length}, "False alarm prevented" on screen: ${onScreen}`);
  if (fa.length && !onScreen) bad('day 184: the API reports a prevented false alarm but the screen does not show it');
  if (!fa.length) log('  NOTE: this live take has no prevented false alarm on day 184 (the beat depends on the take)');
}
await shot('livep_06_day184_downtown_service_bay');

// Custom Note: routine (should be ignored), typed for Eastside (the hand-typed closeout shop)
{
  const { m, st } = await customNote('07_custom_routine', 'B03_SUBURBIA', 'routine');
  if (m.parsed?.event_detected) bad('routine note: the parser reported an event');
  if (st.length) bad('routine note: statements were produced for the shop');
  if (m.status && !/ACCEPTED/.test(m.status)) bad(`routine note: Eastside message status is ${m.status} (its typed figures should still be accepted)`);
  log(`  Eastside message status ${m.status}, numbers from ${m.numbers_source}`);
  await select('B03_SUBURBIA', 'commuter_ebike');
  await shot('livep_07_custom_routine_done');
}
// Custom Note: new disruption, typed for Harbor
{
  const { m, st } = await customNote('08_custom_disruption', 'B04_COASTAL', 'disruption');
  if (!m.parsed?.event_detected) bad('disruption note: no event detected');
  if (!st.length) bad('disruption note: no statements for Harbor');
  await select('B04_COASTAL', 'commuter_ebike');
  const s = await api('/api/series?branch=B04_COASTAL&category=commuter_ebike');
  log('  Harbor e-bikes baseline/steered p50:', s.baseline.slice(0, 6).map((r, i) => `${r.date.slice(5)} ${r.p50}/${s.steered?.[i]?.p50}`).join('  '));
  if (!(await page.locator(T('steer-toggle')).count())) bad('disruption note: no Text Steering toggle on Harbor e-bikes');
  await shot('livep_08_custom_disruption_harbor');
}
// Sovereign Ledger, live numbers
await page.click(T('local-badge'));
await page.waitForSelector(T('ledger-popover'), { timeout: 5000 });
await page.waitForTimeout(1200);
log('  ledger on screen:', (await text(T('ledger-popover'))).slice(0, 700));
log('  ledger from API:', JSON.stringify(await api('/api/ledger')).slice(0, 700));
await shot('livep_09_ledger_live');
await page.keyboard.press('Escape');

await page.getByRole('button', { name: 'Reset', exact: true }).click();
await page.waitForFunction(() => /Day 180/.test(document.querySelector('[data-testid="date-pill"]')?.textContent ?? ''), null, { timeout: 30_000 }).catch(() => bad('reset did not bring Day 180 back'));
await page.waitForTimeout(1500);
log('FINAL after reset:', await text(T('date-pill')));
log(problems.length ? `PROBLEMS (${problems.length}): ` + problems.join(' || ') : 'NO PROBLEMS FOUND');
await browser.close();
console.log('LIVE_POLISH_DONE');
