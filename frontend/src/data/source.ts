import { useEffect, useReducer } from 'react';
import type { RunLive } from '../run/reducer';
import type { AppState, Ledger, Series } from '../types';

/** Time the run's timers tick on: real milliseconds live, recorded milliseconds in replay. */
export interface Clock { now: () => number }

export interface Selection { branch: string; category: string }

/** How a recording is put on screen. 'play' is the normal replay. The other two exist for capture mode (?capture=1):
 *  'ready' holds the screen as it was before the run until start() is called; 'finished' shows the end state at once. */
export type ReplayMode = 'play' | 'ready' | 'finished';
export interface ReplayConfig {
  name: string;
  speed: number;
  mode: ReplayMode;
  capture: boolean;
  /** capture mode: change the playback speed when the replay clock reaches these recorded times (ms), in order */
  plan?: { at: number; speed: number }[];
}

export interface ReplayInfo {
  name: string;
  speed: number;
  status: 'loading' | 'missing' | 'ready' | 'playing' | 'finished';
  recordings: { name: string; label: string | null; preset: string | null; events: number }[];
  restart: () => void;
  /** ?capture=1: the presentation mode for recording video (no replay strip, a small "Recorded live run" pill instead) */
  capture: boolean;
  /** playback is held (capture mode only) */
  paused: boolean;
  /** this recording has been (or is being) played back, as opposed to being shown held or finished */
  played: boolean;
  start: () => void;
  pause: () => void;
  resume: () => void;
  /** change the playback speed from now on (capture mode); the pill shows the new speed */
  setSpeed: (speed: number) => void;
}

/** What the Sovereign Ledger popover shows, and where it came from. */
export interface LedgerView {
  ledger: Ledger | null;
  /** 'live' = GET /api/ledger; 'recording' = the ledger stored in the recording; 'derived' = worked out from one recorded run */
  scope: 'live' | 'recording' | 'derived';
  /** a plain sentence when the ledger could not be loaded */
  problem?: string;
}

/** Everything the control room renders from. Built by useLiveSource (API + SSE) or, only under ?replay=, useReplaySource. */
export interface Source {
  mode: 'live' | 'replay';
  state: AppState | null;
  series: Series | null;
  run: RunLive;
  clock: Clock;
  /** null = fine; otherwise a plain sentence to show */
  problem: string | null;
  notice: string | null;
  canAct: boolean;
  /** a control was accepted and the run's first event has not arrived yet */
  starting: boolean;
  step: () => void;
  inject: (preset: 'chaos' | 'steering' | 'promo' | 'whiteboard') => void;
  uploadWhiteboard: (file: File) => void;
  reset: () => void;
  /** Runs the next day with a note typed by the presenter. Resolves to null when the run was accepted, else to a sentence to show. */
  customNote: (branchId: string, text: string) => Promise<string | null>;
  loadLedger: () => Promise<LedgerView>;
  imageUrl: (path: string) => string;
  replay?: ReplayInfo;
}

/** Re-renders about ten times a second (or every `everyMs`) while `active`, and returns the clock's current time. */
export function useNow(clock: Clock, active: boolean, everyMs = 100): number {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(tick, everyMs);
    return () => window.clearInterval(id);
  }, [active, everyMs]);
  return clock.now();
}

/** ?branch=B02_TRAILHEAD&category=gravel_road pre-selects a chart (handy for links and screenshots). */
export function initialSelection(): Selection | null {
  const p = new URLSearchParams(window.location.search);
  const branch = p.get('branch');
  const category = p.get('category');
  return branch && category ? { branch, category } : null;
}
