// Copies the recorded runs from ..\fixtures into public/fixtures for REPLAY MODE ONLY (?replay=<name>).
// Also writes index.json (the recordings in day order) and copies any whiteboard photo a recording points at,
// so the inbox thumbnail shows without a backend. The live path never reads any of this.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '..', '..', 'fixtures');
const assetsRoot = path.resolve(here, '..', '..', 'sample_assets');
const out = path.resolve(here, '..', 'public', 'fixtures');

if (!fs.existsSync(src)) {
  console.warn(`[fixtures] ${src} not found, replay mode will have nothing to play`);
  process.exit(0);
}
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
// start clean, so a recording that was renamed or removed upstream cannot linger in the copy
for (const f of fs.readdirSync(out)) if (f.endsWith('.json')) fs.rmSync(path.join(out, f));
const names = fs.readdirSync(src).filter((f) => f.endsWith('.json')).sort();
const index = [];
const skipped = [];
for (const f of names) {
  const text = fs.readFileSync(path.join(src, f), 'utf8');
  const j = JSON.parse(text);
  // only recordings are copied and listed: other JSON kept beside them (a check report, notes) has no `state`
  if (f.startsWith('_') || !j || typeof j !== 'object' || !j.state) { skipped.push(f); continue; }
  fs.writeFileSync(path.join(out, f), text);
  index.push({ name: f.replace(/\.json$/, ''), label: j.state?.label ?? null, preset: j.preset ?? null, events: (j.events ?? []).length });
  for (const m of j.state?.last_run?.feed ?? []) {
    if (!m.image) continue;
    const full = path.resolve(m.image);
    if (full.startsWith(assetsRoot) && fs.existsSync(full)) fs.copyFileSync(full, path.join(out, 'assets', path.basename(full)));
  }
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
console.log(`[fixtures] copied ${index.length} recordings to public/fixtures${skipped.length ? ` (not recordings, left out: ${skipped.join(', ')})` : ''}`);
