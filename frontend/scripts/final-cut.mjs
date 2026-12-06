// Builds the finished 1920x1080 video in ..\media_pack\, cut to the owner's voiceover (media_pack\voiceover.mp3):
//   pacific_trail_linkedin_final.mp4, pacific_trail_linkedin_final.srt, final_cut_manifest.md, linkedin_thumbnail.png,
//   qa_contact_sheet.png, voiceover_loudnorm.wav (the original voiceover is never changed).
//
//   npm run final                 everything, from the recordings now in ..\fixtures and the voiceover as it is
//   FINAL_RETRANSCRIBE=1          transcribe again even though voiceover_words.json was made from this same voiceover.mp3
//   FINAL_PLAN=1                  stop after the cues, the replay speeds and the words-versus-screen list: nothing is rendered
//   FINAL_PYTHON=C:\path\python   the Python that has faster_whisper (default: the Python 3.11 on this machine)
//   BASE=http://host:port         the dev server to use (default: :5173 if it answers, else one is started)
//
// How it is put together. The voiceover is transcribed on this machine (faster-whisper from the local cache, CPU,
// offline), which gives a time for every word. The cut is driven by those times: two chart slides, then ONE continuous
// capture of the app in capture mode (?capture=1, replay only, "Recorded live run" pill in every frame) in which each
// click and each replay is fired on the wall clock at the moment its spoken cue arrives, then a closing card.
// Nothing on screen is altered to fit the words: where the words and the screen disagree it is written in the manifest.
// The app capture uses the same assert-before-hold rule as media-pack.mjs: a shot whose subject is not on screen stops
// the run. (This file repeats media-pack.mjs's capture helpers rather than sharing them, so neither can break the other.)
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = path.resolve(root, '..');
const pack = path.join(project, 'media_pack');
const parts = path.join(pack, 'final_parts');
const work = path.join(pack, '_final_work');
const fixturesDir = path.join(root, 'public', 'fixtures');
const AUDIO = path.join(pack, 'voiceover.mp3');
const WORDS = path.join(pack, 'voiceover_words.json');
const OUT = { video: path.join(pack, 'pacific_trail_linkedin_final.mp4'), srt: path.join(pack, 'pacific_trail_linkedin_final.srt'), manifest: path.join(pack, 'final_cut_manifest.md'), thumb: path.join(pack, 'linkedin_thumbnail.png'), sheet: path.join(pack, 'qa_contact_sheet.png'), audio: path.join(pack, 'voiceover_loudnorm.wav') };

const W = 1920, H = 1080, FPS = 30;
const X = 0.25;                   // crossfade between the three picture sources
const TAIL = 0.75;                // fade to black after the last word
const INK = '#0B1120';

class Stop extends Error {}
const stop = (what) => { throw new Stop(what); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = (p) => p.replace(/\\/g, '/');
const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const tc = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const signed = (d) => `${d >= 0 ? '+' : '-'}${Math.abs(d).toFixed(2)} s`;

function run(cmd, args, what, { ok = [0] } = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.error) throw new Error(`${cmd} could not be started (${r.error.message})`);
  if (!ok.includes(r.status)) throw new Error(`${cmd} failed while ${what}:\n${(r.stderr || r.stdout).slice(-1800)}`);
  return r;
}
const ffmpeg = (args, what) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], what);
function probe(file) {
  const j = JSON.parse(run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file], `probing ${file}`).stdout);
  const v = j.streams.find((s) => s.codec_type === 'video'), a = j.streams.find((s) => s.codec_type === 'audio');
  return { format: Number(j.format.duration), bytes: Number(j.format.size), v: v && { duration: Number(v.duration), width: v.width, height: v.height, fps: v.r_frame_rate, avgFps: v.avg_frame_rate, pix: v.pix_fmt, codec: v.codec_name }, a: a && { duration: Number(a.duration), codec: a.codec_name, rate: Number(a.sample_rate), channels: a.channels, bitrate: Number(a.bit_rate) } };
}
const TO_YUV = `scale=${W}:${H}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`;
const COLOR = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];

