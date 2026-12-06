// The "polish" screenshots for the showcase video, from the recordings (replay mode: no backend, no model), and the
// layout check that goes with them. Every state is loaded at three sizes:
//     1920x1080 @1x     the recording target (files polish_NN_name.png)
//     1536x864  @1.25x  a 1080p display at 125% Windows scaling (..._1536.png for states 00, 01, 03 and 04)
//     1280x720  @1.5x   a 1080p display at 150% Windows scaling (..._1280.png)
// and the empty state also at 1425x823 @2x (..._1425.png), the size of an ordinary browser window on a 200% display.
// On every one of them: no page scroll, nothing outside the viewport, no two header blocks / sibling buttons / tab
// pills on top of each other, no card title touching its badge, no pipeline line cut with an ellipsis, nothing clipped
// in the timing box, every button reachable (not covered), overlays whole and on top. Prints PASS or FAIL per state per
// size and exits 1 if anything failed.
//   npm run polish                                  uses the dev server on :5173 if one answers, else starts its own
//   BASE=http://127.0.0.1:5173 npm run polish       names the server to use
//   npm run polish -- 03 04                         only the states whose name contains 03 or 04
//   VIEWS=1920,1280 npm run polish                  only these sizes (1920, 1536, 1280, 1425)
//   SWEEP=1 npm run polish                          also checks the finished screen of EVERY recording in public/fixtures
//                                                   at every size (no PNGs): worth running after new days are recorded
//   BREAK=1 OUT=some/other/folder npm run polish    proves the checks bite: it switches the fit-to-window scaling off
//                                                   before checking, so every smaller size must FAIL
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.OUT ?? path.join(root, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
const DESIGN = { w: 1920, h: 1080 };

const ALL_VIEWS = [
  { id: '1920', w: 1920, h: 1080, dsf: 1, suffix: '', saves: () => true, states: () => true },
  { id: '1536', w: 1536, h: 864, dsf: 1.25, suffix: '_1536', saves: (n) => /polish_0[0134]_/.test(n), states: () => true },
  { id: '1280', w: 1280, h: 720, dsf: 1.5, suffix: '_1280', saves: () => true, states: () => true },
  { id: '1425', w: 1425, h: 823, dsf: 2, suffix: '_1425', saves: () => true, states: (n) => n.startsWith('polish_00') },
];
const VIEWS = ALL_VIEWS.filter((v) => !process.env.VIEWS || process.env.VIEWS.split(',').includes(v.id));

async function answers(url) {
  try {
    const r = await fetch(`${url}/fixtures/index.json`, { signal: AbortSignal.timeout(2500) });
    return r.ok && (r.headers.get('content-type') ?? '').includes('json');
  } catch { return false; }
}
let server = null;
let base = process.env.BASE;
// the dev server uses strictPort, so a second one cannot take :5173: reuse the one that is there
if (!base && (await answers('http://127.0.0.1:5173'))) base = 'http://127.0.0.1:5173';
if (!base) {
  const { createServer } = await import('vite');
  server = await createServer({ root, server: { port: 5183, strictPort: false, host: '127.0.0.1' }, logLevel: 'warn' });
  await server.listen();
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}
console.log(`server: ${base}${server ? ' (started by this script)' : ' (already running, reused)'}\n`);

async function launch() {
  for (const opts of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) {
    try { return await chromium.launch(opts); } catch { /* try the next browser */ }
  }
  throw new Error('No Chromium found. Run: npx playwright install chromium');
}
const browser = await launch();

/** Runs in the page. Returns a list of plain-English problems (empty = clean). All boxes are in viewport pixels. */
function auditInPage({ W, H, expectOverlay, expectScale }) {
  const problems = [];
  const doc = document.documentElement;
  const TOL = 0.75;                // boxes that only share an edge (or a rounding sliver) do not overlap
  const R = (el) => el.getBoundingClientRect();
  const name = (el) => el.getAttribute('data-testid') || el.getAttribute('data-hblock') || el.getAttribute('data-overlay') || (el.textContent.trim().slice(0, 28) ? `"${el.textContent.trim().slice(0, 28)}"` : `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)}`);
  const visible = (el) => { const b = R(el); if (!(b.width > 0 && b.height > 0)) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const overlap = (a, b) => a.left < b.right - TOL && b.left < a.right - TOL && a.top < b.bottom - TOL && b.top < a.bottom - TOL;
  const outside = (b) => b.left < -TOL || b.top < -TOL || b.right > W + TOL || b.bottom > H + TOL;
  const inSvg = (el) => el.closest('svg') && el.tagName !== 'svg';
  const pairs = (els, what) => { for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) if (overlap(R(els[i]), R(els[j]))) problems.push(`${what}: ${name(els[i])} overlaps ${name(els[j])}`); };

  // 0. the window, and the fit-to-window scale
  if (innerWidth !== W || innerHeight !== H) problems.push(`viewport is ${innerWidth}x${innerHeight}, not ${W}x${H}`);
  const stage = document.querySelector('[data-stage]');
  const scale = stage ? Number(stage.getAttribute('data-stage-scale')) : NaN;
  if (!stage) problems.push('no stage element');
  else {
    if (Math.abs(scale - expectScale) > 0.001) problems.push(`stage scale is ${scale}, expected ${expectScale.toFixed(4)}`);
    if (scale > 1) problems.push('stage scale is above 1');
    const sb = R(stage);
    if (outside(sb)) problems.push(`the stage leaves the window: ${sb.right.toFixed(1)} x ${sb.bottom.toFixed(1)}`);
    if (sb.width < W - 1.5 || sb.height < H - 1.5) problems.push(`the stage does not fill the window: ${sb.width.toFixed(1)} x ${sb.height.toFixed(1)}`);
  }

  // 1. no scroll, in either direction
  if (doc.scrollWidth > innerWidth) problems.push(`page scrolls horizontally: scrollWidth ${doc.scrollWidth} > ${innerWidth}`);
  if (doc.scrollHeight > innerHeight) problems.push(`page scrolls vertically: scrollHeight ${doc.scrollHeight} > ${innerHeight}`);
  if (document.body.scrollWidth > innerWidth || document.body.scrollHeight > innerHeight) problems.push(`body is larger than the viewport: ${document.body.scrollWidth}x${document.body.scrollHeight}`);

  // 2. nothing that is drawn may leave the viewport (right-edge bleed, bottom-edge bleed)
  let bleed = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el) || inSvg(el)) continue;
    if (outside(R(el)) && bleed++ < 6) problems.push(`outside the viewport: ${name(el)} (right ${R(el).right.toFixed(0)}, bottom ${R(el).bottom.toFixed(0)})`);
  }
  if (bleed > 6) problems.push(`... and ${bleed - 6} more elements outside the viewport`);

  // 3. popovers, the modal and the custom-note bar: fully on screen, on top, and their own contents not cut off
  const overlays = [...document.querySelectorAll('[data-overlay]')];
  if (expectOverlay && !overlays.some((o) => o.getAttribute('data-overlay') === expectOverlay)) problems.push(`expected the "${expectOverlay}" overlay to be open`);
  if (!expectOverlay && overlays.length) problems.push(`unexpected overlay open: ${overlays.map((o) => o.getAttribute('data-overlay')).join(', ')}`);
  for (const o of overlays) {
    const b = R(o);
    const id = o.getAttribute('data-overlay');
    if (outside(b)) problems.push(`overlay "${id}" leaves the viewport: ${Math.round(b.left)},${Math.round(b.top)} to ${Math.round(b.right)},${Math.round(b.bottom)}`);
    for (const [x, y] of [[b.left + 3, b.top + 3], [b.right - 3, b.top + 3], [b.left + 3, b.bottom - 3], [b.right - 3, b.bottom - 3], [(b.left + b.right) / 2, (b.top + b.bottom) / 2]]) {
      const top = document.elementFromPoint(x, y);
      if (!top || !o.contains(top)) problems.push(`overlay "${id}" is covered or clipped at ${Math.round(x)},${Math.round(y)} by ${top ? name(top) : 'nothing'}`);
    }
    for (const el of o.querySelectorAll('*')) {
      if (!visible(el) || inSvg(el)) continue;
      const c = R(el);
      if (c.left < b.left - 1 || c.right > b.right + 1 || c.top < b.top - 1 || c.bottom > b.bottom + 1) problems.push(`inside "${id}": ${name(el)} sticks out of it`);
      const cs = getComputedStyle(el);
      if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) problems.push(`inside "${id}": text cut with an ellipsis: ${name(el)}`);
      else if ((cs.overflowX === 'hidden' || cs.overflowY === 'hidden') && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) && el.clientHeight > 0) problems.push(`inside "${id}": ${name(el)} is clipped`);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) problems.push(`inside "${id}": ${name(el)} scrolls`);
    }
  }

  // 4. the header: its blocks (brand, Stack, date, each GPU block, last run, cloud badge, each control) sit side by
  //    side inside the header, none on top of another, none past the right edge
  const header = document.querySelector('header');
  if (header) {
    const hb = R(header);
    const blocks = [...header.querySelectorAll('[data-hblock]')].filter(visible);
    if (blocks.length < 12) problems.push(`header: only ${blocks.length} of its 12 blocks are on screen`);
    for (const el of blocks) { const b = R(el); if (b.left < hb.left - TOL || b.right > hb.right + TOL || b.top < hb.top - TOL || b.bottom > hb.bottom + TOL || b.right > W + TOL) problems.push(`header: ${name(el)} leaves the header (${Math.round(b.left)}..${Math.round(b.right)} x ${Math.round(b.top)}..${Math.round(b.bottom)})`); }
    pairs(blocks, 'header');
    for (const el of header.querySelectorAll('[data-testid="last-run"], [data-testid="local-calls"], [data-testid="date-pill"], [data-testid="gpu-meter"] *')) {
      if (visible(el) && !inSvg(el) && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') problems.push(`header: text wider than its box in ${name(el)}`);
    }
    // "Last run" and the call counts: air between the two lines, and before the cloud badge
    const lr = header.querySelector('[data-testid="last-run"]'), lc = header.querySelector('[data-testid="local-calls"]'), badge = header.querySelector('[data-testid="local-badge"]');
    if (lr && lc && badge) {
      const air = (R(lc).top - R(lr).bottom) / scale;
      const gap = (R(badge).left - Math.max(R(lr).right, R(lc).right)) / scale;
      if (air < 2) problems.push(`header: only ${air.toFixed(1)} design px between "Last run" and the call counts`);
      if (gap < 10) problems.push(`header: only ${gap.toFixed(1)} design px between the call counts and the cloud badge`);
    }
  }

  // 5. buttons, links, tabs and switches: none past the right or bottom edge, no two siblings on top of each other,
  //    and (unless an overlay is meant to cover the page) each one reachable where it is drawn
  const interactive = [...document.querySelectorAll('button, a[href], input, [role="tab"], [role="switch"], [role="radio"]')].filter(visible);
  for (const el of interactive) { const b = R(el); if (b.right > W + TOL || b.bottom > H + TOL) problems.push(`${name(el)} runs past the ${b.right > W + TOL ? 'right' : 'bottom'} edge`); }
  const byParent = new Map();
  for (const el of interactive) byParent.set(el.parentElement, [...(byParent.get(el.parentElement) ?? []), el]);
  for (const group of byParent.values()) if (group.length > 1) pairs(group, 'siblings');
  const covering = overlays.length > 0 || !!document.querySelector('[role="dialog"]');
  for (const el of interactive) {
    if (covering && !el.closest('[data-overlay], [role="dialog"]')) continue;       // legitimately behind an open overlay
    const b = R(el);
    if (!el.textContent.trim() && b.width * b.height > W * H * 0.4) continue;      // a click-to-close backdrop: meant to sit behind its dialog
    const top = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
    const sameBlock = top && el.closest('[data-hblock]') && el.closest('[data-hblock]') === top.closest('[data-hblock]');
    if (!top || !(el.contains(top) || top.contains(el) || sameBlock)) problems.push(`${name(el)} is covered by ${top ? name(top) : 'nothing'}`);
  }
  pairs([...document.querySelectorAll('[role="tab"]')].filter(visible), 'tab pills');

  // 6. the chart header: legend keys and the Text Steering switch do not collide
  const sw = document.querySelector('[data-testid="steer-toggle"]');
  if (sw) {
    const row = sw.closest('div');
    const kids = [...row.children].filter(visible).map(R);
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) if (kids[i].left < kids[j].right - TOL && kids[j].left < kids[i].right - TOL) problems.push('chart header: legend and switch overlap');
    if (row.scrollWidth > row.clientWidth + 1) problems.push(`chart header: content ${row.scrollWidth} wider than the row ${row.clientWidth}`);
  }

  // 7. the pipeline strip: no line cut with an ellipsis or by its tile, and the timing box whole
  const strip = document.querySelector('[aria-label="Pipeline"]');
  if (strip) {
    for (const el of strip.querySelectorAll('*')) {
      if (!visible(el) || inSvg(el) || getComputedStyle(el).display === 'inline') continue;
      const cs = getComputedStyle(el);
      if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) problems.push(`pipeline: ellipsis on ${name(el)}`);
      else if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 1) problems.push(`pipeline: text wider than its box: ${name(el)}`);
    }
    for (const tile of strip.querySelectorAll('[data-testid^="node-"]')) if (tile.scrollHeight > tile.clientHeight + 1 || tile.scrollWidth > tile.clientWidth + 1) problems.push(`pipeline: ${name(tile)} is clipped by its tile`);
    const box = strip.querySelector('[data-testid="time-contrast"]');
    if (!box) problems.push('pipeline: the timing box is missing');
    else {
      const bb = R(box);
      if (bb.right > W + TOL) problems.push('pipeline: the timing box runs past the right edge');
      for (const el of box.querySelectorAll('*')) {
        if (!visible(el)) continue;
        const c = R(el);
        if (c.left < bb.left - TOL || c.right > bb.right + TOL || c.top < bb.top - TOL || c.bottom > bb.bottom + TOL) problems.push(`timing box: ${name(el)} is clipped`);
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') problems.push(`timing box: text wider than its box: ${name(el)}`);
      }
      for (const row of box.children) { const k = [...row.querySelectorAll(':scope > div:first-child > span')]; if (k.length === 2 && R(k[0]).right > R(k[1]).left - 2) problems.push(`timing box: label and value collide: ${name(k[0])}`); }
    }
  }

  // 8. the two summary cards: the title never touches the badge; nothing leaves the card; no cut-off subtitle
  for (const card of document.querySelectorAll('[data-testid="card-reorder"], [data-testid="card-peak"]')) {
    const cb = R(card);
    const h3 = card.querySelector('h3'), badge = card.querySelector('[data-testid="baseline-badge"]'), sub = card.querySelector('h3 + p');
    if (!badge) problems.push(`${name(card)}: the numbers-only baseline badge is missing`);
    else {
      if (!/numbers-only baseline/i.test(badge.textContent) || !/chronos-3 aggregation/i.test(badge.textContent)) problems.push(`${name(card)}: the badge no longer says "numbers-only baseline" and "Chronos-3 aggregation"`);
      for (const t of [h3, sub]) {
        if (!t) continue;
        // the words themselves, not the block they sit in (the block stretches to the badge)
        const range = document.createRange(); range.selectNodeContents(t);
        const tb = range.getBoundingClientRect(), bb = R(badge);
        const sameRows = tb.bottom > bb.top + TOL && bb.bottom > tb.top + TOL;
        if (overlap(tb, bb) || (sameRows && (bb.left - tb.right) / scale < 8)) problems.push(`${name(card)}: ${name(t)} touches the badge`);
      }
      if (badge.scrollWidth > badge.clientWidth + 1) problems.push(`${name(card)}: badge text is cut off`);
    }
    if (sub && sub.scrollWidth > sub.clientWidth + 1) problems.push(`${name(card)}: subtitle is cut off`);
    for (const el of card.querySelectorAll('*')) {
      if (!visible(el) || inSvg(el)) continue;
      const c = R(el);
      if (c.left < cb.left - 1 || c.right > cb.right + 1 || c.top < cb.top - 1 || c.bottom > cb.bottom + 1) { problems.push(`${name(card)}: ${name(el)} sticks out of the card`); break; }
    }
  }

  // 9. the ops brief fits its panel: no scrolling inside it
  const brief = document.querySelector('[data-testid="ops-brief"] [data-tight]');
  if (brief && brief.scrollHeight > brief.clientHeight + 1) problems.push(`ops brief scrolls inside its panel: ${brief.scrollHeight} > ${brief.clientHeight}`);

  // 10. the branch inbox: no card's contents cut off, no half lines, and the stat columns keep their gap
  for (const card of document.querySelectorAll('[data-testid^="inbox-B"]')) {
    if (card.scrollHeight > card.clientHeight + 2) problems.push(`inbox: ${name(card)} is clipped (${card.scrollHeight} > ${card.clientHeight})`);
    const cb = R(card);
    for (const el of card.children) if (visible(el) && R(el).bottom > cb.bottom + TOL) { problems.push(`inbox: ${name(card)} has a line below its edge`); break; }
    for (const el of card.querySelectorAll('p')) {
      const lh = parseFloat(getComputedStyle(el).lineHeight);
      if (!visible(el) || !(lh > 0)) continue;
      const lines = el.clientHeight / lh;
      if (Math.abs(lines - Math.round(lines)) > 0.2) { problems.push(`inbox: ${name(card)} shows a cut-off line (${lines.toFixed(2)} lines)`); break; }
    }
    const cells = [...card.querySelectorAll('[data-testid="inbox-stats"] > div')];
    for (let i = 0; i + 1 < cells.length; i++) if ((R(cells[i + 1]).left - R(cells[i]).right) / scale < 10) problems.push(`inbox: stat columns of ${name(card)} are less than 10 design px apart`);
    for (const cell of cells) for (const el of cell.children) if (el.scrollWidth > el.clientWidth + 1) problems.push(`inbox: "${el.textContent.trim()}" runs out of its column`);
  }

  // 11. the custom-note bar lies over the pipeline strip only
  const bar = document.querySelector('[data-overlay="custom-note"]');
  const main = document.querySelector('main');
  if (bar && main && R(bar).bottom > R(main).top + TOL) problems.push(`the custom-note bar reaches ${(R(bar).bottom - R(main).top).toFixed(0)} px into the panels below the pipeline strip`);

  // 12. a chart tooltip, when one is showing, stays inside the chart panel
  const tip = document.querySelector('.chart-tip');
  const chart = document.querySelector('[data-testid="chart"]');
  if (tip && chart && visible(tip) && Number(getComputedStyle(tip).opacity) > 0) {
    const t = R(tip), c = R(chart);
    if (t.left < c.left - 1 || t.right > c.right + 1 || t.top < c.top - 1 || t.bottom > c.bottom + 1) problems.push('chart tooltip leaves the chart panel');
    if (tip.scrollWidth > tip.clientWidth + 1) problems.push('chart tooltip text is cut off');
  }
  return [...new Set(problems)];
}

