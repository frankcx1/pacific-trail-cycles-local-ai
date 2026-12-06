import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { initialSelection } from '../data/source';
import { captureFlags } from '../lib/captureFlags';
import ControlRoom from '../components/ControlRoom';
import type { ReplayConfig, ReplayMode, Selection } from '../data/source';
import { useReplaySource } from './useReplaySource';

/** CAPTURE MODE (?capture=1, replay only): the presentation used to record video. The amber replay strip is replaced by
 *  a small "Recorded live run" pill in the header, and the page takes orders from `window.__capture` so that one page can
 *  hold a screen, play a recorded day at a chosen speed, pause it, and move to another day without a reload.
 *  It changes nothing about what is shown: the same recordings go through the same reducer. */
export interface CaptureHook {
  /** Put another recording on screen: played from its start (default), held before its start ('ready'), or its end
   *  state ('finished'). With `branch` and `category` the chart is on that pair from the first frame of the new recording. */
  open: (name: string, opts?: { speed?: number; mode?: ReplayMode; branch?: string; category?: string; plan?: { at: number; speed: number }[] }) => void;
  /** change the playback speed from now on; the pill shows it */
  setSpeed: (speed: number) => void;
  /** whether Text Steering is on when the next chart first appears (it is on by default) */
  steerDefault: (on: boolean) => void;
  /** start a recording that was opened (or loaded with &mode=ready) held at 'ready' */
  start: () => void;
  pause: () => void;
  resume: () => void;
  select: (branch: string, category: string) => void;
  status: () => { name: string; status: string; paused: boolean; played: boolean; speed: number; t: number };
}
declare global {
  interface Window { __capture?: CaptureHook }
}

export default function ReplayApp({ name, speed }: { name: string; speed: number }) {
  const [cfg, setCfg] = useState<ReplayConfig>(() => {
    const p = new URLSearchParams(window.location.search);
    const capture = p.get('capture') === '1';
    const m = p.get('mode');
    // &mode= only means something in capture mode; the ordinary replay always plays
    return { name, speed, capture, mode: capture && (m === 'ready' || m === 'finished') ? m : 'play' };
  });
  const [sel, setSel] = useState<Selection | null>(initialSelection);
  const source = useReplaySource(sel, cfg);

  const now = useRef(source);
  now.current = source;
  // a selection that comes with open(): applied in the same paint as the new recording, so no in-between chart is drawn
  const pending = useRef<{ name: string; sel: Selection } | null>(null);
  useLayoutEffect(() => {
    const p = pending.current;
    const r = source.replay;
    if (p && r && r.name === p.name && r.status !== 'loading') {
      pending.current = null;
      setSel(p.sel);
    }
  });
  useEffect(() => {
    if (!cfg.capture) return;
    window.__capture = {
      open: (n, o = {}) => {
        if (o.branch && o.category) pending.current = { name: n, sel: { branch: o.branch, category: o.category } };
        setCfg({ name: n, speed: o.speed && o.speed > 0 ? o.speed : 1, mode: o.mode ?? 'play', capture: true, plan: o.plan });
      },
      start: () => now.current.replay?.start(),
      pause: () => now.current.replay?.pause(),
      setSpeed: (x) => now.current.replay?.setSpeed(x),
      steerDefault: (on) => { captureFlags.steerDefaultOn = on; },
      resume: () => now.current.replay?.resume(),
      select: (branch, category) => setSel({ branch, category }),
      status: () => {
        const r = now.current.replay!;
        return { name: r.name, status: r.status, paused: r.paused, played: r.played, speed: r.speed, t: now.current.clock.now() };
      },
    };
    return () => { delete window.__capture; };
  }, [cfg.capture]);

  return <ControlRoom source={source} sel={sel} setSel={setSel} />;
}
