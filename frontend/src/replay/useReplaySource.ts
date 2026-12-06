// REPLAY MODE (only reachable through ?replay=<recording>): plays one recorded run from public/fixtures.
// The recording's events go through the same reducer the live stream uses, on their recorded dt_ms timeline
// (optionally faster with &speed=). Until the run finishes the screen shows the previous recording's state,
// which is what the live screen showed at that moment; afterwards it shows this recording's state and series.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Clock, LedgerView, ReplayConfig, ReplayInfo, Selection, Source } from '../data/source';
import { initialRun, runReducer } from '../run/reducer';
import type { AppState, Ledger, Recording } from '../types';

type Listing = ReplayInfo['recordings'];
const START_DELAY_MS = 1200;

async function load<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url);
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

/** A recording made before the ledger existed: what one recorded run can vouch for, and nothing else.
 *  The network lines (endpoints, offline mode, credentials, open connections) are not in such a recording, so they stay empty. */
function deriveLedger(state: AppState): Ledger {
  const roles: Record<number, string> = { 1: 'Qwen4', 0: 'Chronos-3' };
  const out: Ledger = {
    cloud_calls: state.calls?.cloud ?? null,
    gpu_memory: [...(state.gpus ?? [])].sort((a, b) => b.gpu - a.gpu).map((g) => ({ gpu: g.gpu, role: roles[g.gpu] ?? `GPU ${g.gpu}`, used_mib: g.used_mib, total_mib: g.total_mib })),
  };
  const lr = state.last_run;
  if (!lr) return out;
  const notes = lr.translation_notes ?? [];
  return {
    ...out,
    local_calls: lr.local_calls ?? null,
    processed_locally: {
      pos_exports: lr.feed.filter((m) => m.pos).length,
      pos_rows: lr.feed.reduce((n, m) => n + (m.pos ? Object.keys(m.pos.units ?? {}).length : 0), 0),
      typed_emails: lr.feed.filter((m) => !m.pos && m.note).length,
      manager_notes: lr.feed.filter((m) => m.pos && m.note).length,
      whiteboard_photos: lr.feed.filter((m) => m.image).length,
    },
    translations: {
      by_qwen4: notes.filter((n) => !n.cached && !n.carried_forward).length,
      step_shifted_from_cache: notes.filter((n) => n.carried_forward).length,
      // the same two constants /api/ledger reports: the prompt size was measured once, and no metered API exists in this setup
      prompt_chars_each: 65000,
      metered_api_cost_usd: 0,
    },
  };
}

interface Loaded { cfg: ReplayConfig; rec: Recording; before: Recording | null }

