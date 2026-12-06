// Builds ..\media_pack\: six silent 1920x1080 clips for the ~60-second showcase video, four hero stills, a rough cut
// and a shot sheet. Every app clip is a REPLAY of a recorded real run in capture mode (?capture=1), which carries the
// on-screen "Recorded live run" pill; nothing here starts a pipeline run, posts to the API or touches a GPU.
//
//   npm run media                    the whole pack, from the recordings now in ..\fixtures (copied first, as npm run dev does)
//   MEDIA_ONLY=03,05 npm run media   only these clips (no rough cut or shot sheet unless all six are made)
//   MEDIA_SPEED=1.5 npm run media    every replay 1.5 times faster than planned (the pill shows the real speed)
//   BASE=http://host:port            the dev server to use (default: :5173 if it answers, else one is started)
//   MEDIA_OUT=some\\folder           write the pack somewhere else (for trying things out)
//
// How a clip is recorded: the page is driven through `window.__capture` (hold, start, pause, resume, open another day),
// the frames come from the browser's own screencast (lossless PNG, each with its timestamp) and the installed ffmpeg
// turns them into H.264. Each clip starts and ends on a still, fully rendered frame, held for 1.5 s.
// Every clip ASSERTS what it claims to show, from the recording and on the page, before it holds on it. If an
// assertion fails the script stops with a message naming the clip and the missing thing, and makes no clip for it.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = path.resolve(root, '..');
const pack = process.env.MEDIA_OUT ? path.resolve(process.env.MEDIA_OUT) : path.join(project, 'media_pack');
const dirs = { raw: path.join(pack, 'raw'), stills: path.join(pack, 'stills'), qc: path.join(pack, 'qc'), work: path.join(pack, '_work') };
// the recordings as the dev server serves them (MEDIA_FIXTURES is only for testing against another server's copy)
const fixturesDir = process.env.MEDIA_FIXTURES ? path.resolve(process.env.MEDIA_FIXTURES) : path.join(root, 'public', 'fixtures');