// ------------------------------------------------------------------ 1. the voiceover: length, words, cues
if (!fs.existsSync(AUDIO)) { console.log(`STOPPED: no voiceover at ${AUDIO}`); process.exit(1); }
const PLAN_ONLY = !!process.env.FINAL_PLAN;
class PlanOnly extends Error {}
if (!PLAN_ONLY) {
  for (const d of [parts, work]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  // a run that stops must not leave the previous run's video looking like this one's (the voiceover and its transcript stay)
  for (const f of Object.values(OUT)) fs.rmSync(f, { force: true });
}
const audioLen = probe(AUDIO).format;
// Word times are only good for the file they were made from. voiceover_words.json records that file's sha256; any other
// voiceover.mp3, or a transcript that does not say what it was made from, is transcribed again. Nothing stale is reused.
const audioSha = crypto.createHash('sha256').update(fs.readFileSync(AUDIO)).digest('hex');
let had = null;
try { had = fs.existsSync(WORDS) ? readJSON(WORDS) : null; } catch { had = null; }
let method = '';
if (process.env.FINAL_RETRANSCRIBE || had?.source?.sha256 !== audioSha) {
  const why = process.env.FINAL_RETRANSCRIBE ? 'FINAL_RETRANSCRIBE is set' : !had ? 'there was no transcript' : !had.source ? 'the transcript on disk did not say which file it was made from' : `voiceover.mp3 has changed: the transcript was made from sha256 ${had.source.sha256.slice(0, 8)}, the file is now ${audioSha.slice(0, 8)}`;
  const py = process.env.FINAL_PYTHON ?? 'C:\\Users\\user\\AppData\\Local\\Programs\\Python\\Python311\\python.exe';
  console.log(`transcribing the voiceover on this machine (faster-whisper large-v3, CPU, offline): ${why} ...`);
  fs.rmSync(WORDS, { force: true });
  const r = spawnSync(py, [path.join(root, 'scripts', 'transcribe.py'), AUDIO, WORDS], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8', HF_HUB_OFFLINE: '1', CUDA_DEVICE_ORDER: 'PCI_BUS_ID', CUDA_VISIBLE_DEVICES: '0' } });
  if (r.status !== 0 || !fs.existsSync(WORDS)) { console.log(`STOPPED: the voiceover could not be transcribed locally (${(r.stderr || r.error?.message || '').trim().split('\n').pop()}).\nThe silence-detection fallback is not built: this script needs word times. Nothing was sent anywhere.`); process.exit(1); }
  const made = readJSON(WORDS);
  made.source = { file: 'voiceover.mp3', sha256: audioSha, bytes: fs.statSync(AUDIO).size, seconds: audioLen };
  fs.writeFileSync(WORDS, JSON.stringify(made, null, 1));
  method = `transcribed in this run (${why})`;
} else method = `reused from media_pack\\voiceover_words.json, which was made from this same file (sha256 ${audioSha.slice(0, 8)}) by the same local model; FINAL_RETRANSCRIBE=1 redoes it`;
const transcript = readJSON(WORDS);
const rawWords = transcript.segments.flatMap((s) => s.words);
// ---- the recogniser's words, checked against the audio itself (voiceover_words.json stays as the recogniser wrote it)
// (1) Noise. It can invent a word or two, usually at the very end of a long recording: a run of words it gives under 15%
//     with at least one of no length at all was not spoken. Those are left out and listed in the manifest.
// (2) Pauses. It stretches the word that follows a pause back over the pause, by up to a second. No word can contain a
//     silence, so each word's edges are moved to the speech, using the pauses ffmpeg finds in the audio.
const PAUSES = (() => {
  const level = Number(/mean_volume: ([-\d.]+) dB/.exec(run('ffmpeg', ['-hide_banner', '-nostats', '-i', AUDIO, '-af', 'volumedetect', '-f', 'null', '-'], 'measuring the voiceover level').stderr)?.[1] ?? -23);
  const noise = Math.round(Math.min(-30, Math.max(-50, level - 12)));
  const err = run('ffmpeg', ['-hide_banner', '-nostats', '-i', AUDIO, '-af', `silencedetect=noise=${noise}dB:d=0.3`, '-f', 'null', '-'], 'finding the pauses in the voiceover').stderr;
  const a = [...err.matchAll(/silence_start: ([-\d.]+)/g)].map((m) => Number(m[1])), b = [...err.matchAll(/silence_end: ([-\d.]+)/g)].map((m) => Number(m[1]));
  return { noise, list: a.map((s0, i) => [Math.max(0, s0), b[i] ?? audioLen]) };
})();
const cleaned = { noise: [], moved: [] };
const words = (() => {
  const junk = rawWords.map((w) => w.p < 0.15 && w.end - w.start < 0.03);
  rawWords.forEach((w, i) => { if (w.p < 0.15 && (junk[i - 1] || junk[i + 1])) junk[i] = true; });
  const ws = [];
  let carry = null;
  rawWords.forEach((w, i) => {
    if (junk[i]) { cleaned.noise.push(`"${w.word}" at ${tc(w.start)} (confidence ${w.p.toFixed(2)})`); carry ??= w.start; return; }
    ws.push({ ...w, start: carry ?? w.start });
    carry = null;
  });
  ws.forEach((w, i) => {
    const a = w.start, b = w.end, pv = ws[i - 1], nx = ws[i + 1];
    for (const [s0, s1] of PAUSES.list) {
      if (w.start >= s0 - 0.08 && w.end <= s1 + 0.02) {                      // wholly inside a pause: it was said straight after it
        if (!nx) continue;
        w.start = s1; w.end = s1 + Math.min(0.15, Math.max(0.05, (nx.end - s1) / 2)); nx.start = Math.max(nx.start, w.end);
      } else if (w.start >= s0 - 0.08 && w.start < s1 && s1 < w.end) w.start = s1;   // its start was stretched back over the pause
      else if (w.start + 0.05 < s0 && s0 < w.end) {                          // a pause begins inside the word
        if (s1 < w.end) { if (w.end - s1 >= s0 - w.start) w.start = s1; else w.end = s0; }    // the word is on the longer side of it
        else if (nx && nx.start - s1 >= 0.12) { w.start = s1; w.end = nx.start; if (pv) pv.end = Math.max(pv.end, s0); }   // it was said after the pause; the speech before the pause belongs to the word before
        else w.end = s0;
      }
    }
    if (Math.abs(w.start - a) >= 0.1 || Math.abs(w.end - b) >= 0.1) cleaned.moved.push({ word: w.word, shift: w.start - a, from: a, to: w.start });
  });
  const lastPause = PAUSES.list.at(-1);                                      // the last word runs to where the speech stops
  if (ws.length && lastPause && lastPause[1] >= audioLen - 0.05 && lastPause[0] > ws.at(-1).end) ws.at(-1).end = lastPause[0];
  return ws;
})();
const heardText = transcript.segments.map((s) => s.text.trim()).join(' ');
// Only the spelling of names is corrected (captions, and the phrases quoted in the manifest); nothing is reworded.
const NAMES = [[/\bQu[ei]nn?\s?3\s?\.8\b/gi, 'Qwen 3.8'], [/\bdowntown's\b/g, "Downtown's"], [/\bQu[ei]nn?\s?4\b/gi, 'Qwen4'], [/\bQwen 4\b/g, 'Qwen4'], [/\bQu[ei]nn?\b/g, 'Qwen'], [/\bQwen 3 \.8\b/g, 'Qwen 3.8'], [/\bChronos ?-? ?3\b/gi, 'Chronos-3'], [/\bAWS bedrock\b/gi, 'AWS Bedrock'], [/\bbedrock\b/g, 'Bedrock'], [/\bthe beast\b/gi, 'TheBeast'], [/\bbreak delay\b/gi, 'brake delay'], [/\bRTX spark\b/gi, 'RTX Spark'], [/\bsurface laptop ultra\b/gi, 'Surface Laptop Ultra'], [/\bpacific trail cycles\b/gi, 'Pacific Trail Cycles'], [/\b100 %/g, '100%'], [/\bNext step\?/g, 'Next step:']];
const fix = (s) => NAMES.reduce((t, [re, to]) => t.replace(re, to), s);
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const toks = words.map((w, i) => ({ i, t: norm(w.word), raw: w.word.trim(), start: w.start, end: w.end })).filter((w) => w.t);
/** the first place she says one of these phrases (tried in order) inside [after, before); null when she says none of them */
function find(phrases, after = 0, before = Infinity) {
  for (const phrase of [phrases].flat()) {
    const want = phrase.split(' ').map(norm).filter(Boolean);
    for (let i = 0; i + want.length <= toks.length; i++) {
      if (toks[i].start < after || toks[i].start >= before) continue;
      if (want.every((w, k) => toks[i + k].t === w)) return { phrase, t: toks[i].start, end: toks[i + want.length - 1].end, i, at: i, n: want.length };
    }
  }
  return null;
}
/** her own words from token i, n tokens long (names respelled, the recogniser's split pieces glued back) */
const said = (i, n) => fix(words.slice(toks[i].i, toks[Math.min(i + n, toks.length) - 1].i + 1).map((w) => w.word.trim()).join(' ').replace(/\s+(?=[-.%,])/g, '')).replace(/[.,;:!?]+$/, '');
const endsSentence = (k) => /[.!?]$/.test(toks[k].raw) || k + 1 >= toks.length || toks[k + 1].start - toks[k].end > 0.9;
const sentenceStart = (i) => { let a = i; while (a > 0 && !endsSentence(a - 1)) a--; return a; };
const sentenceEnd = (i) => { let b = i; while (!endsSentence(b)) b++; return b; };
/** the whole sentence the token at i is in, as she said it */
const sentence = (i) => said(sentenceStart(i), sentenceEnd(i) - sentenceStart(i) + 1);
/** A cue the cut cannot do without. Its phrases are anchors that survive a re-recording with slightly different words;
 *  when she says none of them the run stops and names the cue. `back` moves the start of the cue to the words that lead
 *  into the anchor (so "offline" starts at "100%", "flags" at "Chronos-3", "whiteboard" at "Then upload a"). */
function cue(name, phrases, { after = 0, back = null } = {}) {
  const c = find(phrases, after);
  if (!c) stop(`cue not found: "${name}". After ${tc(after)} the voiceover has none of ${[phrases].flat().map((x) => `"${x}"`).join(', ')}. Heard: "${heardText.slice(0, 700)} ..."`);
  let i = c.i;
  if (back) while (i > 0 && back.test(toks[i - 1].t) && toks[i].start - toks[i - 1].end < 1.0) i--;
  return { name, phrase: said(i, c.i + c.n - i), t: toks[i].start, end: c.end, i, at: c.i, n: c.i + c.n - i };
}

// ------------------------------------------------------------------ 2. the recordings
const index = readJSON(path.join(fixturesDir, 'index.json'));
const recs = Object.fromEntries(index.map((x) => [x.name, readJSON(path.join(fixturesDir, `${x.name}.json`))]));
const byPreset = (preset) => index.find((x) => x.preset === preset)?.name ?? stop(`no recording with preset "${preset}" in fixtures`);
const dayLabel = (name) => (recs[name].state.label ?? name).split(' - ')[0];
const lastRun = (name) => recs[name].state.last_run;
const events = (name) => recs[name].events ?? [];
const runSeconds = (name) => (events(name).at(-1)?.dt_ms ?? 0) / 1000;
const stageAt = (name, stage, type) => (events(name).find((e) => e.type === type && e.stage === stage)?.dt_ms ?? stop(`${name} has no ${type} for stage ${stage}`)) / 1000;
const anyState = Object.values(recs)[0].state;
const branch = (word) => anyState.branches.find((b) => b.name.toLowerCase().startsWith(word.toLowerCase())) ?? stop(`no shop whose name starts with "${word}"`);
const category = (re) => anyState.categories.find((c) => re.test(c.label)) ?? stop(`no category matching ${re}`);
const shop = (id) => anyState.branches.find((b) => b.branch_id === id)?.name.split(' ')[0] ?? id;
const cat = (id) => anyState.categories.find((c) => c.id === id)?.label ?? id;
const falseAlarmsOf = (r) => (r?.false_alarms_prevented ?? (r?.announced_events_played_out ?? []).map((p) => ({ ...p, steered_p50: p.steered_forecast_p50 })));
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d; };
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

let server = null, browser = null, failure = null;
const rows = [];        // the beat table
const mismatches = [];  // words versus screen
const notes = [];
const checks = [];
let R = null;           // the app capture's result
try {
  // ---------------------------------------------------------------- cues, straight from the words
  // Each is looked for after the one before it, by an anchor rather than a whole sentence, so a new take of the same
  // script (other numbers, "a typo" for "the typos", longer pauses) still finds them.
  const C = {};
  C.start = { phrase: said(0, 5), t: 0 };
  C.matched = cue('chart 2 (low effort)', ['matched at low reasoning effort', 'low reasoning effort', 'reasoning effort']);
  C.meet = cue('the control room', ['Meet Pacific Trail Cycles', 'Pacific Trail Cycles'], { after: C.matched.end });
  C.offline = cue('the Stack card opens', ['offline'], { after: C.meet.end, back: /^(100|hundred|percent|one|a)$/ });
  C.watches = cue('the Stack card closes', ['It watches sales', 'It watches', 'watches'], { after: C.offline.end });
  C.how = cue('the Day 181 replay', ["Here's how it works", 'Here is how it works', 'how it works'], { after: C.watches.end });
  C.reads = cue('Qwen4 reads the emails', ['reads the messy', 'reads'], { after: C.how.end });
  C.python = cue('the quarantine', ['quarantines', 'quarantine'], { after: C.reads.end, back: /^python$/ });
  C.flags = cue('Chronos-3 flags', ['flags'], { after: C.python.end, back: /^(chronos|chronos3|3|three)$/ });
  C.slump = cue('the anomaly', ['slump'], { after: C.flags.end });
  C.text = cue('the Day 182 replay', ['Text steering'], { after: C.slump.end });
  C.does = cue('the local translator', ['does it'], { after: C.text.end });
  { const h = find(['Here local', 'Here'], C.text.end, C.does.t); C.here = h ? { name: 'the stage 4 feed', phrase: said(h.i, C.does.at + C.does.n - h.i), t: h.t, end: C.does.end, i: h.i, at: h.i } : { ...C.does, name: 'the stage 4 feed' }; }
  C.drop = cue('the note about the street fair', ['Drop in a plain', 'Drop in', 'plain English note', 'street fair'], { after: C.does.end });
  C.flip = cue('Text Steering ON', ['flip steering on', 'steering on'], { after: C.does.end });
  if (C.drop.t >= C.flip.t) stop(`cue out of order: "${C.drop.phrase}" (${tc(C.drop.t)}) should come before "${C.flip.phrase}" (${tc(C.flip.t)})`);
  C.then = cue('the Day 183 replay', ['whiteboard'], { after: C.flip.end, back: /^(then|upload|a|the)$/ });
  C.wb = cue('the whiteboard photo', ['whiteboard photo', 'whiteboard'], { after: C.flip.end });
  { const h = find(['bends', 'bend'], C.flip.end, C.then.t); C.bends = h ? { name: 'the bend', phrase: said(h.i, h.n), t: h.t, end: h.end, i: h.i, at: h.i } : { name: 'the bend', phrase: `(just after "${C.flip.phrase}")`, t: C.flip.end + 0.6, end: C.flip.end + 1.2, i: C.flip.at, at: C.flip.at, absent: true }; }
  C.gravel = cue('the gravel landing', ['gravel builds', 'gravel'], { after: C.wb.end });
  // the Day 183 landing: on "snap" when she says it (the curve drops to zero on the word), else on "gravel builds"
  { const h = find(['snap straight to zero', 'snap straight', 'snap', 'straight to zero'], C.gravel.t); C.land = h && h.t < C.gravel.end + 4 ? { name: 'the gravel landing', phrase: said(h.i, h.n), t: h.t, end: h.end, i: h.i, at: h.i } : C.gravel; }
  C.next = cue('the next morning', ['Next morning'], { after: C.land.end });
  C.zero = cue('the ledger', ['Zero cloud calls', '0 cloud calls', 'cloud calls'], { after: C.next.end });
  C.step = cue('the closing card', ['Next step'], { after: C.zero.end });
  // the optional extra line ("And when the model got a note backwards in testing, the Python harness caught it."): she may or may not have recorded it
  const OPT = (() => { const h = find(['got a note backwards', 'note backwards', 'harness caught it', 'backwards in testing'], C.next.end, C.zero.t); if (!h) return null; const a = sentenceStart(h.i), b = sentenceEnd(h.i); return { name: 'the optional line', phrase: said(a, b - a + 1), t: toks[a].start, end: toks[b].end }; })();

  // ---------------------------------------------------------------- what the recordings hold (before anything is captured)
  const day0 = index.find((x) => x.events === 0)?.name ?? stop('no recording of the state before the first run');
  const chaos = byPreset('chaos'), steering = byPreset('steering'), wb = byPreset('whiteboard'), promo = byPreset('promo');
  const trail = branch('Trailhead'), down = branch('Downtown'), bay = category(/service/i), bikes = category(/e-?bike/i), gravel = category(/gravel/i);
  const anomaly = lastRun(chaos).anomalies.find((a) => a.branch_id === trail.branch_id && a.category === bay.id) ?? stop(`${dayLabel(chaos)} has no anomaly for ${shop(trail.branch_id)} / ${bay.label} in this recording`);
  const typo = lastRun(chaos).alerts.find((a) => a.kind === 'QUARANTINED_TYPO') ?? stop(`${dayLabel(chaos)} has no quarantined typo in this recording`);
  const missing = lastRun(chaos).alerts.find((a) => a.kind === 'MISSING_REPORT') ?? stop(`${dayLabel(chaos)} has no missing report in this recording`);
  const sSteer = recs[steering].series[`${down.branch_id}|${bikes.id}`];
  if (!sSteer?.steered) stop(`${dayLabel(steering)} has no steered curve for ${shop(down.branch_id)} / ${bikes.label}`);
  const lower = sSteer.steered.filter((r, i) => r.p50 < sSteer.baseline[i]?.p50);
  if (!lower.length) stop(`${dayLabel(steering)}: the steered curve for ${shop(down.branch_id)} / ${bikes.label} never goes below the baseline, so "the forecast bends" has nothing to show`);
  const sWb = recs[wb].series[`${trail.branch_id}|${gravel.id}`];
  if (!lastRun(wb).feed.some((m) => m.branch_id === trail.branch_id && m.image)) stop(`${dayLabel(wb)} has no whiteboard photo from ${shop(trail.branch_id)}`);
  if (!sWb?.steered) stop(`${dayLabel(wb)} has no steered curve for ${shop(trail.branch_id)} / ${gravel.label}`);
  const alarms = falseAlarmsOf(lastRun(promo));
  if (!alarms.length) stop(`${dayLabel(promo)} has no prevented false alarm in this recording, so "no false alarm" has no badge to show`);
  const fa = alarms.find((a) => a.branch_id === down.branch_id && a.category === bay.id) ?? alarms[0];
  const L = recs[promo].ledger ?? stop(`${promo} carries no ledger`);
  if (L.cloud_calls !== 0) stop(`the ledger recorded with ${promo} says cloud_calls = ${L.cloud_calls}`);

  // ---------------------------------------------------------------- words versus screen (the screen is never changed to fit)
  // Checked against what she says in THIS recording: each statement is looked for, quoted as heard, and skipped if she no longer says it.
  const CARD = {
    title: 'Pacific Trail Cycles \u2014 100% Local AI Stack',
    sub: 'Qwen4-35B-A3B (Alibaba) + Chronos-3 Large (Amazon) + Python Harness',
    highlights: ['30/30 coding attempts (10 tasks x 3): 27 min vs. 72 min at low effort', '0 Cloud Calls', '$0.00 API Cost'],
    callout: 'Next up: Porting to Surface Laptop Ultra (RTX Spark)',
  };
  const say = (saidText, at, screen, ok) => mismatches.push({ said: saidText, at, screen, ok });
  const READ = "[read off the chart image by the script's author, not machine-checked]";
  const tasks = find(['coding tasks'], 0, C.meet.t);
  if (tasks && tasks.i > 0) {
    const each = find(['attempts each'], tasks.t, tasks.t + 5);
    const n = toks[tasks.i - 1].t, per = each && each.i > 0 ? toks[each.i - 1].t : null;
    const lastTok = each ? each.i + each.n : tasks.i + tasks.n;
    say(`"${said(tasks.i - 1, lastTok - (tasks.i - 1))}"`, toks[tasks.i - 1].start, `Chart 1 (on screen then) says: "Ten coding tasks on a small Python project, three attempts each", and counts "attempts that passed ... out of 30". That is 10 tasks and 30 attempts. ${READ}`, /^(10|ten)$/.test(n) && (per === null || /^(3|three)$/.test(per)));
  }
  const h30 = find(['30 for 30', 'thirty for thirty'], 0, C.meet.t);
  if (h30) say(`"${said(h30.i, h30.n)}"`, h30.t, 'Chart 1: Qwen4 35B-A3B "30 of 30" (attempts). [read off the chart image]', true);
  const h35 = find(['35 minutes versus 80'], 0, C.meet.t);
  if (h35) say(`"${said(h35.i, h35.n)}" (same score as Qwen 3.8, out of the box)`, h35.t, 'Chart 1: Qwen 3.8 27B "30 of 30"; time for all attempts 35 min (Qwen4) and 80 min (Qwen 3.8). [read off the chart image]', true);
  const h27 = find(['27 minutes instead of 72'], 0, C.meet.t);
  if (h27) say(`"${said(h27.i, h27.n)}" (at low reasoning effort)`, h27.t, 'Chart 2: Qwen4 low 27 min, Qwen 3.8 low 72 min. [read off the chart image]', true);
  const shops = find(['four shop', '4 shop'], C.meet.t, C.how.t);
  const shopsOk = anyState.branches.length === 4 && recs[day0].state.day_number === 180, shopsSee = `${anyState.branches.length} shops in the recordings; the first screen is ${recs[day0].state.label}.`;
  const gpusSee = `Stack card: "two used RTX 3090s (24 GB each). 0 cloud calls"; ${anyState.gpus.length} GPUs in the header.`;
  if (shops && sentenceStart(shops.i) === sentenceStart(C.offline.at)) say(`"${sentence(shops.i)}"`, shops.t, `${shopsSee} ${gpusSee}`, shopsOk && anyState.gpus.length === 2);
  else {
    if (shops) say(`"${sentence(shops.i)}"`, shops.t, shopsSee, shopsOk);
    say(`"${sentence(C.offline.at)}"`, C.offline.t, gpusSee, anyState.gpus.length === 2);
  }
  const typos = lastRun(chaos).alerts.filter((a) => a.kind === 'QUARANTINED_TYPO').length;
  const pySaid = sentence(C.python.at), plural = /\btypos\b/i.test(pySaid);
  say(`"${pySaid}"${plural ? ' (plural)' : ''}`, C.python.t, `${dayLabel(chaos)} has ${typos} quarantined typo${typos === 1 ? '' : 's'}: ${shop(typo.branch_id)} typed ${typo.reported_value}.`, plural ? typos > 1 : typos >= 1);
  const fMs = lastRun(chaos).stages.forecast.ms;
  const secs = find(['in three seconds', 'in 3 seconds', 'in seconds', 'seconds'], C.flags.t, C.text.t);
  const exact3 = !!secs && /three|3/.test(secs.phrase);
  const span3 = [sentenceStart(C.flags.at), sentenceEnd(secs ? secs.i : C.flags.at)];
  say(`"${said(span3[0], span3[1] - span3[0] + 1)}"`, C.flags.t, `${dayLabel(chaos)}: the Chronos-3 Math stage took ${(fMs / 1000).toFixed(1)} s in this recording, and that is the figure on its tile. The anomaly itself is real in the recording: ${shop(anomaly.branch_id)} / ${cat(anomaly.category)} actual ${anomaly.actual}, normal range ${anomaly.expected_p05} to ${anomaly.expected_p95}.`, exact3 ? Math.abs(fMs / 1000 - 3) <= 0.5 : fMs < 10_000);
  const eps = sSteer.statements.flatMap((st) => st.episodes);
  const span = eps.length ? [addDays(sSteer.sim_date, 1 + Math.min(...eps.map((e) => e[0]))), addDays(sSteer.sim_date, 1 + Math.max(...eps.map((e) => e[1])))] : null;
  const spanText = span ? `${WEEKDAY[span[0].getUTCDay()]} ${span[0].toISOString().slice(0, 10)} to ${WEEKDAY[span[1].getUTCDay()]} ${span[1].toISOString().slice(0, 10)}` : 'no days named';
  const tueThu = find(['Tuesday through Thursday', 'Tuesday to Thursday'], C.flip.end, C.then.t);
  const span4 = [sentenceStart(C.flip.at), sentenceEnd(tueThu ? tueThu.i : C.bends.at)];
  say(`"${said(span4[0], span4[1] - span4[0] + 1)}"`, C.bends.t, `${dayLabel(steering)}, ${shop(down.branch_id)} / ${bikes.label}: the translated statement names ${spanText}; the steered curve is below the baseline on ${lower.map((r) => r.date.slice(5)).join(', ')}.`, tueThu ? !!span && WEEKDAY[span[0].getUTCDay()] === 'Tuesday' && WEEKDAY[span[1].getUTCDay()] === 'Thursday' : lower.length > 0);
  const zeroDays = sWb.steered.filter((r) => r.p50 === 0);
  say(`"${sentence(C.gravel.at)}"`, C.gravel.t, zeroDays.length
    ? `${dayLabel(wb)}, ${shop(trail.branch_id)} / ${gravel.label}: the steered forecast is 0 on ${zeroDays.length} day(s), ${zeroDays[0].date} to ${zeroDays.at(-1).date}.`
    : `${dayLabel(wb)}, ${shop(trail.branch_id)} / ${gravel.label}: the steered forecast does NOT go to zero in this recording. It runs ${sWb.steered.map((r) => r.p50).join(', ')} against a numbers-only ${sWb.baseline.map((r) => r.p50).join(', ')} (lowest ${Math.min(...sWb.steered.map((r) => r.p50))}). The inbox card does show Qwen4 reading the photo; the chart does not snap to zero.`, zeroDays.length > 0);
  const saw = find(['saw it coming'], C.next.end, C.zero.t);
  say(`"${sentence(C.next.at)}${saw && sentenceStart(saw.i) !== sentenceStart(C.next.at) ? `. ${sentence(saw.i)}` : ''}"`, C.next.t, `${dayLabel(promo)}: false alarm prevented at ${shop(fa.branch_id)} / ${cat(fa.category)}: actual ${fa.actual}, steered forecast ${fa.steered_p50}, numbers-only ${fa.direction === 'above' ? `ceiling ${fa.numbers_only_p95}` : `floor ${fa.numbers_only_p05}`}.`, true);
  if (OPT) say(`"${OPT.phrase}" (the optional line)`, OPT.t, `Nothing on screen shows this and nothing contradicts it: the ${dayLabel(promo)} false-alarm state is held while she says it. It is a statement about testing, which the recordings do not hold, so this script cannot check it.`, true);
  const spend = find(['API spend'], C.zero.end, C.step.t);
  say(`"${sentence(C.zero.at)}${spend ? `. ${sentence(spend.i)}` : ''}"`, C.zero.t, `Ledger recorded with ${promo}: ${L.cloud_calls} cloud calls, $${Number(L.translations?.metered_api_cost_usd).toFixed(2)} metered API cost.`, L.cloud_calls === 0 && L.translations?.metered_api_cost_usd === 0);
  say(`Closing card: "${CARD.highlights[0]}"`, C.step.t, 'Chart 1 counts 30 attempts over ten tasks and Qwen4 passes all 30; chart 2 gives 27 min (Qwen4) against 72 min (Qwen 3.8) at low effort. [read off the chart images]', true);
  mismatches.sort((a, b) => a.at - b.at);

  // ---------------------------------------------------------------- the replay plans: every speed comes from the gaps between her cues
  const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);
  const r1 = (x) => Math.max(1, Math.round(x * 10) / 10);
  const r5 = (x) => Math.max(1, Math.round(x * 2) / 2);
  const up5 = (x) => Math.max(1, Math.ceil(x * 2 - 1e-9) / 2);
  const LAG = 0.1;                 // a recording takes about this long to load and start after it is asked for
  // Day 181: one speed up to the quarantined typo, so the badge shows as she says "Python quarantines"; a hold on it until
  // she turns to Chronos-3; then a second speed that lands on the anomaly at "slump".
  const b3 = (() => {
    const start = C.how.t - 0.1, land = C.slump.t - 0.25, end = runSeconds(chaos);
    if (land - start - LAG < 2) stop(`the voiceover leaves ${(land - start).toFixed(1)} s between "${C.how.phrase}" and "${C.slump.phrase}": too little to replay ${dayLabel(chaos)}`);
    const typoRec = (events(chaos).find((e) => e.type === 'validated' && e.status === 'QUARANTINED_TYPO')?.dt_ms ?? stop(`${chaos} has no "validated" event for the quarantined typo`)) / 1000;
    const typoBy = C.python.t + 0.1, resume = Math.max(C.flags.t - 0.15, typoBy + 0.2);
    const two = typoBy - start - LAG >= 1.5 && land - resume >= 1.0;
    if (!two) { const sp = r1(end / (land - start - LAG)); return { start, land, end, typoRec, two, a: sp, b: sp }; }
    return { start, land, end, typoRec, two, typoBy, resume, a: r1(typoRec / (typoBy - start - LAG)), b: r1((end - typoRec) / (land - resume)) };
  })();
  // Day 182: quick to stage 4, slow through stage 4 (the part she narrates) with a short hold on its feed, quicker to the end.
  const b4 = (() => {
    const start = C.text.t - 0.25, land = C.drop.t - 0.2, win = land - start - LAG;
    const tA = stageAt(steering, 'translate', 'stage_start'), tB = stageAt(steering, 'translate', 'stage_done'), end = runSeconds(steering);
    const HOLD = 0.7;
    const secA = Math.min(clamp(0.12 * win, 0.6, 1.5), Math.max(0.4, C.here.t - 0.5 - start - LAG));   // the feed is up before she says "Here"
    const secC = clamp(0.15 * win, 0.75, 1.8);
    const secB = win - secA - secC - HOLD;
    if (secB < 1.5) stop(`the voiceover leaves ${(land - start).toFixed(1)} s between "${C.text.phrase}" and "${C.drop.phrase}": too little to replay ${dayLabel(steering)} and hold on its stage 4 feed`);
    const a = r5(tA / secA), b = r5((tB - tA) / secB);
    const feedBy = start + LAG + tA / a;
    const c = up5((end - tB) / Math.max(0.4, land - (feedBy + HOLD + (tB - tA) / b)));
    const p0 = clamp(C.here.t + 0.25, feedBy + 0.4, feedBy + 0.8 * ((tB - tA) / b));       // held while stage 4 is still running
    return { start, land, end, tA, tB, a, b, c, feedBy, pause: [p0, p0 + HOLD] };
  })();
  // Day 183: one speed, landing as she says "snap straight to zero".
  const b5 = (() => {
    const start = C.then.t - 0.2, land = C.land.t - 0.45, end = runSeconds(wb);
    if (land - start - LAG < 1.5) stop(`the voiceover leaves ${(land - start).toFixed(1)} s between "${C.then.phrase}" and "${C.gravel.phrase}": too little to replay ${dayLabel(wb)}`);
    return { start, land, end, speed: up5(end / (land - start - LAG)) };
  })();
  // The "Under the Hood" drawer covers the chart. It may open once the steered curve has been up for 2 s AND she has finished
  // the sentence about the bend, and it has to be shut before Day 183 starts. It is shown only if that leaves 1.6 s.
  const DRAWER_MIN = 1.6;
  const bendDone = toks[sentenceEnd(C.bends.at)].end;
  const drawerWindow = (curveOn) => { const open = Math.max(curveOn + 2.0, bendDone + 0.15), close = b5.start - 0.45; return { open, close, room: close - open, fits: close - open >= DRAWER_MIN, bendDone }; };

  // ---------------------------------------------------------------- captions
  // What she says, in short lines. Only the spelling of names is corrected; nothing is reworded.
  const caps = [];
  {
    // whisper splits "Chronos -3", "3 .8", "four -shop", "100 %": glue those pieces back on first
    const ws = [];
    for (const w of words) { if (ws.length && /^[-.%]/.test(w.word)) { ws.at(-1).word += w.word; ws.at(-1).end = w.end; } else ws.push({ ...w }); }
    const LIMIT = 56;           // two lines of about 28 characters: readable on a phone
    const text = (a) => a.map((x) => x.word).join(' ');
    // a sentence that is too long for one caption is cut near its middle, at a comma when there is one near enough
    const split = (a) => {
      const t = text(a);
      if (t.length <= LIMIT || a.length < 2) return [a];
      let best = -1, score = Infinity, len = 0;
      for (let i = 0; i < a.length - 1; i++) {
        len += a[i].word.length + (i ? 1 : 0);
        const rest = t.length - len - 1;
        if (len < 14 || rest < 14) continue;
        // not between "RTX" and "3090", "100%" and "offline", "Surface" and "Laptop", or after a little word that leads into the next one
        const clings = /^(RTX|Surface|Laptop|AWS|Pacific|Trail|Qwen|a|an|the|of|to|in|on|at|its|my|one|two|and|for|about|with|from|into)$/i.test(a[i].word) || /%$/.test(a[i].word) || /^\d+$/.test(a[i].word) || (/^\d/.test(a[i + 1].word) && !/[,.;:]$/.test(a[i].word));
        const s = Math.abs(len - rest) - (/,$/.test(a[i].word) ? 18 : 0) + (clings ? 30 : 0);
        if (s < score) { score = s; best = i; }
      }
      if (best < 0) best = Math.floor(a.length / 2) - 1;
      return [...split(a.slice(0, best + 1)), ...split(a.slice(best + 1))];
    };
    let sentence = [];
    const done = () => { for (const part of split(sentence)) caps.push({ start: part[0].start, end: part.at(-1).end, text: text(part) }); sentence = []; };
    ws.forEach((w, i) => { sentence.push(w); const next = ws[i + 1]; if (/[.!?]$/.test(w.word) || !next || next.start - w.end > 0.6) done(); });
    // a word or two left on its own by a pause ("So ... then I decided") joins the caption that follows it
    for (let i = 0; i < caps.length - 1; i++) {
      const c = caps[i], n = caps[i + 1];
      if (c.text.length < 8 && !/[.!?]$/.test(c.text) && n.start - c.end < 1.2 && c.text.length + 1 + n.text.length <= LIMIT + 6) { caps.splice(i, 2, { start: c.start, end: n.end, text: `${c.text} ${n.text}` }); i--; }
    }
  }
  const two = (t) => { if (t.length <= 34) return t; const mid = t.length / 2; let best = -1; for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i; return best < 0 ? t : `${t.slice(0, best)}\n${t.slice(best + 1)}`; };
  const stamp = (s) => { const ms = Math.round(s * 1000); const p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
  const srt = caps.map((c, i) => { const end = Math.min(Math.max(c.end + 0.15, c.start + 0.9), i + 1 < caps.length ? caps[i + 1].start - 0.04 : audioLen); return `${i + 1}\n${stamp(c.start)} --> ${stamp(end)}\n${two(fix(c.text))}\n`; }).join('\n');
  const unsure = words.filter((w) => w.p < 0.6).map((w) => `"${w.word}" at ${tc(w.start)} (confidence ${w.p.toFixed(2)})`);
  const respelled = [...new Set(caps.flatMap((c) => NAMES.filter(([re]) => { re.lastIndex = 0; return re.test(c.text); }).map(([re, to]) => `${to}`)))];

  if (PLAN_ONLY) {
    console.log(`voiceover ${audioLen.toFixed(2)} s, sha256 ${audioSha.slice(0, 8)}, ${words.length} words (${method})`);
    console.log(`pauses: ${PAUSES.list.length} of 0.3 s or more at ${PAUSES.noise} dB; ${cleaned.moved.length} words moved off a pause (largest ${Math.max(0, ...cleaned.moved.map((m) => Math.abs(m.shift))).toFixed(2)} s): ${cleaned.moved.filter((m) => Math.abs(m.shift) >= 0.3).map((m) => `${m.word} ${tc(m.from)} -> ${tc(m.to)}`).join('; ')}`);
    console.log(`left out as recogniser noise: ${cleaned.noise.join('; ') || 'nothing'}\n`);
    for (const [k, c] of Object.entries(C)) console.log(`cue ${k.padEnd(8)} ${tc(c.t)}  "${c.phrase}"`);
    console.log(`optional line: ${OPT ? `present at ${tc(OPT.t)} to ${tc(OPT.end)}: "${OPT.phrase}"` : 'not in this recording'}`);
    console.log(`\n${dayLabel(chaos)}: ${b3.end.toFixed(1)} s recorded in ${(b3.land - b3.start).toFixed(1)} s: ${b3.two ? `${b3.a}x to the typo (by ${tc(b3.typoBy)}), hold to ${tc(b3.resume)}, then ${b3.b}x` : `${b3.a}x throughout`}`);
    console.log(`${dayLabel(steering)}: ${b4.end.toFixed(1)} s recorded in ${(b4.land - b4.start).toFixed(1)} s: ${b4.a}x to stage 4 (by ${tc(b4.feedBy)}), ${b4.b}x through it with a hold ${tc(b4.pause[0])} to ${tc(b4.pause[1])}, ${b4.c}x after`);
    const dw = drawerWindow(C.flip.t + 0.4);
    console.log(`drawer: could open ${tc(dw.open)} (curve on about ${tc(C.flip.t + 0.4)}, bend sentence ends ${tc(dw.bendDone)}), must close ${tc(dw.close)}: room ${dw.room.toFixed(2)} s, needs ${DRAWER_MIN} s: ${dw.fits ? 'shown' : 'not shown'}`);
    console.log(`${dayLabel(wb)}: ${b5.end.toFixed(1)} s recorded in ${(b5.land - b5.start).toFixed(1)} s: ${b5.speed}x`);
    console.log('\nwords versus screen:');
    for (const m of mismatches) console.log(`  ${m.ok ? 'agrees   ' : 'DISAGREES'} ${tc(m.at)} ${m.said}\n      ${m.screen.slice(0, 200)}`);
    console.log(`\ncaptions (${caps.length}):\n${srt.replace(/\n\n/g, '\n').split('\n').filter((l) => l && !/^\d+$/.test(l)).join('\n')}`);
    console.log(`\ntranscript: ${heardText}`);
    throw new PlanOnly();
  }

  // ---------------------------------------------------------------- server and browser
  const answers = async (url) => { try { const r = await fetch(`${url}/fixtures/index.json`, { signal: AbortSignal.timeout(2500) }); return r.ok; } catch { return false; } };
  let base = process.env.BASE;
  if (!base && (await answers('http://127.0.0.1:5173'))) base = 'http://127.0.0.1:5173';
  if (!base) {
    const { createServer } = await import('vite');
    server = await createServer({ root, server: { port: 5183, strictPort: false, host: '127.0.0.1' }, logLevel: 'warn' });
    await server.listen();
    base = server.resolvedUrls.local[0].replace(/\/$/, '');
  }
  for (const opts of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) { try { browser = await chromium.launch(opts); break; } catch { /* next */ } }
  if (!browser) throw new Error('No Chromium found. Run: npx playwright install chromium');
  console.log(`voiceover ${audioLen.toFixed(2)} s, ${words.length} words (${method})\nserver: ${base}\n`);

  // ---------------------------------------------------------------- the two chart slides and the closing card
  const ctx0 = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const p0 = await ctx0.newPage();
  const slides = [];
  for (const [i, f] of ['coding_benchmark_copilot_cli.png', 'coding_benchmark_copilot_cli_low_effort.png'].entries()) {
    const src = path.join(project, 'docs', f);
    if (!fs.existsSync(src)) stop(`chart not found: ${src}`);
    await p0.setContent(`<!doctype html><html><body style="margin:0;width:${W}px;height:${H}px;background:${INK};display:grid;place-items:center;overflow:hidden"><img id="chart" src="data:image/png;base64,${fs.readFileSync(src).toString('base64')}" style="max-width:${W - 144}px;max-height:${H - 81}px;border-radius:14px;box-shadow:0 0 0 1px #334155,0 30px 80px rgba(0,0,0,.55)"></body></html>`);
    await p0.waitForFunction(() => document.getElementById('chart').complete && document.getElementById('chart').naturalWidth > 0);
    const g = await p0.evaluate(() => { const im = document.getElementById('chart'); const b = im.getBoundingClientRect(); return { nw: im.naturalWidth, nh: im.naturalHeight, w: b.width, h: b.height, l: b.left, t: b.top, r: b.right, b: b.bottom }; });
    if (Math.abs(g.w / g.h - g.nw / g.nh) > 0.002 || g.l < 0 || g.t < 0 || g.r > W || g.b > H) stop(`${f} would be distorted or cropped on its slide`);
    checks.push(`${f} is shown whole and undistorted on its slide`);
    slides.push(path.join(parts, `slide_${i + 1}.png`));
    await p0.screenshot({ path: slides[i] });
  }
  // the closing card, in the control room's own type and colours (the app page is loaded for its fonts, then replaced)
  await p0.goto(`${base}/?capture=1&replay=${day0}`);
  await p0.waitForSelector('[data-testid="recorded-pill"]');
  await p0.evaluate((c) => {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    document.body.innerHTML = `
      <div id="card" style="position:fixed;inset:0;background:radial-gradient(1200px 700px at 50% 38%, #12233f 0%, #0B1120 62%);color:#F8FAFC;font-family:'Archivo Variable','Segoe UI',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;overflow:hidden">
        <div style="position:absolute;inset:28px;border:1px solid #1F2937;border-radius:18px"></div>
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:38px">
          <svg width="46" height="46" viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="none" stroke="#F8FAFC" stroke-width="1.6"/><circle cx="17" cy="17" r="10.5" fill="none" stroke="#334155" stroke-width="1" stroke-dasharray="1.5 3"/><path d="M7 22 L13 13.5 L17.5 18.5 L21.5 11 L27 16" fill="none" stroke="#22D3EE" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span style="font-family:'JetBrains Mono Variable',monospace;font-size:20px;color:#A8B5C7">// Local AI Ops</span>
        </div>
        <h1 id="title" style="margin:0;font-size:66px;line-height:1.08;font-weight:800;font-stretch:112%;letter-spacing:-0.015em;text-align:center;white-space:nowrap">${esc(c.title)}</h1>
        <div style="width:150px;height:4px;border-radius:2px;background:#22D3EE;margin:34px 0 30px"></div>
        <p id="sub" style="margin:0;font-size:31px;font-weight:600;color:#CBD5E1;text-align:center;white-space:nowrap">${esc(c.sub)}</p>
        <div id="hl" style="display:flex;gap:18px;margin-top:58px">
          ${c.highlights.map((h, i) => `<span style="border:1.5px solid ${i === 0 ? '#22D3EE' : '#10B981'};color:${i === 0 ? '#22D3EE' : '#10B981'};background:${i === 0 ? 'rgba(34,211,238,.09)' : 'rgba(16,185,129,.10)'};border-radius:999px;padding:14px 26px;font-size:27px;font-weight:700;white-space:nowrap">${esc(h)}</span>`).join('')}
        </div>
        <p id="callout" style="position:absolute;bottom:92px;margin:0;font-size:28px;font-weight:600;color:#F8FAFC;white-space:nowrap"><span style="color:#22D3EE">\u2192</span>&nbsp; ${esc(c.callout)}</p>
      </div>`;
  }, CARD);
  await p0.evaluate(() => document.fonts.ready);
  await sleep(500);
  const fits = await p0.evaluate(() => ['title', 'sub', 'hl', 'callout'].map((id) => { const b = document.getElementById(id).getBoundingClientRect(); return b.left >= 40 && b.right <= innerWidth - 40 && b.top >= 40 && b.bottom <= innerHeight - 40; }));
  if (fits.includes(false)) stop('the closing card text does not fit inside the 1920x1080 frame');
  const cardText = (await p0.locator('#card').innerText()).replace(/\s+/g, ' ');
  for (const t of [CARD.title, CARD.sub, ...CARD.highlights, CARD.callout]) if (!cardText.includes(t)) stop(`the closing card is missing "${t}"`);
  checks.push('the closing card carries its four lines, word for word, inside the frame');
  const cardPng = path.join(parts, 'closing_card.png');
  await p0.screenshot({ path: cardPng });
  await ctx0.close();

  // ---------------------------------------------------------------- the app, in one continuous capture on the voiceover's clock
  const T = (id) => `[data-testid="${id}"]`;
  const PILL = T('recorded-pill');
  const A0 = C.meet.t - X / 2;                // the audio time at which the app capture begins
  const A1 = C.step.t + X / 2;                // and ends
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  const frames = [], writes = [];
  cdp.on('Page.screencastFrame', (f) => {
    const file = path.join(work, `f${String(frames.length).padStart(6, '0')}.png`);
    frames.push({ ts: f.metadata.timestamp, file });
    writes.push(fs.promises.writeFile(file, Buffer.from(f.data, 'base64')));
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const now = () => Date.now() / 1000;
  let T0 = 0;                                  // wall time of audio time 0
  const at = () => now() - T0;                 // the audio (= video) time right now
  const late = [];
  /** wait for an audio time; a cue that has already gone by is noted, not hidden */
  const until = async (t, what) => { const d = t - at(); if (d < -0.3) late.push(`${what}: its moment (${tc(t)}) had passed by ${(-d).toFixed(2)} s when the screen was ready`); await sleep(Math.max(0, d * 1000)); };
  const must = (ok, what) => { if (!ok) stop(what); checks.push(what); };
  const appear = async (selector, what, timeout = 20_000) => { try { await page.waitForSelector(selector, { timeout }); } catch { stop(`${what} did not appear within ${timeout / 1000} s`); } checks.push(`${what} is on screen`); return at(); };
  const status = async (name, st, timeout = 30_000) => { try { await page.waitForSelector(`${PILL}[data-replay-name="${name}"][data-replay-status="${st}"]`, { timeout }); } catch { stop(`recording ${name} did not reach "${st}" within ${timeout / 1000} s`); } return at(); };
  const pills = [];
  const honest = async (where) => {
    const pill = (await page.locator(PILL).count()) ? (await page.locator(PILL).innerText()).replace(/\s+/g, ' ').trim() : '';
    if (!pill.startsWith('Recorded live run')) stop(`the "Recorded live run" pill is not on screen ${where}`);
    const layer = await page.locator(PILL).evaluate((el) => { const cs = getComputedStyle(el); const b = el.getBoundingClientRect(); return { z: Number(cs.zIndex), opacity: Number(cs.opacity), inside: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, clean: document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight }; });
    if (!(layer.z >= 60) || layer.opacity < 1 || !layer.inside) stop(`the "Recorded live run" pill could be covered, dimmed or off screen ${where}`);
    if (!layer.clean) stop(`the stage is not a clean ${W}x${H} ${where}`);
    if (errors.length) stop(`the page threw an error: ${errors[0]}`);
    pills.push({ t: at(), where, pill });
    return pill;
  };
  const row = (beat, c, visual, vt, by = false) => rows.push({ beat, cue: c.phrase, ct: c.t, ce: c.end, visual, vt, by });
  const cap = (fn, ...args) => page.evaluate(([f, a]) => window.__capture[f](...a), [fn, args]);

  try {
    await page.goto(`${base}/?capture=1&replay=${day0}`);
    await status(day0, 'finished');
    await page.evaluate(() => document.fonts.ready);
    await sleep(1500);
    await honest('on the opening screen');
    await cdp.send('Page.startScreencast', { format: 'png', maxWidth: W, maxHeight: H, everyNthFrame: 1 });
    for (const t0 = Date.now(); frames.length < 4 && Date.now() - t0 < 5000;) await sleep(50);
    if (!frames.length) stop('the browser produced no screencast frames');
    await sleep(400);
    const startT = now();
    T0 = startT - A0;

    // ---- beat 2: Day 180, the Stack card
    await until(C.offline.t - 0.12, 'opening the Stack card');
    await page.click(T('stack-button'));
    const tStack = await appear(T('stack-modal'), 'the Stack card');
    row('2', C.offline, 'Stack card opens', tStack);
    const stackText = (await page.locator(T('stack-modal')).innerText()).replace(/\s+/g, ' ');
    for (const [a, b] of [['GPU 1', 'Qwen4'], ['GPU 0', 'Chronos-3'], ['CPU', 'Python']]) must(stackText.includes(a) && stackText.includes(b), `the Stack card shows ${a} with ${b}`);
    await honest('on the Stack card');
    await until(C.watches.t - 0.1, 'closing the Stack card');
    await page.keyboard.press('Escape');
    await page.waitForSelector(T('stack-modal'), { state: 'detached', timeout: 5000 });
    // a key press leaves a keyboard focus ring on the Stack button: take the focus away, or the ring is in every later frame
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    row('2', C.watches, 'Stack card closes: branch inbox and the reorder / staffing cards in view', at());
    must((await page.locator(T('card-reorder')).count()) === 1 && (await page.locator(T('card-peak')).count()) === 1 && (await page.locator(T('inbox-stats')).count()) > 0, 'the branch inbox and the two bottom cards are in view after the Stack card closes');
    await honest('on the Day 180 dashboard');

    // ---- beat 3: Day 181 replays: to the quarantined typo, a hold on it, then on to the anomaly
    await until(b3.start, 'starting the Day 181 replay');
    await cap('open', chaos, { speed: b3.a, mode: 'play', branch: trail.branch_id, category: bay.id, plan: b3.two ? [{ at: b3.typoRec * 1000 + 40, speed: b3.b }] : [] });
    const t3 = await status(chaos, 'playing', 8000);
    row('3', C.how, `${dayLabel(chaos)} replay starts (${b3.two ? `${b3.a}x to the quarantined typo, ${b3.b}x after it` : `${b3.a}x`})`, t3);
    const at3a = (rec) => t3 + rec / b3.a;
    const parse3 = [at3a(stageAt(chaos, 'parse', 'stage_start')), at3a(Math.min(stageAt(chaos, 'parse', 'stage_done'), b3.typoRec))];
    row('3', C.reads, `stage 2, Qwen4 Parse, is running (it runs ${tc(parse3[0])} to ${tc(parse3[1])})`, Math.min(Math.max(C.reads.t, parse3[0]), parse3[1]), true);
    try { await page.waitForFunction((sel) => /quarantined typo/i.test(document.querySelector(sel)?.textContent ?? ''), T(`inbox-${typo.branch_id}`), { timeout: 30_000 }); } catch { stop(`the quarantined typo never showed on the ${shop(typo.branch_id)} card during the replay`); }
    const tTypo = at();
    row('3', C.python, `Python Guard: "Quarantined typo" appears on the ${shop(typo.branch_id)} card`, tTypo);
    let hold3 = null, tResume = tTypo, recHeld = b3.typoRec;
    if (b3.two && b3.resume - at() > 0.3) {
      await cap('pause');
      recHeld = (await cap('status')).t / 1000;
      await appear(`${PILL}[data-replay-status="paused"]`, 'the paused state on the quarantined typo', 3000);
      const held = at();
      await honest('on the held quarantined typo');
      await until(b3.resume, 'resuming the Day 181 replay');
      await cap('resume');
      tResume = at();
      hold3 = [held, tResume];
    }
    const at3b = (rec) => tResume + Math.max(0, rec - recHeld) / b3.b;
    row('3', C.flags, `stage 5, Chronos-3 Math, runs (${tc(at3b(stageAt(chaos, 'forecast', 'stage_start')))} to ${tc(at3b(stageAt(chaos, 'forecast', 'stage_done')))})`, at3b(stageAt(chaos, 'forecast', 'stage_start')), true);
    await status(chaos, 'finished', (b3.end / Math.min(b3.a, b3.b) + 25) * 1000);
    await appear(`${T('chart')}[data-series^="${trail.branch_id}|${bay.id}|"][data-anomaly]`, `the red anomaly on the ${shop(trail.branch_id)} / ${bay.label} chart`, 8000);
    row('3', C.slump, `landed on ${shop(trail.branch_id)} / ${bay.label}: red anomaly on the chart`, at());
    const drawn = await page.locator(T('chart')).getAttribute('data-anomaly');
    must(drawn === `actual ${anomaly.actual}, normal range ${anomaly.expected_p05} to ${anomaly.expected_p95}`, `the chart marks the recorded anomaly (${drawn})`);
    const typoCard = (await page.locator(T(`inbox-${typo.branch_id}`)).innerText()).replace(/\s+/g, ' ');
    must(/quarantined typo/i.test(typoCard) && typoCard.includes(String(typo.reported_value)), `the ${shop(typo.branch_id)} card shows the quarantined typo (typed ${typo.reported_value})`);
    must(/missing report/i.test(await page.locator(T(`inbox-${missing.branch_id}`)).innerText()), `the ${shop(missing.branch_id)} card shows the missing report`);
    await honest('on the Day 181 anomaly');

    // ---- beat 4: Day 182: quick to stage 4, slow through it with a hold on the feed, quicker to the end (see b4 above)
    const start4 = b4.start, t4a = b4.tA, t4b = b4.tB, end4 = b4.end, pause4 = b4.pause, plan4 = { a: b4.a, b: b4.b, c: b4.c };
    await until(start4, 'starting the Day 182 replay');
    await cap('steerDefault', false);
    await cap('open', steering, { speed: plan4.a, mode: 'play', branch: down.branch_id, category: bikes.id, plan: [{ at: t4a * 1000, speed: plan4.b }, { at: t4b * 1000, speed: plan4.c }] });
    const t4 = await status(steering, 'playing', 8000);
    row('4', C.text, `${dayLabel(steering)} replay starts (${plan4.a}x to stage 4, ${plan4.b}x through stage 4, ${plan4.c}x after it)`, t4);
    const tFeed = await appear(T('translation-feed'), 'the stage 4 translation feed', 15_000);
    const feedText = (await page.locator(T('translation-feed')).innerText()).replace(/\s+/g, ' ');
    must(/No AWS Bedrock/.test(feedText), 'the stage 4 feed says "No AWS Bedrock"');
    await until(pause4[0], 'pausing on the stage 4 feed');
    const st4 = await cap('status');
    must(st4.status === 'playing' && st4.t / 1000 >= t4a && st4.t / 1000 <= t4b, `the replay is inside stage 4 when it is paused (recorded time ${(st4.t / 1000).toFixed(1)} s; stage 4 runs ${t4a.toFixed(1)} to ${t4b.toFixed(1)} s)`);
    await cap('pause');
    await appear(`${PILL}[data-replay-status="paused"]`, 'the paused state', 3000);
    row('4', C.here, `stage 4 feed on screen since ${tc(tFeed)}; replay held on it ${tc(pause4[0])} to ${tc(pause4[1])}`, Math.max(tFeed, Math.min(C.here.t, pause4[0])), true);
    must((await page.locator(`${T('translation-feed')} article`).count()) > 0, 'the stage 4 feed shows at least one shop note');
    await honest('on the paused stage 4 feed');
    await until(pause4[1], 'resuming the Day 182 replay');
    await cap('resume');
    await status(steering, 'finished', (end4 / Math.min(plan4.b, plan4.c) + 20) * 1000);
    await appear(`${T('chart')}[data-series^="${down.branch_id}|${bikes.id}|"][data-steered="yes"]`, `the ${shop(down.branch_id)} / ${bikes.label} chart with a steered forecast`, 8000);
    await appear(`${T('steer-toggle')}[data-on="false"]`, 'Text Steering, OFF', 3000);
    row('4', C.drop, `landed on ${shop(down.branch_id)} / ${bikes.label} with Text Steering OFF (numbers-only baseline alone)`, at());
    await honest('on the Text Steering OFF chart');
    await until(C.flip.t - 0.12, 'flipping Text Steering on');
    await page.click(T('steer-toggle'));
    const tOn = await appear(`${T('steer-toggle')}[data-on="true"]`, 'Text Steering, ON', 3000);
    row('4', C.flip, 'Text Steering flips ON (the cyan curve fades in over 0.38 s)', tOn);
    await honest('on the Text Steering ON chart');
    const curveOn = tOn + 0.38;
    const dw = drawerWindow(curveOn);
    await until(Math.min(Math.max(curveOn + 0.5, C.bends.t + 0.5), dw.open - 0.25, C.then.t - 1.2), 'taking the thumbnail');
    await page.screenshot({ path: OUT.thumb });
    const drawer = { ...dw, shown: false };
    if (dw.fits) {
      await until(dw.open, 'opening the "Under the Hood" drawer');
      await page.click(T('node-translate'));
      drawer.tOpen = await appear(T('steering-drawer'), 'the "Under the Hood: Local Steering" drawer', 5000);
      must(/Under the Hood: Local Steering/.test(await page.locator(T('steering-drawer')).innerText()), 'the drawer is titled "Under the Hood: Local Steering"');
      row('4', { phrase: `(the pause after "${sentence(C.bends.at).split(' ').slice(-3).join(' ')}")`, t: dw.open, end: dw.close }, `"Under the Hood: Local Steering" drawer opens (the steered curve had been up ${(drawer.tOpen - curveOn).toFixed(1)} s)`, drawer.tOpen);
      await honest('on the "Under the Hood" drawer');
      await until(dw.close, 'closing the "Under the Hood" drawer');
      await page.click(`${T('steering-drawer')} header button`);
      await page.waitForSelector(T('steering-drawer'), { state: 'detached', timeout: 5000 });
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
      drawer.tClose = at();
      drawer.shown = true;
    }

    // ---- beat 5: Day 183, then the next morning
    const speed5 = b5.speed;
    await until(b5.start, 'starting the Day 183 replay');
    await cap('steerDefault', true);
    await cap('open', wb, { speed: speed5, mode: 'play', branch: trail.branch_id, category: gravel.id });
    const t5 = await status(wb, 'playing', 8000);
    row('5', C.then, `${dayLabel(wb)} replay starts (${speed5}x)`, t5);
    const thumbSel = `${T(`inbox-${trail.branch_id}`)} img[alt="Whiteboard photo"]`;
    const tThumb = await appear(thumbSel, `the whiteboard thumbnail on the ${shop(trail.branch_id)} card`, 15_000);
    row('5', C.wb, `whiteboard thumbnail on the ${shop(trail.branch_id)} card`, tThumb, true);
    await status(wb, 'finished', (runSeconds(wb) / speed5 + 20) * 1000);
    await appear(`${T('chart')}[data-series^="${trail.branch_id}|${gravel.id}|"][data-steered="yes"]`, `the ${shop(trail.branch_id)} / ${gravel.label} chart with a steered forecast`, 8000);
    row('5', C.land, `landed on ${shop(trail.branch_id)} / ${gravel.label}${zeroDays.length ? ': steered forecast at 0' : ' (the steered forecast is NOT at 0 in this recording: see the mismatches)'}`, at());
    must(await page.locator(thumbSel).evaluate((img) => img.complete && img.naturalWidth > 0 && getComputedStyle(img).display !== 'none'), `the whiteboard thumbnail is loaded and showing on the ${shop(trail.branch_id)} card`);
    await honest('on the Day 183 landing');
    await until(C.next.t - 0.1, 'cutting to the next morning');
    await cap('open', promo, { mode: 'finished', branch: fa.branch_id, category: fa.category });
    await status(promo, 'finished', 15_000);
    const tFa = await appear(`${T('chart')}[data-series^="${fa.branch_id}|${fa.category}|"][data-false-alarm="shown"]`, `the green "False alarm prevented" badge on the ${shop(fa.branch_id)} / ${cat(fa.category)} chart`, 8000);
    row('5', C.next, `cut to ${dayLabel(promo)}, ${shop(fa.branch_id)} / ${cat(fa.category)}: green "False alarm prevented" on the chart and in the brief`, tFa);
    await appear(T('false-alarm-brief'), 'the green "False alarm prevented" card in the ops brief', 5000);
    const card = (await page.locator(T('false-alarm-brief')).first().innerText()).replace(/\s+/g, ' ');
    must(card.includes(`actual ${fa.actual}`) && card.includes(`steered forecast of ${fa.steered_p50}`), `the brief card states the recorded false alarm (${card})`);
    await honest('on the Day 184 false alarm');

    if (OPT) {
      await until(OPT.t + 0.4, 'the optional line');
      must((await page.locator(`${T('chart')}[data-false-alarm="shown"]`).count()) === 1 && (await page.locator(T('false-alarm-brief')).count()) > 0, `the ${dayLabel(promo)} false-alarm state is still on screen during the optional line`);
      await honest('during the optional line');
      row('5', OPT, `${dayLabel(promo)} false-alarm state, still held (nothing new is shown for this line)`, tFa, true);
    }

    // ---- beat 6: the ledger
    await until(C.zero.t - 0.12, 'opening the Sovereign Ledger');
    await page.click(T('local-badge'));
    const tLedger = await appear(T('ledger-headline'), 'the Sovereign Ledger popover', 8000);
    row('6', C.zero, 'Sovereign Ledger opens over its scrim', tLedger);
    const ledgerText = (await page.locator(T('ledger-popover')).innerText()).replace(/\s+/g, ' ');
    must((await page.locator(T('ledger-scrim')).count()) === 1, 'the scrim is behind the ledger');
    must(/0 model calls left this machine/.test(ledgerText), 'the ledger reads "0 model calls left this machine"');
    must(ledgerText.includes('$0.00 metered API cost'), 'the ledger reads "$0.00 metered API cost"');
    must(!/this recording's last run only/.test(ledgerText), 'the ledger is the recorded one, not a derived fallback');
    await honest('on the Sovereign Ledger');
    await until(A1, 'the end of the app capture');
    const endT = now();
    await honest('at the end of the app capture');
    await sleep(350);
    await cdp.send('Page.stopScreencast');
    await Promise.all(writes);
    R = { startT, endT, hold3, late, pause4, drawer, curveOn };
  } finally {
    await ctx.close();
  }
  frames.sort((a, b) => a.ts - b.ts);

  // ---------------------------------------------------------------- 3. picture: the app segment, then the whole cut
  const inside = frames.filter((f) => f.ts > R.startT && f.ts < R.endT);
  const before = frames.filter((f) => f.ts <= R.startT).at(-1) ?? frames[0];
  const seq = [{ ...before, ts: R.startT }, ...inside];
  const list = ['ffconcat version 1.0'];
  seq.forEach((f, i) => list.push(`file '${fwd(f.file)}'`, `duration ${Math.max((i + 1 < seq.length ? seq[i + 1].ts : R.endT) - f.ts, 0.001).toFixed(6)}`));
  list.push(`file '${fwd(seq.at(-1).file)}'`);
  fs.writeFileSync(path.join(work, 'app.ffconcat'), list.join('\n'));
  const appMp4 = path.join(parts, 'app_segment.mp4');
  console.log(`app capture: ${(R.endT - R.startT).toFixed(2)} s, ${seq.length} frames (${(seq.length / (R.endT - R.startT)).toFixed(1)} a second). Encoding ...`);
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', path.join(work, 'app.ffconcat'), '-vf', `fps=${FPS},${TO_YUV}`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', '-r', String(FPS), ...COLOR, '-an', appMp4], 'encoding the app segment');
  const appLen = probe(appMp4).format;

  // ---- audio: loudness, two passes, to a new file
  const m1 = run('ffmpeg', ['-hide_banner', '-nostats', '-i', AUDIO, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], 'measuring the voiceover loudness').stderr;
  const meas = JSON.parse(m1.slice(m1.lastIndexOf('{'), m1.lastIndexOf('}') + 1));
  ffmpeg(['-i', AUDIO, '-af', `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${meas.input_i}:measured_TP=${meas.input_tp}:measured_LRA=${meas.input_lra}:measured_thresh=${meas.input_thresh}:offset=${meas.target_offset}:linear=true:print_format=summary`, '-ar', '48000', '-c:a', 'pcm_s24le', OUT.audio], 'normalising the voiceover');
  const m2 = run('ffmpeg', ['-hide_banner', '-nostats', '-i', OUT.audio, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], 'checking the normalised voiceover').stderr;
  const after = JSON.parse(m2.slice(m2.lastIndexOf('{'), m2.lastIndexOf('}') + 1));

  // ---- the cut: chart 1 -> chart 2 -> app -> card -> black, with the voiceover (padded by the fade's length)
  const total = audioLen + TAIL;
  const xChart = { start: C.matched.t - 0.15, d: 0.5 };      // chart 2 is half in 0.1 s after the cue starts
  const s1Len = xChart.start + xChart.d, s2Len = (C.meet.t + X / 2) - xChart.start, cardLen = total - (C.step.t - X / 2);
  const fc = [
    `[0:v]${TO_YUV},fps=${FPS},settb=AVTB[a]`, `[1:v]${TO_YUV},fps=${FPS},settb=AVTB[b]`, `[2:v]fps=${FPS},format=yuv420p,settb=AVTB[c]`, `[3:v]${TO_YUV},fps=${FPS},settb=AVTB[d]`,
    `[a][b]xfade=transition=fade:duration=${xChart.d}:offset=${xChart.start.toFixed(3)}[ab]`,
    `[ab][c]xfade=transition=fade:duration=${X}:offset=${(C.meet.t - X / 2).toFixed(3)}[abc]`,
    `[abc][d]xfade=transition=fade:duration=${X}:offset=${(C.step.t - X / 2).toFixed(3)},fade=t=out:st=${audioLen.toFixed(3)}:d=${TAIL}[v]`,
    `[4:a]apad=pad_dur=${TAIL},aresample=48000[au]`,
  ];
  ffmpeg(['-loop', '1', '-framerate', String(FPS), '-t', s1Len.toFixed(3), '-i', slides[0], '-loop', '1', '-framerate', String(FPS), '-t', s2Len.toFixed(3), '-i', slides[1], '-i', appMp4, '-loop', '1', '-framerate', String(FPS), '-t', cardLen.toFixed(3), '-i', cardPng, '-i', OUT.audio,
    '-filter_complex', fc.join(';'), '-map', '[v]', '-map', '[au]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), ...COLOR, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', total.toFixed(3), '-movflags', '+faststart', OUT.video], 'encoding the final video');
  const P = probe(OUT.video);

  // ---------------------------------------------------------------- 4. captions (built before the capture; written here)
  fs.writeFileSync(OUT.srt, srt);

  // ---------------------------------------------------------------- 5. quality control
  const qa = [];
  const want = (ok, what) => { qa.push(`${ok ? 'PASS' : 'FAIL'}: ${what}`); if (!ok) failure ??= new Stop(`quality check failed: ${what}`); };
  want(P.v.width === W && P.v.height === H && P.v.fps === `${FPS}/1` && P.v.codec === 'h264' && P.v.pix === 'yuv420p', `video is ${P.v.width}x${P.v.height}, ${P.v.fps} fps, ${P.v.codec}, ${P.v.pix}`);
  want(P.a.codec === 'aac' && P.a.rate === 48000, `audio is ${P.a.codec}, ${P.a.rate} Hz, ${P.a.channels} channels, ${Math.round(P.a.bitrate / 1000)} kb/s`);
  want(Math.abs(P.v.duration - P.a.duration) <= 0.2, `video stream ${P.v.duration.toFixed(3)} s, audio stream ${P.a.duration.toFixed(3)} s (difference ${Math.abs(P.v.duration - P.a.duration).toFixed(3)} s)`);
  want(Math.abs(appLen - (A1 - A0)) < 0.12, `the app segment is ${appLen.toFixed(2)} s for a ${(A1 - A0).toFixed(2)} s slot`);
  // loudnorm with a -1.5 dBTP ceiling cannot always reach -14 LUFS on a voice with tall peaks without squashing it: the
  // check is that it got louder, near the target, and under the ceiling; the figure it reached is reported as it is
  want(Number(after.input_i) > Number(meas.input_i) + 3 && Math.abs(Number(after.input_i) + 14) <= 2.5 && Number(after.input_tp) <= -1.0, `normalised voiceover measures ${after.input_i} LUFS integrated (target -14), true peak ${after.input_tp} dBTP (source was ${meas.input_i} LUFS, ${meas.input_tp} dBTP)`);
  // one full-size frame per beat, and twelve for the contact sheet
  const ev = (re) => rows.find((r) => re.test(r.visual))?.vt;
  const mid = (a) => (a[0] + a[1]) / 2;
  const shots = [
    ['beat1_chart_shipped_defaults', 4.0, '1 chart, shipped defaults'], ['beat1_chart_low_effort', C.matched.t + 2.0, '1 chart, matched low effort'],
    ['beat2_day180', C.meet.t + 1.5, '2 Day 180 control room'], ['beat2_stack', ev(/Stack card opens/) + 1.5, '2 Stack card'],
    ['beat3_replay', ev(/replay starts \(/) + 2.5, '3 Day 181 replaying'],
    ...(R.hold3 ? [['beat3_typo_held', mid(R.hold3), '3 quarantined typo, held']] : []),
    ['beat3_anomaly', ev(/red anomaly/) + 1.2, '3 anomaly, typo, missing report'],
    ['beat4_stage4_feed', mid(R.pause4), '4 stage 4 feed, held'], ['beat4_steering_off', C.flip.t - 0.5, '4 Text Steering OFF'],
    ['beat4_steering_on', Math.min(C.flip.t + 2.2, (R.drawer.shown ? R.drawer.tOpen : b5.start) - 0.2), '4 Text Steering ON'],
    ...(R.drawer.shown ? [['beat4_drawer', (R.drawer.tOpen + R.drawer.tClose) / 2 + 0.2, '4 Under the Hood drawer']] : []),
    ['beat5_whiteboard', C.next.t - 0.6, '5 Day 183 whiteboard day'], ['beat5_false_alarm', Math.min(C.next.t + 2.5, (OPT ? OPT.t : C.zero.t) - 0.4), '5 Day 184 false alarm prevented'],
    ...(OPT ? [['beat5_optional_line', mid([OPT.t, OPT.end]), '5 Day 184 held (optional line)']] : []),
    ['beat6_ledger', Math.min(C.zero.t + 3.0, C.step.t - 0.5), '6 Sovereign Ledger'], ['beat7_card', C.step.t + 4.0, '7 closing card'], ['end_fade', audioLen + TAIL - 0.1, 'fade to black'],
  ];
  const qcDir = path.join(pack, 'qc_final');
  fs.rmSync(qcDir, { recursive: true, force: true }); fs.mkdirSync(qcDir, { recursive: true });
  for (const [name, t] of shots) ffmpeg(['-ss', t.toFixed(3), '-i', OUT.video, '-frames:v', '1', path.join(qcDir, `${name}.png`)], `extracting ${name}`);
  const sheetShots = shots.filter(([n]) => !/beat3_replay|end_fade/.test(n));
  const ctxS = await browser.newContext({ viewport: { width: 2400, height: 1500 }, deviceScaleFactor: 1 });
  const ps = await ctxS.newPage();
  const cells = sheetShots.map(([name, t, label]) => { ffmpeg(['-ss', t.toFixed(3), '-i', OUT.video, '-frames:v', '1', '-vf', 'scale=784:-1', '-q:v', '2', path.join(work, `${name}.jpg`)], 'making a contact sheet frame'); return `<figure style="margin:0"><img src="data:image/jpeg;base64,${fs.readFileSync(path.join(work, `${name}.jpg`)).toString('base64')}" style="display:block;width:784px;border:1px solid #334155;border-radius:6px"><figcaption style="margin-top:6px;font:600 19px 'Segoe UI',sans-serif;color:#F8FAFC"><span style="font-family:Consolas,monospace;color:#22D3EE">${tc(t)}</span>&nbsp; beat ${label}</figcaption></figure>`; });
  await ps.setContent(`<!doctype html><html><body style="margin:0;background:${INK};padding:18px 16px"><div style="font:700 24px 'Segoe UI',sans-serif;color:#F8FAFC;margin:0 0 14px">pacific_trail_linkedin_final.mp4 &nbsp;<span style="font-weight:400;color:#CBD5E1">${P.format.toFixed(2)} s, one frame per beat transition, time in the video</span></div><div style="display:grid;grid-template-columns:repeat(3,784px);gap:16px 8px">${cells.join('')}</div></body></html>`);
  await ps.waitForFunction(() => [...document.images].every((im) => im.complete));
  await ps.screenshot({ path: OUT.sheet, fullPage: true });
  await ctxS.close();

  // ---------------------------------------------------------------- the manifest
  const table = [
    { beat: '1', cue: C.start.phrase, ct: 0, visual: 'chart 1 (shipped defaults) on screen', vt: 0 },
    { beat: '1', cue: C.matched.phrase, ct: C.matched.t, visual: `crossfade to chart 2 (low effort), ${xChart.d} s long, half-way point`, vt: xChart.start + xChart.d / 2 },
    { beat: '2', cue: C.meet.phrase, ct: C.meet.t, visual: `crossfade to the ${dayLabel(day0)} control room, ${X} s long, half-way point`, vt: C.meet.t },
    ...rows,
    { beat: '7', cue: C.step.phrase, ct: C.step.t, visual: `crossfade to the closing card, ${X} s long, half-way point`, vt: C.step.t },
    { beat: '7', cue: 'end of the voiceover', ct: audioLen, visual: `fade to black begins (${TAIL} s)`, vt: audioLen },
  ];
  // more than 0.3 s off its cue is flagged; a thing that only has to be on screen by its cue is flagged only when late
  const flag = (r) => { const d = r.vt - r.ct; if (r.by ? d <= 0.3 : Math.abs(d) <= 0.3) return r.by && d < -0.3 ? 'already on screen' : ''; return `**${d > 0 ? 'late' : 'early'} by more than 0.3 s**${r.ce && r.vt <= r.ce + 0.1 && d > 0 ? ` (still inside the phrase, which ends ${tc(r.ce)})` : ''}`; };
  const md = [];
  md.push('# Final cut manifest: pacific_trail_linkedin_final.mp4', '');
  md.push(`Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by \`npm run final\` (frontend\\scripts\\final-cut.mjs) from \`media_pack\\voiceover.mp3\` (${audioLen.toFixed(2)} s, sha256 ${audioSha.slice(0, 8)}) and the recordings in \`fixtures\\\`: ${index.map((x) => x.name).join(', ')}.`, '');
  md.push('Every app shot is a replay of a recorded real run and carries the on-screen "Recorded live run" pill (with the replay speed while a day is replayed, and "paused" while it is held). Nothing on screen was changed to fit the voiceover.', '');
  const bad = mismatches.filter((m) => !m.ok);
  md.push('## For the owner to decide: where the words and the screen disagree', '');
  if (!bad.length) md.push('None found.', '');
  else { md.push('The screen was left as the recordings and the charts have it. Each of these is hers to settle (change the words, re-record the day, or accept it):', ''); bad.forEach((m, i) => md.push(`${i + 1}. At ${tc(m.at)} she says ${m.said}. On screen: ${m.screen}`)); md.push(''); }
  if (R.late.length) md.push('Cues the screen was not ready for in time:', '', ...R.late.map((l) => `- ${l}`), '');
  md.push('## Files', '', '| File | What | Length | Size |', '|---|---|---|---|');
  md.push(`| \`pacific_trail_linkedin_final.mp4\` | ${P.v.width}x${P.v.height}, ${FPS} fps, H.264 CRF 18, yuv420p, AAC ${Math.round(P.a.bitrate / 1000)} kb/s ${P.a.rate / 1000} kHz, faststart | video ${P.v.duration.toFixed(2)} s, audio ${P.a.duration.toFixed(2)} s | ${(P.bytes / 1e6).toFixed(1)} MB |`);
  md.push(`| \`pacific_trail_linkedin_final.srt\` | ${caps.length} captions | | |`, '| `linkedin_thumbnail.png` | Day 182, Text Steering ON, 1920x1080, a direct screenshot of the page during the capture | | |', `| \`qa_contact_sheet.png\` | ${sheetShots.length} frames, one per beat transition, with their times | | |`, `| \`voiceover_loudnorm.wav\` | the voiceover normalised to ${after.input_i} LUFS (true peak ${after.input_tp} dBTP); \`voiceover.mp3\` is untouched | ${audioLen.toFixed(2)} s | |`, '| `qc_final\\` | one full-size frame per beat, cut from the final file | | |', '| `final_parts\\` | the two chart slides, the closing card, and the app segment before the final encode | | |', '');
  md.push('## Voiceover timing', '', `- Length: **${audioLen.toFixed(3)} s** (ffprobe). The video is ${TAIL} s longer for the fade to black; the audio stream is padded with ${TAIL} s of silence so the two streams end together.`, `- Method: word timestamps from **${transcript.model}**, ${method}. Nothing was downloaded, and neither the audio nor the transcript left this machine.`, `- Word times are corrected against the audio. The recogniser stretches the word after a pause back over the pause, so each word's edges are moved to the speech using the ${PAUSES.list.length} pauses of 0.3 s or more that ffmpeg finds (silencedetect at ${PAUSES.noise} dB): ${cleaned.moved.length} words moved by 0.1 s or more, the largest by ${Math.max(0, ...cleaned.moved.map((m) => Math.abs(m.shift))).toFixed(2)} s (${cleaned.moved.filter((m) => Math.abs(m.shift) >= 0.3).map((m) => `"${m.word}" ${tc(m.from)} to ${tc(m.to)}`).join('; ') || 'none over 0.3 s'}).`, `- Left out as recogniser noise (words it gave under 15% confidence with no length; not in the captions, not used for cues): ${cleaned.noise.join('; ') || 'none'}.${cleaned.noise.length ? ' Worth a listen at that spot to confirm nothing is said there.' : ''}`, `- Loudness: source ${meas.input_i} LUFS integrated, true peak ${meas.input_tp} dBTP, range ${meas.input_lra} LU. Normalised (two passes, loudnorm I=-14 TP=-1.5 LRA=11) to ${after.input_i} LUFS, true peak ${after.input_tp} dBTP.${Math.abs(Number(after.input_i) + 14) > 0.5 ? ' It stops short of -14 because the recording has tall peaks: with the -1.5 dBTP ceiling the filter will not push it further without squashing it. Raising it more is a mastering decision (a limiter), not made here.' : ''}`, '');
  md.push('## Beat table', '', 'Cue time is when she starts the phrase. Visual time is when the thing was on screen, measured during the capture (crossfades: by construction). A positive difference means the picture came after the word. Rows marked "already on screen" are things that only had to be there by the cue.', '', '| Beat | Spoken cue | Cue | Visual event | Visual | Difference | |', '|---|---|---|---|---|---|---|');
  for (const r of table) { const d = r.vt - r.ct; md.push(`| ${r.beat} | "${r.cue}" | ${tc(r.ct)} | ${r.visual} | ${tc(r.vt)} | ${signed(d)} | ${flag(r)} |`); }
  md.push('', '## Replay speeds', '', 'Every speed is worked out from the time the voiceover leaves between its cues, so a take with longer pauses replays the days more slowly. The pill shows the speed, or "paused", in every frame.', '',
    `- ${dayLabel(chaos)} (${b3.end.toFixed(1)} s recorded, ${(b3.land - b3.start).toFixed(1)} s of voiceover for it): ${b3.two ? `${b3.a}x up to the quarantined typo${R.hold3 ? `, held on it from ${tc(R.hold3[0])} to ${tc(R.hold3[1])}` : ''}, then ${b3.b}x to the anomaly` : `${b3.a}x throughout`}.`,
    `- ${dayLabel(steering)} (${b4.end.toFixed(1)} s recorded, ${(b4.land - b4.start).toFixed(1)} s of voiceover for it): ${b4.a}x up to stage 4, ${b4.b}x through stage 4 with a ${(R.pause4[1] - R.pause4[0]).toFixed(1)} s hold on its feed, ${b4.c}x after it.`,
    R.drawer.shown
      ? `- The "Under the Hood" drawer is open from ${tc(R.drawer.tOpen)} to ${tc(R.drawer.tClose)}; the steered curve had been on screen for ${(R.drawer.tOpen - R.curveOn).toFixed(1)} s before it.`
      : `- The "Under the Hood" drawer is not shown. It covers the chart, so it may open only when the steered curve has been up for 2 s and she has finished the sentence about the bend (${tc(R.drawer.open)}; the curve came on at ${tc(R.curveOn)}, the sentence ends ${tc(R.drawer.bendDone)}), and it has to be shut before ${dayLabel(wb)} starts (${tc(R.drawer.close)}). That leaves ${R.drawer.room.toFixed(1)} s and it needs ${DRAWER_MIN} s: about ${(DRAWER_MIN - R.drawer.room).toFixed(1)} s more silence after that sentence would make room.`,
    `- ${dayLabel(wb)} (${b5.end.toFixed(1)} s recorded, ${(b5.land - b5.start).toFixed(1)} s of voiceover for it): ${b5.speed}x.`,
    `- ${dayLabel(promo)} is shown as its finished state (a cut inside the page), not replayed.`,
    `- The optional line ("And when the model got a note backwards in testing, the Python harness caught it."): ${OPT ? `she says it, ${tc(OPT.t)} to ${tc(OPT.end)} ("${OPT.phrase}"). The ${dayLabel(promo)} false-alarm state is held on screen while it plays; nothing new is shown for it.` : 'not in this recording.'}`, '');
  md.push('## All statements checked against the screen', '', '| At | She says | On screen | |', '|---|---|---|---|');
  for (const m of mismatches) md.push(`| ${tc(m.at)} | ${m.said} | ${m.screen.replace(/\|/g, '/')} | ${m.ok ? 'agrees' : '**DISAGREES**'} |`);
  md.push('', '## Transcript (as recognised, before the name spellings were corrected for the captions)', '', ...transcript.segments.map((s) => `- ${tc(s.start)} to ${tc(s.end)}  ${s.text}`), '');
  md.push('## Captions: what to check', '', `- Spellings corrected in the captions (names only, no rewording): ${respelled.join(', ') || 'none'}.`, ...(/\bbreak delay\b/i.test(heardText) ? ['- "break delay" was heard; the caption says "brake delay" (the whiteboard is about a brake shipment). Change it back if she means otherwise.'] : []), `- Words the recogniser was unsure of (confidence below 0.60): ${unsure.join('; ') || 'none'}.`, '- Numbers are written as digits ("30 for 30", "100% offline"), as the recogniser gives them.', '');
  md.push('## Quality checks', '', ...qa.map((q) => `- ${q}`), '', `Asserted on the page before holding (${checks.length}): ${checks.join('; ')}.`, '', `The "Recorded live run" pill was confirmed on screen, above every overlay, at: ${pills.map((p) => `${tc(p.t)} ${p.where.replace(/^on |^at /, '')} ("${p.pill}")`).join('; ')}.`, '');
  fs.writeFileSync(OUT.manifest, md.join('\n'));

  // ---------------------------------------------------------------- report
  console.log(`\n${'beat'.padEnd(5)}${'cue'.padEnd(34)}${'cue at'.padEnd(10)}${'visual at'.padEnd(11)}diff`);
  for (const r of table) console.log(`${r.beat.padEnd(5)}${`"${r.cue}"`.slice(0, 32).padEnd(34)}${tc(r.ct).padEnd(10)}${tc(r.vt).padEnd(11)}${signed(r.vt - r.ct)}  ${flag(r).replace(/\*\*/g, '').padEnd(1)}  ${r.visual.slice(0, 70)}`);
  console.log(`\nwords and screen disagree in ${bad.length} place(s):`);
  bad.forEach((m) => console.log(`  ${tc(m.at)} ${m.said}\n      ${m.screen.slice(0, 260)}`));
  if (R.late.length) console.log(`\nlate cues:\n  ${R.late.join('\n  ')}`);
  console.log(`\n${qa.join('\n')}`);
  console.log(`\n${OUT.video}  video ${P.v.duration.toFixed(2)} s, audio ${P.a.duration.toFixed(2)} s, ${(P.bytes / 1e6).toFixed(1)} MB\n${OUT.srt}  ${caps.length} captions\n${OUT.manifest}\n${OUT.thumb}\n${OUT.sheet}\n${OUT.audio}`);
} catch (e) {
  failure = e;
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
  fs.rmSync(work, { recursive: true, force: true });
}
if (failure instanceof PlanOnly) process.exit(0);
if (failure) {
  console.log(failure instanceof Stop ? `\nSTOPPED: ${failure.message}` : `\nFAILED: ${failure.stack ?? failure}`);
  process.exit(1);
}