export function useReplaySource(sel: Selection | null, cfg: ReplayConfig): Source {
  // what is on screen: a recording, the one before it, and the settings it was opened with
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [recordings, setRecordings] = useState<Listing>([]);
  // the playback status, and the recording it belongs to (a status left over from the previous recording counts as "loading")
  const [st, setSt] = useState<{ s: ReplayInfo['status']; of: Recording | null }>({ s: 'loading', of: null });
  const [paused, setPaused] = useState(false);
  const [played, setPlayed] = useState(false);
  const [speedShown, setSpeedShown] = useState(cfg.speed);
  const [run, dispatch] = useReducer(runReducer, initialRun);
  const [round, restart] = useReducer((x: number) => x + 1, 0);
  // the replay clock, in recorded milliseconds: `base` plus, while it runs, the wall time since `wall` times the speed
  const tl = useRef<{ base: number; wall: number | null }>({ base: 0, wall: null });
  const speedNow = useRef(cfg.speed);
  const begin = useRef<(() => void) | null>(null);
  const held = useRef(false);

  const clock: Clock = useMemo(() => ({ now: () => tl.current.base + (tl.current.wall == null ? 0 : (performance.now() - tl.current.wall) * speedNow.current) }), []);
  // a new speed from this instant: the clock is re-based so that recorded time does not jump
  const setSpeed = useCallback((speed: number) => {
    if (!(speed > 0)) return;
    tl.current = { base: clock.now(), wall: tl.current.wall == null ? null : performance.now() };
    speedNow.current = speed;
    setSpeedShown(speed);
  }, [clock]);

  useEffect(() => {
    let dead = false;
    (async () => {
      const [list, r] = await Promise.all([load<Listing>('/fixtures/index.json'), load<Recording>(`/fixtures/${encodeURIComponent(cfg.name)}.json`)]);
      if (dead) return;
      setRecordings(list ?? []);
      if (!r) { setSt({ s: 'missing', of: null }); return; }
      const i = (list ?? []).findIndex((x) => x.name === cfg.name);
      const prev = i > 0 && (r.events ?? []).length ? await load<Recording>(`/fixtures/${encodeURIComponent(list![i - 1].name)}.json`) : null;
      if (dead) return;
      setLoaded({ cfg, rec: r, before: prev });
    })();
    return () => { dead = true; };
  }, [cfg]);

  useEffect(() => {
    if (!loaded) return;
    const { rec } = loaded;
    const { speed, mode, capture } = loaded.cfg;
    const plan = [...(loaded.cfg.plan ?? [])].sort((a, b) => a.at - b.at);
    const events = rec.events ?? [];
    const set = (s: ReplayInfo['status']) => setSt({ s, of: rec });
    dispatch({ ev: { type: 'reset' }, at: 0 });
    tl.current = { base: 0, wall: null };
    speedNow.current = speed;
    setSpeedShown(speed);
    begin.current = null;
    held.current = false;
    setPaused(false);
    setPlayed(false);
    if (!events.length) { set('finished'); return; }
    const last = events[events.length - 1].dt_ms ?? 0;
    // capture mode: the end state at once, every event applied in order (so the GPU trail and the stage times are the recorded ones)
    if (mode === 'finished') {
      for (const ev of events) dispatch({ ev, at: ev.dt_ms ?? 0 });
      tl.current = { base: last, wall: null };
      set('finished');
      return;
    }
    set('ready');
    let i = 0;
    let pump: number | undefined;
    let timer: number | undefined;
    const go = () => {
      begin.current = null;
      tl.current = { base: 0, wall: performance.now() };
      setPlayed(true);
      set('playing');
      pump = window.setInterval(() => {
        const now = clock.now();
        while (plan.length && now >= plan[0].at) setSpeed(plan.shift()!.speed);
        while (i < events.length && (events[i].dt_ms ?? 0) <= now) {
          dispatch({ ev: events[i], at: events[i].dt_ms ?? 0 });
          i++;
        }
        if (i >= events.length) {
          window.clearInterval(pump);
          tl.current = { base: last, wall: null };
          set('finished');
        }
      }, 40);
    };
    // capture mode 'ready': hold the screen as it was before this run until start() is called
    if (mode === 'ready') begin.current = go;
    else timer = window.setTimeout(go, capture ? 0 : START_DELAY_MS);
    return () => { begin.current = null; window.clearTimeout(timer); window.clearInterval(pump); };
  }, [loaded, round, clock, setSpeed]);

  const start = useCallback(() => { begin.current?.(); }, []);
  const pause = useCallback(() => {
    if (tl.current.wall == null) return;
    tl.current = { base: clock.now(), wall: null };
    held.current = true;
    setPaused(true);
  }, [clock]);
  const resume = useCallback(() => {
    if (!held.current) return;
    held.current = false;
    tl.current = { base: tl.current.base, wall: performance.now() };
    setPaused(false);
  }, []);

  const rec = loaded?.rec ?? null;
  const before = loaded?.before ?? null;
  // a status that belongs to the recording that was on screen before this one is not this one's status
  const status: ReplayInfo['status'] = st.s === 'missing' ? 'missing' : rec && st.of === rec ? st.s : 'loading';
  const finished = status === 'finished';
  const state: AppState | null = !rec ? null : finished ? rec.state : (before?.state ?? { ...rec.state, last_run: null });
  const key = sel ? `${sel.branch}|${sel.category}` : '';
  const series = !rec ? null : finished ? (rec.series[key] ?? null) : (before?.series[key] ?? null);

  const shown = !rec ? null : finished ? rec : before;
  const ledgerView: LedgerView = shown?.ledger
    ? { ledger: shown.ledger, scope: 'recording' }
    : { ledger: state ? deriveLedger(state) : null, scope: 'derived' };

  return {
    mode: 'replay',
    state,
    series,
    run,
    clock,
    problem: status === 'missing' ? `No recording named "${cfg.name}" in public/fixtures. Run "npm run fixtures", then pick one of the recordings listed above.` : null,
    notice: null,
    canAct: false,
    starting: false,
    step: () => {},
    inject: () => {},
    uploadWhiteboard: () => {},
    reset: () => {},
    customNote: async () => 'Live mode only: a recording cannot run a new day.',
    loadLedger: async () => ledgerView,
    imageUrl: (path) => `/fixtures/assets/${encodeURIComponent(path.split(/[\\/]/).pop() ?? '')}`,
    replay: {
      // while the next recording is still being fetched, the screen (and so the name reported) is the previous one's
      name: loaded?.cfg.name ?? cfg.name,
      speed: loaded ? speedShown : cfg.speed,
      status: loaded && loaded.cfg !== cfg && status !== 'missing' ? 'loading' : status,
      recordings,
      restart,
      capture: !!cfg.capture,
      paused,
      played,
      start,
      pause,
      resume,
      setSpeed,
    },
  };
}