const finished = (page) => page.waitForSelector('[data-replay-status="finished"]', { timeout: 120_000 });
const settle = (page, ms = 1800) => page.waitForTimeout(ms);
const T = (id) => `[data-testid="${id}"]`;
const need = async (page, selector, what) => ((await page.locator(selector).count()) ? [] : [`missing on screen: ${what}`]);
/** The y axis labels, as pixels: must be identical with Text Steering on and off. */
const yAxisStrip = async (page) => {
  const b = await page.locator(T('chart')).boundingBox();
  return (await page.screenshot({ clip: { x: b.x, y: b.y + b.height * 0.06, width: b.width * 0.049, height: b.height * 0.94 } })).toString('base64');
};

/** The fill chips' texts, word for word (they are the notes tested live against Qwen4). */
const FILL = {
  routine: 'Quiet close today. Swept the workshop, tidied the helmet wall and watered the plants. Nothing to report.',
  disruption: 'Heads up: the city is closing the street outside our shop for resurfacing next Monday and Tuesday. Expect far fewer walk-ins both days.',
};
const DOWNTOWN_182 = '/?replay=day182_steering&speed=20&branch=B01_DOWNTOWN&category=commuter_ebike';

/** name, url, steps(page, view) -> extra problems, options { overlay, keep(page) -> value kept per view } */
let STATES = [
  // the state before the first run: the one an ordinary browser window opens on
  ['polish_00_empty_state', '/?replay=day180_before_first_run', async (p) => {
    await finished(p); await settle(p);
    const box = (await p.locator(T('time-contrast')).innerText()).replace(/\s+/g, ' ');
    return [...(await need(p, T('inbox-stats'), 'the inbox stat columns')), ...(/not run yet/.test(box) ? [] : [`the timing box should read "not run yet": "${box}"`])];
  }],
  ['polish_01_steering_on', DOWNTOWN_182, async (p) => {
    await finished(p); await settle(p);
    return [...(await need(p, `${T('steer-toggle')}[data-on="true"]`, 'the Text Steering switch, on')), ...(await need(p, T('steer-delta'), 'the 14-day median line'))];
  }, { keep: yAxisStrip }],
  ['polish_02_steering_off', DOWNTOWN_182, async (p) => {
    await finished(p); await settle(p);
    await p.click(T('steer-toggle'));
    await settle(p, 900);                    // the fade takes 380 ms
    return need(p, `${T('steer-toggle')}[data-on="false"]`, 'the Text Steering switch, off');
  }, { keep: yAxisStrip }],
  // the merged card: one green card per prevented false alarm, and no second "event, from the data" card saying it again
  ['polish_03_false_alarm_prevented', '/?replay=day184_promo&speed=20&branch=B01_DOWNTOWN&category=service_bay', async (p) => {
    await finished(p); await settle(p);
    const card = p.locator(T('false-alarm-brief'));
    const text = (await card.count()) ? (await card.first().innerText()).replace(/\s+/g, ' ') : '';
    const twice = await p.locator(T('brief-extra-alert')).filter({ hasText: /: event,/i }).count();
    return [
      ...(await need(p, `${T('chart')}[data-false-alarm="shown"]`, 'the false-alarm badge on the chart')),
      ...(await need(p, T('false-alarm-brief'), 'the false-alarm card in the ops brief')),
      ...(/matched the steered forecast of \d+; numbers-only expected about \d+ \((floor|ceiling) \d+\)/.test(text) ? [] : [`the false-alarm card does not read as expected: "${text}"`]),
      ...(/Python, from the database/.test(text) ? [] : ['the false-alarm card lost its "Python, from the database" tag']),
      ...(twice ? [`${twice} "event, from the data" card(s) still shown beside the green card`] : []),
    ];
  }],
  ['polish_04_sovereign_ledger', '/?replay=day184_promo&speed=20&branch=B01_DOWNTOWN&category=commuter_ebike', async (p) => {
    await finished(p); await settle(p, 1200);
    await p.click(T('local-badge'));
    await p.waitForSelector(T('ledger-headline'), { timeout: 10_000 });
    await settle(p, 500);
    return need(p, T('ledger-scrim'), 'the dark scrim behind the ledger');
  }, { overlay: 'ledger' }],
  ['polish_05_stack_modal', DOWNTOWN_182, async (p) => {
    await finished(p); await settle(p, 1200);
    await p.click(T('stack-button'));
    await p.waitForSelector(T('stack-modal'));
    await settle(p, 500);
    const thesis = (await p.locator(T('stack-thesis')).count()) ? (await p.locator(T('stack-thesis')).innerText()).replace(/\s+/g, ' ').trim() : '';
    return thesis.startsWith('Two specialist open models, one deterministic harness:') ? [] : ['the thesis line under the Stack title is missing'];
  }, { overlay: 'stack' }],
  ['polish_06_custom_note_bar', DOWNTOWN_182, async (p) => {
    await finished(p); await settle(p, 1200);
    await p.click(T('custom-note-button'));
    await p.waitForSelector(T('custom-note-bar'));
    await p.click(T('note-branch-B02_TRAILHEAD'));
    // the two fill chips: exact texts, text box only (the shop stays as picked, nothing runs)
    const problems = [];
    await p.click(T('note-fill-routine'));
    if ((await p.inputValue(T('note-text'))) !== FILL.routine) problems.push('the "Routine note" chip did not fill its exact text');
    await p.click(T('note-fill-disruption'));
    if ((await p.inputValue(T('note-text'))) !== FILL.disruption) problems.push('the "New disruption" chip did not fill its exact text');
    if ((await p.locator(T('note-branch-B02_TRAILHEAD')).getAttribute('aria-checked')) !== 'true') problems.push('a fill chip changed the selected shop');
    if (await p.locator(T('note-text')).evaluate((el) => el.scrollWidth > el.clientWidth + 1)) problems.push('the filled note does not fit the text box');
    await settle(p, 500);
    // replay cannot start a run: the bar must say so and keep its button off
    return [...problems, ...(await need(p, T('note-hint'), 'the "live mode only" hint')), ...((await p.locator(T('note-run')).isDisabled()) ? [] : ['"Run Day with Note" is enabled in replay'])];
  }, { overlay: 'custom-note' }],
  // mid-run, at the hand-off: the forecast has just finished on GPU 0 and Qwen4 is writing the brief on GPU 1.
  // A recording with `telemetry` events shows both cards moving here; an older one only has the stage-boundary readings.
  ['polish_07_gpu_sparklines', '/?replay=day182_steering&speed=4', async (p) => {
    await p.waitForSelector(`${T('node-brief')}.travel`, { timeout: 120_000 });
    await p.waitForTimeout(900);
    const n = await p.locator(T('gpu-spark')).count();
    return n === 2 ? [] : [`expected 2 GPU sparklines, found ${n}`];
  }],
  // a hover on a forecast day: plain-English labels, and the pointer lands on the same day at every size
  ['polish_08_chart_tooltip', DOWNTOWN_182, async (p, view) => {
    await finished(p); await settle(p);
    const b = await p.locator(T('chart')).boundingBox();
    const scale = Math.min(1, view.w / DESIGN.w, view.h / DESIGN.h);
    // aim at the middle of one day's column (the 36th of 44: 30 days of history, 14 of forecast), so that a pointer
    // mapped correctly lands on the same day at every size and one mapped at the wrong scale does not.
    // The plot is inset 46 design px on the left and 30 on the right (ForecastChart's grid).
    const plotLeft = 46 * scale, plotWidth = b.width - (46 + 30) * scale;
    const at = { x: b.x + plotLeft + (plotWidth * 35.5) / 44, y: b.y + b.height * 0.42 };
    await p.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5);
    await p.mouse.move(at.x, at.y, { steps: 6 });
    await settle(p, 700);
    const has = (await p.locator('.chart-tip').count()) > 0;
    const tip = has ? await p.locator('.chart-tip').first().innerText() : '';
    view.tipDay = tip.split('\n')[0].trim();
    const tb = has ? await p.locator('.chart-tip').first().boundingBox() : null;
    // the tooltip sits beside the pointer: a pointer mapped at the wrong scale puts it somewhere else on the chart
    const near = tb && Math.max(tb.x - at.x, at.x - (tb.x + tb.width), 0) < 60 * scale && Math.max(tb.y - at.y, at.y - (tb.y + tb.height), 0) < 60 * scale;
    const flat = tip.replace(/\s+/g, ' ');
    return [
      ...(/expected \d+ \(p50\), likely range \d+ to \d+ \(p10-p90\)/.test(flat) ? [] : [`the tooltip does not show the plain-English labels: "${flat}"`]),
      ...(/Numbers-only baseline/.test(flat) && /Steered by the notes/.test(flat) ? [] : ['the tooltip should name both forecasts on a steered day']),
      ...(near ? [] : ['the tooltip is not beside the pointer (pointer and chart disagree about the scale)']),
    ];
  }],
];
// SWEEP=1: the finished screen of every recording, as the replay strip lists them (checked, not saved)
if (process.env.SWEEP) {
  const list = await (await fetch(`${base}/fixtures/index.json`)).json();
  for (const rec of list) {
    STATES.push([`sweep_${rec.name}`, `/?replay=${rec.name}&speed=20`, async (p) => { await finished(p); await settle(p); return []; }, { save: false }]);
  }
}
for (let i = STATES.length - 1; i >= 0; i--) if (only.length && !only.some((o) => STATES[i][0].includes(o))) STATES.splice(i, 1);

