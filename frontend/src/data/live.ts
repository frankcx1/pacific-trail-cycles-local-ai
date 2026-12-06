// The normal path: GET /api/state + /api/series, POST the controls, and one EventSource on /api/stream.
// Nothing in this file knows about recordings.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { initialRun, runReducer } from '../run/reducer';
import type { AppState, Ledger, PipelineEvent, Series } from '../types';
import type { Clock, LedgerView, Selection, Source } from './source';

const clock: Clock = { now: () => performance.now() };

async function getJSON<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  return (await r.json()) as T;
}

export function useLiveSource(sel: Selection | null): Source {
  const [state, setState] = useState<AppState | null>(null);
  const [series, setSeries] = useState<Series | null>(null);
  const [run, dispatch] = useReducer(runReducer, initialRun);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [version, bump] = useReducer((x: number) => x + 1, 0);
  const [posting, setPosting] = useState(false);
  // the API answers "started" at once, but the run's first event can be a second or two behind it
  const [starting, setStarting] = useState(false);
  const startTimer = useRef<number | undefined>(undefined);
  const noticeTimer = useRef<number | undefined>(undefined);

  const say = useCallback((text: string) => {
    setNotice(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 6000);
  }, []);

  // state: on load, after every run / reset, and on a slow retry while the API is unreachable
  useEffect(() => {
    let dead = false;
    let retry: number | undefined;
    const load = () =>
      getJSON<AppState>('/api/state')
        .then((s) => { if (!dead) { setState(s); setProblem(null); } })
        .catch(() => {
          if (dead) return;
          setProblem('The API is not answering on /api. Start the backend (port 8000, or the one VITE_API points at).');
          retry = window.setTimeout(load, 3000);
        });
    load();
    return () => { dead = true; window.clearTimeout(retry); };
  }, [version]);

  // series for the selected pair
  useEffect(() => {
    if (!sel) return;
    let dead = false;
    getJSON<Series>(`/api/series?branch=${encodeURIComponent(sel.branch)}&category=${encodeURIComponent(sel.category)}`)
      .then((s) => { if (!dead) setSeries(s); })
      .catch(() => { /* the state loader reports an unreachable API */ });
    return () => { dead = true; };
  }, [sel?.branch, sel?.category, version]);

  // the event stream
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onmessage = (m) => {
      let ev: PipelineEvent;
      try { ev = JSON.parse(m.data) as PipelineEvent; } catch { return; }
      dispatch({ ev, at: clock.now() });
      if (ev.type === 'run_start' || ev.type === 'stage_start' || ev.type === 'run_error' || ev.type === 'run_done') setStarting(false);
      if (ev.type === 'run_done' || ev.type === 'reset' || ev.type === 'run_error') bump();
    };
    // a reconnect may have missed a run_done, so reload then (the first open needs nothing: state is already loading)
    let opened = false;
    es.onopen = () => { if (opened) bump(); opened = true; };
    return () => es.close();
  }, []);

  const post = useCallback(async (url: string, init: RequestInit, what: string, startsRun = true) => {
    setPosting(true);
    try {
      const r = await fetch(url, { method: 'POST', ...init });
      if (r.ok && startsRun) {
        setStarting(true);
        window.clearTimeout(startTimer.current);
        startTimer.current = window.setTimeout(() => setStarting(false), 20000);
      }
      if (r.status === 409) say('A run is already in progress.');
      else if (!r.ok) {
        const body = (await r.json().catch(() => null)) as { detail?: string } | null;
        say(`${what} was refused: ${body?.detail ?? `HTTP ${r.status}`}`);
      }
    } catch {
      say(`${what} did not reach the API.`);
    } finally {
      setPosting(false);
    }
  }, [say]);

  // the custom-note bar shows its own errors inline, so this one does not use the toast
  const customNote = useCallback(async (branchId: string, text: string): Promise<string | null> => {
    setPosting(true);
    try {
      const r = await fetch('/api/custom-note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ branch_id: branchId, text }) });
      if (r.ok) {
        setStarting(true);
        window.clearTimeout(startTimer.current);
        startTimer.current = window.setTimeout(() => setStarting(false), 20000);
        return null;
      }
      if (r.status === 409) return 'A run is already in progress.';
      const body = (await r.json().catch(() => null)) as { detail?: unknown } | null;
      return `The note was refused: ${typeof body?.detail === 'string' ? body.detail : `HTTP ${r.status}`}`;
    } catch {
      return 'The note did not reach the API.';
    } finally {
      setPosting(false);
    }
  }, []);

  const loadLedger = useCallback(async (): Promise<LedgerView> => {
    try {
      return { ledger: await getJSON<Ledger>('/api/ledger'), scope: 'live' };
    } catch {
      return { ledger: null, scope: 'live', problem: 'The ledger did not load: /api/ledger is not answering.' };
    }
  }, []);

  const busy = posting || starting || run.phase === 'running' || !!state?.running;
  return {
    mode: 'live',
    state,
    series: series && sel && series.branch === sel.branch && series.category === sel.category ? series : null,
    run,
    clock,
    problem,
    notice,
    canAct: !!state && !busy,
    starting,
    step: () => post('/api/step', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ preset: 'normal' }) }, 'Step'),
    inject: (preset) => post(`/api/inject/${preset}`, {}, 'The preset'),
    uploadWhiteboard: (file) => {
      const body = new FormData();
      body.append('file', file);
      void post('/api/upload-whiteboard', { body }, 'The upload');
    },
    reset: () => post('/api/reset', {}, 'Reset', false),
    customNote,
    loadLedger,
    imageUrl: (path) => `/api/image?path=${encodeURIComponent(path)}`,
  };
}