const W = 1920, H = 1080, FPS = 30;
const PAD = 1.5;                 // still padding at the start and at the end of every clip, seconds
const XFADE = 0.3;               // crossfade between clips in the rough cut
const ROUGH_PAD = 0.3;           // how much of each clip's padding the rough cut keeps (the crossfade uses it up)
const SPEED = Number(process.env.MEDIA_SPEED) > 0 ? Number(process.env.MEDIA_SPEED) : 1;
const ONLY = (process.env.MEDIA_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const INK = '#0B1120';           // the app's background

// ------------------------------------------------------------------ small tools
class Stop extends Error { constructor(clip, what) { super(`${clip}: ${what}`); this.clip = clip; this.what = what; } }
const stop = (clip, what) => { throw new Stop(clip, what); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = (p) => p.replace(/\\/g, '/');
const sec = (s) => `${s.toFixed(1)} s`;
const tc = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

function ffmpeg(args, what) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error(`ffmpeg could not be started (${r.error.message}). It has to be on PATH.`);
  if (r.status !== 0) throw new Error(`ffmpeg failed while ${what}:\n${r.stderr.slice(-1500)}`);
  return r;
}
function probe(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffprobe failed on ${file}: ${r.stderr}`);
  const j = JSON.parse(r.stdout);
  const v = j.streams.find((s) => s.codec_type === 'video');
  return { width: v.width, height: v.height, fps: v.r_frame_rate, avgFps: v.avg_frame_rate, pix: v.pix_fmt, codec: v.codec_name, frames: Number(v.nb_frames), duration: Number(j.format.duration), audio: j.streams.filter((s) => s.codec_type === 'audio').length, bytes: Number(j.format.size) };
}
/** Structural similarity (0..1) of two same-size pictures, from ffmpeg's ssim filter. */
function ssim(a, b) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', a, '-i', b, '-lavfi', '[0:v]scale=1920:1080,format=gray[a];[1:v]scale=1920:1080,format=gray[b];[a][b]ssim', '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /All:([\d.]+)/.exec(r.stderr);
  return m ? Number(m[1]) : NaN;
}
// PNG (full-range RGB) to broadcast-range BT.709 4:2:0, tagged as such, so players and editors show the app's colours
const TO_YUV = `scale=${W}:${H}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`;
const X264 = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an'];

// ------------------------------------------------------------------ the recordings (read, never assumed)
const index = readJSON(path.join(fixturesDir, 'index.json'));
const recs = Object.fromEntries(index.map((x) => [x.name, readJSON(path.join(fixturesDir, `${x.name}.json`))]));
const byPreset = (preset, clip) => index.find((x) => x.preset === preset)?.name ?? stop(clip, `no recording with preset "${preset}" in fixtures (found: ${index.map((x) => `${x.name}=${x.preset}`).join(', ')})`);
const dayLabel = (name) => (recs[name].state.label ?? name).split(' - ')[0];
const lastRun = (name) => recs[name].state.last_run;
const runSeconds = (name) => ((recs[name].events ?? []).at(-1)?.dt_ms ?? 0) / 1000;
const anyState = Object.values(recs)[0].state;
const branch = (word, clip) => anyState.branches.find((b) => b.name.toLowerCase().startsWith(word.toLowerCase())) ?? stop(clip, `no shop whose name starts with "${word}"`);
const category = (re, clip) => anyState.categories.find((c) => re.test(c.label)) ?? stop(clip, `no category matching ${re}`);
const shop = (id) => anyState.branches.find((b) => b.branch_id === id)?.name.split(' ')[0] ?? id;
const cat = (id) => anyState.categories.find((c) => c.id === id)?.label ?? id;
const falseAlarmsOf = (run) => (run?.false_alarms_prevented ?? (run?.announced_events_played_out ?? []).map((p) => ({ ...p, steered_p50: p.steered_forecast_p50 })));

// ------------------------------------------------------------------ server and browser
async function answers(url) {
  try {
    const r = await fetch(`${url}/fixtures/index.json`, { signal: AbortSignal.timeout(2500) });
    return r.ok && (r.headers.get('content-type') ?? '').includes('json');
  } catch { return false; }
}
let server = null;
let base = process.env.BASE;
if (!base && (await answers('http://127.0.0.1:5173'))) base = 'http://127.0.0.1:5173';
if (!base) {
  const { createServer } = await import('vite');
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

const T = (id) => `[data-testid="${id}"]`;
const PILL = T('recorded-pill');
const U = (name, extra = '') => `${base}/?capture=1&replay=${encodeURIComponent(name)}${extra}`;

/** One recording session: a page in capture mode, a screencast, marks on the wall clock. */
async function session(browser, clip, body) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const framesDir = path.join(dirs.work, clip.id);
  fs.mkdirSync(framesDir, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  const writes = [];
  cdp.on('Page.screencastFrame', (f) => {
    const file = path.join(framesDir, `f${String(frames.length).padStart(6, '0')}.png`);
    frames.push({ ts: f.metadata.timestamp, file });
    writes.push(fs.promises.writeFile(file, Buffer.from(f.data, 'base64')));
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const now = () => Date.now() / 1000;
  let cursor = 0;
  const s = { page, frames, beats: [], checks: [], facts: {}, startT: null, endT: null };
  const pillText = async () => ((await page.locator(PILL).count()) ? (await page.locator(PILL).innerText()).replace(/\s+/g, ' ').trim() : '');
  /** the honesty marker and the clean stage, checked every time the clip is about to hold on something */
  const honest = async (where) => {
    const pill = await pillText();
    if (!pill.startsWith('Recorded live run')) stop(clip.id, `the "Recorded live run" pill is not on screen ${where} (found "${pill}")`);
    const box = await page.locator(PILL).boundingBox();
    if (!box || box.x < 0 || box.y < 0 || box.x + box.width > W || box.y + box.height > H) stop(clip.id, `the "Recorded live run" pill is off screen ${where}`);
    // it must sit above every scrim, modal and drawer (their layers are 30 to 50), fully opaque
    const layer = await page.locator(PILL).evaluate((el) => { const cs = getComputedStyle(el); return { z: Number(cs.zIndex), opacity: Number(cs.opacity), shown: cs.visibility !== 'hidden' && cs.display !== 'none' }; });
    if (!(layer.z >= 60) || layer.opacity < 1 || !layer.shown) stop(clip.id, `the "Recorded live run" pill could be dimmed or covered ${where} (${JSON.stringify(layer)})`);
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight, innerWidth, innerHeight, document.querySelectorAll('[data-replay-status]').length]);
    if (size[0] > W || size[1] > H || size[2] !== W || size[3] !== H) stop(clip.id, `the stage is not a clean ${W}x${H} ${where} (${size.slice(0, 4).join(', ')})`);
    if (errors.length) stop(clip.id, `the page threw an error: ${errors[0]}`);
    return pill;
  };
  Object.assign(s, {
    /** an assertion: the clip may only go on if it holds */
    must: (ok, what) => { if (!ok) stop(clip.id, what); s.checks.push(what); },
    pillText,
    // waiting for the thing a beat is about is an assertion too: it stops the clip if the thing never shows
    waitFor: async (selector, what, timeout = 30_000) => { try { await page.waitForSelector(selector, { timeout }); } catch { stop(clip.id, `${what} did not appear within ${timeout / 1000} s`); } s.checks.push(`${what} is on screen`); },
    waitStatus: async (name, status, timeout = 30_000) => { try { await page.waitForSelector(`${PILL}[data-replay-name="${name}"][data-replay-status="${status}"]`, { timeout }); } catch { stop(clip.id, `recording ${name} did not reach "${status}" within ${timeout / 1000} s (pill: "${await pillText()}")`); } },
    /** recording starts here, on a screen that is already complete and still */
    begin: async () => {
      await page.evaluate(() => document.fonts.ready);
      await honest('at the start');
      s.firstShot = path.join(dirs.work, `${clip.id}_first.png`);
      await cdp.send('Page.startScreencast', { format: 'png', maxWidth: W, maxHeight: H, everyNthFrame: 1 });
      const t0 = Date.now();
      while (frames.length < 4 && Date.now() - t0 < 5000) await sleep(50);
      if (frames.length < 1) stop(clip.id, 'the browser produced no screencast frames');
      await sleep(350);
      await page.screenshot({ path: s.firstShot });
      s.startT = cursor = now();
    },
    // A beat is stamped when the thing is on screen; the checks that follow it run inside the hold, not on top of it:
    // hold(n) waits until n seconds after the last stamp, however long the checks and screenshots in between took.
    beat: async (label) => { const t = cursor = now(); const pill = await honest(`at "${label}"`); s.beats.push({ t, label, pill }); },
    hold: async (seconds) => { cursor += seconds; await sleep(Math.max(0, (cursor - now()) * 1000)); cursor = Math.max(cursor, now()); },
    still: async (file) => { await page.screenshot({ path: path.join(dirs.stills, file) }); s.stills = [...(s.stills ?? []), file]; },
    end: async () => {
      s.endT = now();
      // the screen is still: what is checked and photographed now is the clip's last frame
      await honest('at the end');
      s.lastShot = path.join(dirs.work, `${clip.id}_last.png`);
      await page.screenshot({ path: s.lastShot });
      await sleep(300);
      await cdp.send('Page.stopScreencast');
    },
  });
  try {
    await body(s);
    if (s.startT == null || s.endT == null) throw new Error(`${clip.id}: the clip did not call begin() and end()`);
    await Promise.all(writes);
    if (errors.length) stop(clip.id, `the page threw an error: ${errors[0]}`);
  } finally {
    await ctx.close();
  }
  frames.sort((a, b) => a.ts - b.ts);
  return s;
}

/** A concat list: every frame shown until the next one. `from`/`to` trim on the wall clock; `pad` holds the two ends. */
function concatList(file, frames, from, to, pad) {
  const inside = frames.filter((f) => f.ts > from && f.ts < to);
  const before = frames.filter((f) => f.ts <= from).at(-1) ?? frames[0];
  const seq = [{ ...before, ts: from }, ...inside];
  const lines = ["ffconcat version 1.0"];
  seq.forEach((f, i) => {
    let d = (i + 1 < seq.length ? seq[i + 1].ts : to) - f.ts;
    if (i === 0) d += pad;
    if (i === seq.length - 1) d += pad;
    lines.push(`file '${fwd(f.file)}'`, `duration ${Math.max(d, 0.001).toFixed(6)}`);
  });
  lines.push(`file '${fwd(seq.at(-1).file)}'`);        // the demuxer only honours the last duration if the file is named again
  fs.writeFileSync(file, lines.join('\n'));
  return seq.length;
}

// ------------------------------------------------------------------ the six clips
// Each app clip has two parts. plan() reads the recordings and decides whether the clip's claim is true of them; it
// runs for every clip before anything is recorded, so a claim the recordings do not support stops the run in seconds.
// run() then drives the page and asserts the same things on screen before it holds on them.
const day0 = index.find((x) => x.events === 0)?.name;
const CLIPS = [
  {
    id: '01_benchmark_charts', planned: 14, kind: 'slides',
    slides: [
      { src: path.join(project, 'docs', 'coding_benchmark_copilot_cli.png'), still: 'slide_benchmark_shipped_defaults.png', hold: 5, label: 'coding benchmark chart, shipped default effort' },
      { src: path.join(project, 'docs', 'coding_benchmark_copilot_cli_low_effort.png'), still: 'still_benchmark_low_effort.png', hold: 9, label: 'coding benchmark chart, matched low effort' },
    ],
    crossfade: 0.8,
    plan(clip) { for (const sl of clip.slides) if (!fs.existsSync(sl.src)) stop(clip.id, `chart not found: ${sl.src}`); return {}; },
  },
  {
    id: '02_stack_intro', planned: 9,
    plan(clip) {
      if (!day0) stop(clip.id, 'no recording of the state before the first run (a recording with no events)');
      return { name: day0, facts: { recording: day0 } };
    },
    async run(s, clip, P) {
      const { page } = s;
      await page.goto(U(P.name));
      await s.waitStatus(P.name, 'finished');
      await sleep(1300);
      await s.begin();
      await s.beat(`${dayLabel(P.name)}, before the first run`);
      await s.hold(1.5);
      await page.click(T('stack-button'));
      await s.waitFor(T('stack-modal'), 'the Stack card');
      await sleep(350);
      const text = (await page.locator(T('stack-modal')).innerText()).replace(/\s+/g, ' ');
      for (const [where, what] of [['GPU 1', 'Qwen4'], ['GPU 0', 'Chronos-3'], ['CPU', 'Python']]) s.must(text.includes(where) && text.includes(what), `the Stack card shows ${where} with ${what}`);
      await s.beat('Stack card open: GPU 1 Qwen4, GPU 0 Chronos-3, CPU Python');
      await s.hold(1.2);
      await s.still('still_stack_modal.png');
      await s.hold(4.3);
      await page.keyboard.press('Escape');
      await page.waitForSelector(T('stack-modal'), { state: 'detached', timeout: 5000 });
      // a key press leaves a keyboard focus ring on the Stack button: take the focus away, or the ring stays in the shot
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
      await s.beat('Stack card closed');
      await s.hold(1.5);
      await s.end();
    },
  },
  {
    id: '03_chaos_guardrails', planned: 9, speed: 6,
    plan(clip) {
      const name = byPreset('chaos', clip.id);
      const run = lastRun(name);
      const trail = branch('Trailhead', clip.id), bay = category(/service/i, clip.id);
      // from the recording: the anomaly, the quarantined typo and the missing report this clip is about
      const anomaly = run.anomalies.find((a) => a.branch_id === trail.branch_id && a.category === bay.id);
      if (!anomaly) stop(clip.id, `${dayLabel(name)} has no anomaly recorded for ${shop(trail.branch_id)} / ${bay.label} (anomalies in this recording: ${run.anomalies.map((a) => `${shop(a.branch_id)} / ${cat(a.category)}`).join(', ') || 'none'})`);
      const typo = run.alerts.find((a) => a.kind === 'QUARANTINED_TYPO') ?? stop(clip.id, `${dayLabel(name)} has no quarantined typo in this recording`);
      const missing = run.alerts.find((a) => a.kind === 'MISSING_REPORT') ?? stop(clip.id, `${dayLabel(name)} has no missing report in this recording`);
      const speed = clip.speed * SPEED;
      return { name, trail, bay, anomaly, typo, missing, speed, facts: { recording: name, speed, anomaly: `${shop(anomaly.branch_id)} / ${cat(anomaly.category)}: actual ${anomaly.actual}, normal range ${anomaly.expected_p05} to ${anomaly.expected_p95}`, typo: `${shop(typo.branch_id)} typed ${typo.reported_value}`, missing: `${shop(missing.branch_id)} sent no report` } };
    },
    async run(s, clip, P) {
      const { page } = s;
      const { name, trail, bay, anomaly, typo, missing, speed } = P;
      await page.goto(U(name, `&speed=${speed}&mode=ready`));
      await s.waitStatus(name, 'ready');
      await sleep(1300);
      await s.begin();
      await s.beat(`${dayLabel(name)} about to arrive (screen still shows the day before)`);
      await s.hold(0.6);
      await page.evaluate(() => window.__capture.start());
      await s.waitStatus(name, 'playing', 5000);
      await s.beat(`${dayLabel(name)} (Inject Chaos) replays at ${speed}x: six stages and both GPU sparklines`);
      await s.waitStatus(name, 'finished', (runSeconds(name) / speed + 20) * 1000);
      for (const st of ['feed', 'parse', 'guard', 'translate', 'forecast', 'brief']) s.must(!/idle/.test(await page.locator(T(`stage-${st}-time`)).innerText()), `stage ${st} shows its recorded time`);
      await s.beat(`${dayLabel(name)} finished`);
      await sleep(700);
      await page.click(T(`branch-${trail.branch_id}`));
      await sleep(350);
      await page.click(T(`category-${bay.id}`));
      await s.waitFor(`${T('chart')}[data-series^="${trail.branch_id}|${bay.id}|"][data-anomaly]`, `the red anomaly on the ${shop(trail.branch_id)} / ${bay.label} chart`, 8000);
      const drawn = await page.locator(T('chart')).getAttribute('data-anomaly');
      s.must(drawn === `actual ${anomaly.actual}, normal range ${anomaly.expected_p05} to ${anomaly.expected_p95}`, `the chart marks the recorded anomaly (${drawn})`);
      const typoCard = (await page.locator(T(`inbox-${typo.branch_id}`)).innerText()).replace(/\s+/g, ' ');
      s.must(/quarantined typo/i.test(typoCard) && typoCard.includes(String(typo.reported_value)), `the ${shop(typo.branch_id)} card shows the quarantined typo (typed ${typo.reported_value})`);
      s.must(/missing report/i.test(await page.locator(T(`inbox-${missing.branch_id}`)).innerText()), `the ${shop(missing.branch_id)} card shows the missing report`);
      await sleep(1100);
      await s.beat(`${P.facts.anomaly}; ${P.facts.typo} (quarantined); ${P.facts.missing}`);
      await s.hold(4);
      await s.end();
    },
  },
  {
    id: '04_steering_money_shot', planned: 14, speed: 6,
    plan(clip) {
      const name = byPreset('steering', clip.id);
      const down = branch('Downtown', clip.id), bikes = category(/e-?bike/i, clip.id);
      const series = recs[name].series[`${down.branch_id}|${bikes.id}`];
      if (!series?.steered) stop(clip.id, `${dayLabel(name)} has no steered curve for ${shop(down.branch_id)} / ${bikes.label} in this recording`);
      const lower = series.steered.filter((r, i) => r.p50 < series.baseline[i]?.p50);
      if (!lower.length) stop(clip.id, `${dayLabel(name)}: the steered curve for ${shop(down.branch_id)} / ${bikes.label} never goes below the numbers-only baseline in this recording, so there is no dip to show`);
      const notes = (lastRun(name).translation_notes ?? []).length;
      if (!notes) stop(clip.id, `${dayLabel(name)} has no translated note in this recording, so stage 4 has no feed to pause on`);
      const speed = clip.speed * SPEED;
      const st = series.steering;
      return { name, down, bikes, speed, facts: { recording: name, speed, steering: `${st ? `14-day median ${st.baseline_p50_sum} to ${st.steered_p50_sum} (${st.delta_pct}%)` : 'steered'}; below the baseline on ${lower.length} day(s), ${lower[0].date} to ${lower.at(-1).date}`, notes: `${notes} shop notes translated` } };
    },
    async run(s, clip, P) {
      const { page } = s;
      const { name, down, bikes, speed } = P;
      await page.goto(U(name, `&speed=${speed}&mode=ready&branch=${down.branch_id}&category=${bikes.id}`));
      await s.waitStatus(name, 'ready');
      await sleep(1300);
      await s.begin();
      await s.beat(`${dayLabel(name)} about to arrive (screen still shows the day before)`);
      await s.hold(0.6);
      await page.evaluate(() => window.__capture.start());
      await s.waitStatus(name, 'playing', 5000);
      await s.beat(`${dayLabel(name)} (Street Fair + Demo Day) replays at ${speed}x`);
      // stage 4: the live per-note translation feed. Pause once the first note's statements are on screen.
      await s.waitFor(T('translation-feed'), 'the stage 4 translation feed', (runSeconds(name) / speed + 15) * 1000);
      try { await page.waitForSelector(`${T('translation-feed')} ${T('note-done')} li, ${T('translation-feed')} ${T('note-carried')} li`, { timeout: (runSeconds(name) / speed + 10) * 1000 }); } catch { stop(clip.id, 'no translated statement appeared in the stage 4 feed'); }
      await sleep(400);
      const status = await page.evaluate(() => window.__capture.status());
      s.must(status.status === 'playing', 'the replay is still in flight when the feed is paused');
      await page.evaluate(() => window.__capture.pause());
      await s.waitFor(`${PILL}[data-replay-status="paused"]`, 'the paused state', 3000);
      s.must((await page.locator(`${T('translation-feed')} article`).count()) > 0, 'the stage 4 feed shows at least one shop note with its statements');
      await s.beat('paused on stage 4: Qwen4 translating shop notes for Chronos-3');
      await s.hold(2);
      await page.evaluate(() => window.__capture.resume());
      await s.beat(`replay resumes at ${speed}x`);
      await s.waitStatus(name, 'finished', (runSeconds(name) / speed + 20) * 1000);
      await s.waitFor(`${T('chart')}[data-series^="${down.branch_id}|${bikes.id}|"][data-steered="yes"]`, `the steered curve on the ${shop(down.branch_id)} / ${bikes.label} chart`, 8000);
      s.must((await page.locator(`${T('steer-toggle')}[data-on="true"]`).count()) === 1, 'Text Steering is on when the run finishes');
      await sleep(1200);
      await s.beat(`${dayLabel(name)} finished: ${shop(down.branch_id)} / ${bikes.label}, ${P.facts.steering}`);
      await s.hold(0.5);
      await page.click(T('steer-toggle'));
      await s.waitFor(`${T('steer-toggle')}[data-on="false"]`, 'Text Steering OFF', 3000);
      await sleep(450);
      await s.beat('Text Steering OFF: the dotted numbers-only baseline alone');
      await s.hold(2.5);
      await page.click(T('steer-toggle'));
      await s.waitFor(`${T('steer-toggle')}[data-on="true"]`, 'Text Steering ON', 3000);
      await sleep(450);
      await s.beat('Text Steering ON: the cyan steered curve and the days the note names');
      await s.hold(1.2);
      await s.still('still_day182_text_steering_on.png');
      await s.hold(2.8);
      await page.click(T('node-translate'));
      await s.waitFor(T('steering-drawer'), 'the "Under the Hood: Local Steering" drawer', 5000);
      s.must(/Under the Hood: Local Steering/.test(await page.locator(T('steering-drawer')).innerText()), 'the drawer is titled "Under the Hood: Local Steering"');
      await sleep(400);
      await s.beat('"Under the Hood: Local Steering" drawer');
      await s.hold(2);
      await s.end();
    },
  },
  {
    id: '05_whiteboard_and_payoff', planned: 11, speed: 8,
    plan(clip) {
      const wb = byPreset('whiteboard', clip.id), promo = byPreset('promo', clip.id);
      const trail = branch('Trailhead', clip.id), gravel = category(/gravel/i, clip.id);
      const series = recs[wb].series[`${trail.branch_id}|${gravel.id}`];
      if (!lastRun(wb).feed.some((m) => m.branch_id === trail.branch_id && m.image)) stop(clip.id, `${dayLabel(wb)} has no whiteboard photo from ${shop(trail.branch_id)} in this recording`);
      if (!series?.steered) stop(clip.id, `${dayLabel(wb)} has no steered curve for ${shop(trail.branch_id)} / ${gravel.label} in this recording`);
      const zeroDays = series.steered.filter((r) => r.p50 === 0);
      if (!zeroDays.length) stop(clip.id, `${dayLabel(wb)} (${wb}): the steered ${gravel.label} forecast for ${shop(trail.branch_id)} never reaches 0 in this recording (it runs ${series.steered.map((r) => r.p50).join(', ')} against a numbers-only ${series.baseline.map((r) => r.p50).join(', ')}), so "gravel builds at 0" is not what it shows. The whiteboard photo was translated as: "${(series.statements.at(-1)?.sentence ?? 'no statement').slice(0, 160)}"`);
      // the pay-off: a false alarm the recording says was prevented. Which shop and category comes from the recording.
      const alarms = falseAlarmsOf(lastRun(promo));
      if (!alarms.length) stop(clip.id, `${dayLabel(promo)} (${promo}) has no prevented false alarm in this recording, so there is no green "False alarm prevented" badge to show`);
      const down = branch('Downtown', clip.id), bay = category(/service/i, clip.id);
      const fa = alarms.find((a) => a.branch_id === down.branch_id && a.category === bay.id) ?? alarms[0];
      const note = fa.branch_id !== down.branch_id || fa.category !== bay.id ? `the prevented false alarm in ${promo} is at ${shop(fa.branch_id)} / ${cat(fa.category)}, not Downtown / Service Bay: the clip goes there` : null;
      const speed = clip.speed * SPEED;
      return { wb, promo, trail, gravel, fa, speed, note, facts: { recording: `${wb}, then ${promo}`, speed, whiteboard: `${shop(trail.branch_id)} / ${gravel.label}: steered forecast is 0 on ${zeroDays.length} day(s), ${zeroDays[0].date} to ${zeroDays.at(-1).date}`, falseAlarm: `${shop(fa.branch_id)} / ${cat(fa.category)}: actual ${fa.actual}, steered forecast ${fa.steered_p50}, numbers-only ${fa.direction === 'above' ? `ceiling ${fa.numbers_only_p95}` : `floor ${fa.numbers_only_p05}`}` } };
    },
    async run(s, clip, P) {
      const { page } = s;
      const { wb, promo, trail, gravel, fa, speed } = P;
      await page.goto(U(wb, `&speed=${speed}&mode=ready&branch=${trail.branch_id}&category=${gravel.id}`));
      await s.waitStatus(wb, 'ready');
      await sleep(1300);
      await s.begin();
      await s.beat(`${dayLabel(wb)} about to arrive (screen still shows the day before)`);
      await s.hold(0.6);
      await page.evaluate(() => window.__capture.start());
      await s.waitStatus(wb, 'playing', 5000);
      await s.beat(`${dayLabel(wb)} (whiteboard photo) replays at ${speed}x`);
      await s.waitStatus(wb, 'finished', (runSeconds(wb) / speed + 20) * 1000);
      await s.waitFor(`${T('chart')}[data-series^="${trail.branch_id}|${gravel.id}|"][data-steered="yes"]`, `the steered curve on the ${shop(trail.branch_id)} / ${gravel.label} chart`, 8000);
      const thumb = page.locator(`${T(`inbox-${trail.branch_id}`)} img[alt="Whiteboard photo"]`);
      s.must((await thumb.count()) === 1 && (await thumb.evaluate((img) => img.complete && img.naturalWidth > 0 && getComputedStyle(img).display !== 'none')), `the whiteboard thumbnail is showing on the ${shop(trail.branch_id)} card`);
      await sleep(1400);
      await s.beat(`${dayLabel(wb)} finished. ${P.facts.whiteboard}`);
      await s.hold(3.5);
      // a cut inside the page: the next day's finished state, already on the shop and category of the false alarm
      await page.evaluate(([n, b, c]) => window.__capture.open(n, { mode: 'finished', branch: b, category: c }), [promo, fa.branch_id, fa.category]);
      await s.waitStatus(promo, 'finished', 15_000);
      await s.waitFor(`${T('chart')}[data-series^="${fa.branch_id}|${fa.category}|"][data-false-alarm="shown"]`, `the green "False alarm prevented" badge on the ${shop(fa.branch_id)} / ${cat(fa.category)} chart`, 8000);
      await s.waitFor(T('false-alarm-brief'), 'the green "False alarm prevented" card in the ops brief', 5000);
      const card = (await page.locator(T('false-alarm-brief')).first().innerText()).replace(/\s+/g, ' ');
      s.must(/False alarm prevented/.test(card) && card.includes(`actual ${fa.actual}`) && card.includes(`steered forecast of ${fa.steered_p50}`), `the brief card states the recorded false alarm (${card})`);
      await sleep(1400);
      await s.beat(`${dayLabel(promo)} finished state. False alarm prevented, ${P.facts.falseAlarm}`);
      await s.hold(1.2);
      await s.still('still_day184_false_alarm_prevented.png');
      await s.hold(2.8);
      await s.end();
    },
  },
  {
    id: '06_sovereign_ledger_outro', planned: 7,
    plan(clip) {
      // a day whose recording carries the ledger: the promo day if it has one, else the latest that does
      const promo = index.find((x) => x.preset === 'promo')?.name;
      const name = promo && recs[promo].ledger ? promo : [...index].reverse().find((x) => recs[x.name].ledger)?.name;
      if (!name) stop(clip.id, 'no recording in fixtures carries a `ledger`, so the Sovereign Ledger cannot show recorded figures');
      const L = recs[name].ledger;
      if (L.cloud_calls !== 0) stop(clip.id, `the ledger recorded with ${name} says cloud_calls = ${L.cloud_calls}, so "0 model calls left this machine" would not be on screen`);
      if (L.translations?.metered_api_cost_usd !== 0) stop(clip.id, `the ledger recorded with ${name} has no $0.00 metered API cost (${L.translations?.metered_api_cost_usd})`);
      const alarms = falseAlarmsOf(lastRun(name));
      return { name, pick: alarms[0] ? `&branch=${alarms[0].branch_id}&category=${alarms[0].category}` : '', facts: { recording: name, ledger: `${L.days_run} days run, ${L.cloud_calls} cloud calls, Qwen4 ${L.local_calls?.qwen4} / Chronos-3 ${L.local_calls?.chronos3} local calls` } };
    },
    async run(s, clip, P) {
      const { page } = s;
      const { name } = P;
      await page.goto(U(name, `&mode=finished${P.pick}`));
      await s.waitStatus(name, 'finished');
      await sleep(1600);
      await s.begin();
      await s.beat(`${dayLabel(name)} finished state`);
      await s.hold(0.8);
      await page.click(T('local-badge'));
      await s.waitFor(T('ledger-headline'), 'the Sovereign Ledger popover', 8000);
      await sleep(450);
      const text = (await page.locator(T('ledger-popover')).innerText()).replace(/\s+/g, ' ');
      s.must((await page.locator(T('ledger-scrim')).count()) === 1, 'the scrim is behind the ledger');
      s.must(/0 model calls left this machine/.test(text), 'the ledger reads "0 model calls left this machine"');
      s.must(text.includes('$0.00 metered API cost'), 'the ledger reads "$0.00 metered API cost"');
      s.must(!/this recording's last run only/.test(text), 'the ledger is the recorded one, not a derived fallback');
      await s.beat('Sovereign Ledger: 0 model calls left this machine, $0.00 metered API cost');
      await s.hold(5.5);
      await s.end();
    },
  },
];

// ------------------------------------------------------------------ run
const started = Date.now();
const wanted = CLIPS.filter((c) => !ONLY.length || ONLY.some((o) => c.id.startsWith(o)));
const results = [];
let browser = null;
let failure = null;

// ---- before anything is recorded: is every clip's claim true of the recordings as they are now?
const plans = {};
const refused = [];
for (const clip of wanted) {
  try { plans[clip.id] = clip.plan(clip); } catch (e) { if (e instanceof Stop) refused.push(e); else throw e; }
}
if (refused.length) {
  // what would now be a false claim must not stay in the pack from an earlier run
  for (const e of refused) for (const f of [path.join(pack, `${e.clip}.mp4`), path.join(dirs.raw, `${e.clip}.webm`)]) fs.rmSync(f, { force: true });
  for (const f of ['rough_cut_silent_60s.mp4', 'shot_sheet.md']) fs.rmSync(path.join(pack, f), { force: true });
  if (server) await server.close();
  console.log(`media pack -> ${pack}\nrecordings: ${index.map((x) => x.name).join(', ')}\n`);
  console.log(`STOPPED before recording anything. The recordings do not support ${refused.length === 1 ? 'this clip' : 'these clips'}:\n`);
  for (const e of refused) console.log(`  ${e.clip}: ${e.what}\n`);
  const left = fs.existsSync(pack) ? fs.readdirSync(pack).filter((f) => f.endsWith('.mp4')) : [];
  console.log(`No clip, rough cut or shot sheet was made in this run. ${left.length ? `Still in the folder from an earlier run: ${left.join(', ')}.` : 'The folder holds no clips.'}`);
  console.log(`Fix the recording or the claim and run "npm run media" again. To make the other clips meanwhile: MEDIA_ONLY=${CLIPS.filter((c) => !refused.some((e) => e.clip === c.id)).map((c) => c.id.slice(0, 2)).join(',')} npm run media`);
  process.exit(1);
}

try {
  // a stopped run must not leave last time's clips looking like this time's: clear what this script makes
  for (const c of wanted) for (const f of [path.join(pack, `${c.id}.mp4`), path.join(dirs.raw, `${c.id}.webm`)]) fs.rmSync(f, { force: true });
  for (const f of ['rough_cut_silent_60s.mp4', 'shot_sheet.md']) fs.rmSync(path.join(pack, f), { force: true });
  fs.rmSync(dirs.work, { recursive: true, force: true });
  if (!ONLY.length) for (const d of [dirs.qc, dirs.stills]) fs.rmSync(d, { recursive: true, force: true });
  for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });
  console.log(`media pack -> ${pack}\nserver: ${base}${server ? ' (started by this script)' : ' (already running, reused)'}; recordings: ${index.map((x) => x.name).join(', ')}\n`);
  browser = await launch();

  for (const clip of wanted) {
    const out = path.join(pack, `${clip.id}.mp4`);
    const r = { id: clip.id, planned: clip.planned, file: `${clip.id}.mp4`, beats: [], checks: [], facts: {}, stills: [] };
    const P = plans[clip.id];
    if (P.note) console.log(`   note: ${P.note}`);
    process.stdout.write(`${clip.id} ... `);
    if (clip.kind === 'slides') {
      // two slides: each chart whole, undistorted, on the app's dark background
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      for (const sl of clip.slides) {
        fs.copyFileSync(sl.src, path.join(dirs.stills, path.basename(sl.src)));
        const data = fs.readFileSync(sl.src).toString('base64');
        await page.setContent(`<!doctype html><html><body style="margin:0;width:${W}px;height:${H}px;background:${INK};display:grid;place-items:center;overflow:hidden"><img id="chart" src="data:image/png;base64,${data}" style="max-width:${W - 144}px;max-height:${H - 81}px;border-radius:14px;box-shadow:0 0 0 1px #334155,0 30px 80px rgba(0,0,0,.55)"></body></html>`);
        await page.waitForFunction(() => document.getElementById('chart').complete && document.getElementById('chart').naturalWidth > 0);
        const g = await page.evaluate(() => { const i = document.getElementById('chart'); const b = i.getBoundingClientRect(); return { nw: i.naturalWidth, nh: i.naturalHeight, w: b.width, h: b.height, l: b.left, t: b.top, r: b.right, b: b.bottom }; });
        r.checks.push(`${path.basename(sl.src)} (${g.nw}x${g.nh}) is shown whole at ${Math.round(g.w)}x${Math.round(g.h)}, same proportions, inside the frame`);
        if (Math.abs(g.w / g.h - g.nw / g.nh) > 0.002) stop(clip.id, `${path.basename(sl.src)} would be distorted (${g.w}x${g.h} for a ${g.nw}x${g.nh} picture)`);
        if (g.l < 0 || g.t < 0 || g.r > W || g.b > H) stop(clip.id, `${path.basename(sl.src)} would be cropped`);
        await page.screenshot({ path: path.join(dirs.stills, sl.still) });
        r.stills.push(sl.still, path.basename(sl.src));
      }
      await ctx.close();
      const [a, b] = clip.slides;
      const X = clip.crossfade;
      ffmpeg(['-loop', '1', '-framerate', String(FPS), '-t', String(PAD + a.hold + X), '-i', path.join(dirs.stills, a.still), '-loop', '1', '-framerate', String(FPS), '-t', String(X + b.hold + PAD), '-i', path.join(dirs.stills, b.still),
        '-filter_complex', `[0:v][1:v]xfade=transition=fade:duration=${X}:offset=${PAD + a.hold},${TO_YUV}`, ...X264, out], `encoding ${clip.id}`);
      r.beats = [{ at: PAD, label: a.label }, { at: PAD + a.hold, label: `crossfade (${X} s)` }, { at: PAD + a.hold + X, label: b.label }];
      r.facts = { source: 'made by ffmpeg from the two slide PNGs in stills\\ (no screen recording, so no raw WebM)' };
      r.firstShot = path.join(dirs.stills, a.still);
      r.lastShot = path.join(dirs.stills, b.still);
    } else {
      const s = await session(browser, clip, (s) => clip.run(s, clip, P));
      const list = path.join(dirs.work, `${clip.id}.ffconcat`);
      const used = concatList(list, s.frames, s.startT, s.endT, PAD);
      ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-vf', `fps=${FPS},${TO_YUV}`, ...X264, out], `encoding ${clip.id}`);
      // the source: the whole capture session, untrimmed and unpadded, as a high-quality WebM
      const rawList = path.join(dirs.work, `${clip.id}_raw.ffconcat`);
      concatList(rawList, s.frames, s.frames[0].ts, s.frames.at(-1).ts + 1 / FPS, 0);
      ffmpeg(['-f', 'concat', '-safe', '0', '-i', rawList, '-vf', `fps=${FPS},${TO_YUV}`, '-c:v', 'libvpx-vp9', '-crf', '20', '-b:v', '0', '-deadline', 'good', '-cpu-used', '5', '-row-mt', '1', '-an', path.join(dirs.raw, `${clip.id}.webm`)], `encoding raw ${clip.id}`);
      r.beats = s.beats.map((b) => ({ at: PAD + (b.t - s.startT), label: b.label, pill: b.pill }));
      Object.assign(r, { checks: s.checks, facts: { ...P.facts, ...s.facts }, stills: s.stills ?? [], firstShot: s.firstShot, lastShot: s.lastShot, framesCaptured: s.frames.length, framesUsed: used, captureFps: s.frames.length / (s.frames.at(-1).ts - s.frames[0].ts), rawStart: s.startT - s.frames[0].ts });
      for (const f of s.frames) fs.rmSync(f.file, { force: true });
    }

    // ---- quality control: the file is what was asked for, and it starts and ends on the intended, fully rendered frame
    const p = probe(out);
    r.probe = p;
    const qc = [];
    const want = (ok, what) => { qc.push(what); if (!ok) stop(clip.id, `quality check failed: ${what}`); };
    want(p.width === W && p.height === H, `${p.width}x${p.height}`);
    want(p.fps === `${FPS}/1` && p.avgFps === `${FPS}/1`, `${p.fps} fps, constant`);
    want(p.codec === 'h264' && p.pix === 'yuv420p', `${p.codec} ${p.pix}`);
    want(p.audio === 0, 'no audio track');
    const shots = { first: 0.02, mid: p.duration / 2, last: Math.max(0, p.duration - 2 / FPS) };
    for (const [k, t] of Object.entries(shots)) ffmpeg(['-ss', t.toFixed(3), '-i', out, '-frames:v', '1', path.join(dirs.qc, `${clip.id}_${k}.png`)], `extracting the ${k} frame of ${clip.id}`);
    const sFirst = ssim(path.join(dirs.qc, `${clip.id}_first.png`), r.firstShot), sLast = ssim(path.join(dirs.qc, `${clip.id}_last.png`), r.lastShot);
    want(sFirst > 0.93, `first frame is the fully rendered opening screen (SSIM ${sFirst.toFixed(3)} against a screenshot taken then)`);
    want(sLast > 0.93, `last frame is the final screen (SSIM ${sLast.toFixed(3)})`);
    r.qc = qc;
    results.push(r);
    console.log(`PASS  ${sec(p.duration)} (planned ~${clip.planned} s), ${r.checks.length} assertions, ${(p.bytes / 1e6).toFixed(1)} MB`);
  }

  // ------------------------------------------------------------------ rough cut and shot sheet (only from a complete set)
  if (results.length === CLIPS.length) {
    const cut = PAD - ROUGH_PAD;                       // each clip gives up this much padding at both ends
    const L = results.map((r) => r.probe.duration - 2 * cut);
    const parts = results.map((r, i) => `[${i}:v]trim=start=${cut.toFixed(3)}:end=${(r.probe.duration - cut).toFixed(3)},setpts=PTS-STARTPTS,fps=${FPS},format=yuv420p,settb=AVTB[v${i}]`);
    let acc = L[0], prev = 'v0';
    const starts = [0];
    for (let i = 1; i < results.length; i++) {
      const off = acc - XFADE;
      starts.push(off);
      parts.push(`[${prev}][v${i}]xfade=transition=fade:duration=${XFADE}:offset=${off.toFixed(3)}[x${i}]`);
      prev = `x${i}`;
      acc += L[i] - XFADE;
    }
    const rough = path.join(pack, 'rough_cut_silent_60s.mp4');
    ffmpeg([...results.flatMap((r) => ['-i', path.join(pack, r.file)]), '-filter_complex', parts.join(';'), '-map', `[${prev}]`, ...X264, rough], 'building the rough cut');
    const rp = probe(rough);
    if (rp.width !== W || rp.height !== H || rp.fps !== `${FPS}/1` || rp.pix !== 'yuv420p' || rp.audio !== 0) throw new Error(`rough cut is not ${W}x${H} ${FPS} fps yuv420p silent: ${JSON.stringify(rp)}`);
    for (const [k, t] of Object.entries({ first: 0.02, mid: rp.duration / 2, last: rp.duration - 2 / FPS })) ffmpeg(['-ss', t.toFixed(3), '-i', rough, '-frames:v', '1', path.join(dirs.qc, `rough_cut_${k}.png`)], 'extracting rough cut frames');
    console.log(`rough_cut_silent_60s.mp4  ${rp.duration.toFixed(2)} s`);

    const md = [];
    md.push('# Shot sheet: Pacific Trail Cycles showcase, silent clips', '');
    md.push(`Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by \`npm run media\` (frontend\\scripts\\media-pack.mjs) from the recordings in \`fixtures\\\`: ${index.map((x) => x.name).join(', ')}.`, '');
    md.push('**Every app clip (02 to 06) is a replay of a recorded real run, not a live run.** Each frame of those clips carries the on-screen pill "Recorded live run" beside the date; while a day is being replayed the pill also gives the speed (for example "Recorded live run · 6x"), and "· paused" while the replay is held. Clip 01 is two chart slides, not the app.', '');
    md.push(`All files: ${W}x${H}, ${FPS} fps, H.264 (CRF 18), yuv420p, no audio track, faststart. Each clip starts and ends on a still frame held for ${PAD} s. Durations and timestamps below are measured from the files and from the capture, not planned.`, '');
    md.push('## Clips', '', '| File | Duration | Planned | Recording | Replay speed | Start in rough cut |', '|---|---|---|---|---|---|');
    results.forEach((r, i) => md.push(`| \`${r.file}\` | ${r.probe.duration.toFixed(2)} s | ~${r.planned} s | ${r.facts.recording ?? 'chart slides'} | ${r.facts.speed ? `${r.facts.speed}x` : 'not a replay in motion'} | ${tc(starts[i])} |`));
    md.push('', `\`rough_cut_silent_60s.mp4\`: **${rp.duration.toFixed(2)} s**. Clips 01 to 06 in order with ${XFADE} s crossfades. In the rough cut each clip keeps only ${ROUGH_PAD} s of its ${PAD} s padding at each end (the crossfade uses it up), so a beat at time T in a clip is at (clip start in rough cut) + T - ${cut.toFixed(1)} s.`, '');
    md.push('## Beats', '');
    results.forEach((r, i) => {
      md.push(`### ${r.file} (${r.probe.duration.toFixed(2)} s; in the rough cut from ${tc(starts[i])})`, '');
      md.push('| In clip | In rough cut | On-screen pill | Beat |', '|---|---|---|---|');
      md.push(`| ${tc(0)} | ${tc(starts[i])} | | still padding (first frame held ${PAD} s) |`);
      for (const b of r.beats) md.push(`| ${tc(b.at)} | ${tc(Math.max(starts[i], starts[i] + b.at - cut))} | ${b.pill ?? ''} | ${b.label} |`);
      md.push(`| ${tc(r.probe.duration - PAD)} | ${tc(starts[i] + r.probe.duration - PAD - cut)} | | still padding (last frame held ${PAD} s) |`, '');
      const facts = Object.entries(r.facts).filter(([k]) => !['recording', 'speed'].includes(k));
      if (facts.length) md.push('From the recording: ' + facts.map(([, v]) => v).join('; ') + '.', '');
      md.push(`Asserted before holding (${r.checks.length}): ${r.checks.join('; ')}.`, '');
    });
    md.push('## Stills (`stills\\`)', '');
    for (const f of [...new Set(results.flatMap((r) => r.stills))]) md.push(`- \`${f}\`${/^still_/.test(f) ? ' (hero frame, 1920x1080)' : /^slide_/.test(f) ? ' (the other chart slide, 1920x1080)' : ' (source chart, as supplied)'}`);
    md.push('', '## Other folders', '', '- `raw\\`: the source of clips 02 to 06, one WebM (VP9) per clip: the whole capture session, untrimmed and unpadded.', '- `qc\\`: the first, a middle and the last frame of every clip and of the rough cut, as extracted from the MP4s.', '');
    fs.writeFileSync(path.join(pack, 'shot_sheet.md'), md.join('\n'));
    results.rough = rp.duration;
  } else {
    console.log('rough cut and shot sheet skipped: not all six clips were made in this run');
  }
} catch (e) {
  failure = e;
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
  fs.rmSync(dirs.work, { recursive: true, force: true });
}

if (failure) {
  if (failure instanceof Stop) console.log(`\n\nSTOPPED. Clip ${failure.clip} was NOT made: ${failure.what}.\nNothing after it was made either (no rough cut, no shot sheet). Fix the recording or the claim, then run "npm run media" again.`);
  else console.log(`\n\nFAILED: ${failure.stack ?? failure}`);
  process.exit(1);
}
console.log(`\n${'clip'.padEnd(34)}${'duration'.padEnd(11)}${'planned'.padEnd(9)}assertions`);
for (const r of results) console.log(`${r.file.padEnd(34)}${sec(r.probe.duration).padEnd(11)}${`~${r.planned} s`.padEnd(9)}PASS (${r.checks.length}), file checks PASS (${r.qc.length})`);
if (results.rough) console.log(`${'rough_cut_silent_60s.mp4'.padEnd(34)}${sec(results.rough)}`);
console.log(`\ndone in ${((Date.now() - started) / 1000).toFixed(0)} s -> ${pack}`);