const results = [];              // { state, view, problems }
const shots = {};                // name + suffix -> png buffer (for the same-pixels comparison)
for (const view of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: view.w, height: view.h }, deviceScaleFactor: view.dsf });
  const label = `${view.w}x${view.h} @${view.dsf}x`;
  const kept = {};
  for (const [name, url, steps, opts = {}] of STATES) {
    if (!view.states(name)) continue;
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console error: ${m.text()}`); });
    let problems = [];
    try {
      await page.goto(base + url);
      await page.evaluate(() => document.fonts.ready);
      const extra = (await steps(page, view)) ?? [];
      if (process.env.BREAK) await page.addStyleTag({ content: '[data-stage]{zoom:1!important}' });
      const expectScale = Math.min(1, view.w / DESIGN.w, view.h / DESIGN.h);
      problems = [...extra, ...(await page.evaluate(auditInPage, { W: view.w, H: view.h, expectOverlay: opts.overlay ?? null, expectScale })), ...errors];
      const png = await page.screenshot();
      shots[name + view.suffix] = png;
      if (view.saves(name) && opts.save !== false) fs.writeFileSync(path.join(out, `${name}${view.suffix}.png`), png);
      if (opts.keep) kept[name] = await opts.keep(page);
    } catch (e) {
      problems.push(`could not capture: ${e.message.split('\n')[0]}`);
    }
    results.push({ state: name, view: view.id, problems });
    console.log(`${problems.length ? 'FAIL' : 'PASS'}  ${label.padEnd(18)} ${name}${problems.length ? '\n      ' + problems.join('\n      ') : ''}`);
    await page.close();
  }
  if (kept.polish_01_steering_on && kept.polish_02_steering_off) {
    const same = kept.polish_01_steering_on === kept.polish_02_steering_off;
    results.push({ state: 'y axis identical, Text Steering on vs off', view: view.id, problems: same ? [] : ['the y axis labels differ between polish_01 and polish_02'] });
    console.log(`${same ? 'PASS' : 'FAIL'}  ${label.padEnd(18)} y axis identical with Text Steering on and off (pixel compare of the axis labels)`);
  }
  await ctx.close();
}

// the pointer must land on the same day at every size
const days = VIEWS.filter((v) => v.tipDay).map((v) => [v.id, v.tipDay]);
if (days.length > 1) {
  const same = days.every(([, d]) => d === days[0][1]);
  results.push({ state: 'chart hover lands on the same day', view: 'all', views: days.map(([v]) => v), problems: same ? [] : [`the hover lands on different days: ${days.map(([v, d]) => `${v}: ${d}`).join(', ')}`] });
  console.log(`${same ? 'PASS' : 'FAIL'}  ${'all sizes'.padEnd(18)} the chart hover lands on the same day (${days.map(([v, d]) => `${v}: ${d}`).join(', ')})`);
}

// Not a pass/fail: 1280x720 at 1.5x is the same composition at the same physical size (1920x1080 device pixels) as the
// design. It is not bit-identical: boxes snap to the pixel grid a little differently and text is anti-aliased
// differently, so edges of text and lines differ while the layout does not.
const twins = ['polish_00_empty_state', 'polish_01_steering_on', 'polish_03_false_alarm_prevented'].filter((n) => shots[n] && shots[`${n}_1280`]);
if (twins.length) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 300 } });
  const page = await ctx.newPage();
  for (const n of twins) {
    const r = await page.evaluate(async ([a, b]) => {
      const load = async (src) => { const img = new Image(); img.src = `data:image/png;base64,${src}`; await img.decode(); const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0); return { w: img.width, h: img.height, d: g.getImageData(0, 0, img.width, img.height).data }; };
      const A = await load(a), B = await load(b);
      if (A.w !== B.w || A.h !== B.h) return { sizes: `${A.w}x${A.h} vs ${B.w}x${B.h}` };
      let diff = 0;
      for (let i = 0; i < A.d.length; i += 4) if (Math.abs(A.d[i] - B.d[i]) + Math.abs(A.d[i + 1] - B.d[i + 1]) + Math.abs(A.d[i + 2] - B.d[i + 2]) > 48) diff++;
      return { sizes: `${A.w}x${A.h}`, same: 100 - (diff / (A.w * A.h)) * 100 };
    }, [shots[n].toString('base64'), shots[`${n}_1280`].toString('base64')]);
    console.log(`INFO  ${n}: 1920x1080 @1x vs 1280x720 @1.5x, both ${r.sizes} physical pixels${r.same != null ? `, ${r.same.toFixed(1)}% of pixels the same (the rest are text and line edges)` : ''}`);
  }
  await ctx.close();
}

await browser.close();
if (server) await server.close();

// the table: one row per state, one column per size
const cols = VIEWS.map((v) => v.id);
const rows = [...new Set(results.map((r) => r.state))];
console.log(`\n${'state'.padEnd(46)}${cols.map((c) => c.padEnd(7)).join('')}`);
for (const s of rows) {
  const cell = (c) => { const r = results.find((x) => x.state === s && (x.view === c || (x.view === 'all' && x.views.includes(c)))); return (r ? (r.problems.length ? 'FAIL' : 'PASS') : '-').padEnd(7); };
  console.log(`${s.padEnd(46)}${cols.map(cell).join('')}`);
}
const failed = results.filter((r) => r.problems.length);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed${failed.length ? `; FAILED: ${failed.map((r) => `${r.state} @${r.view}`).join(', ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
