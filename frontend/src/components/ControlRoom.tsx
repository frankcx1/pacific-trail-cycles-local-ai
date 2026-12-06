import { useEffect, useMemo, useState } from 'react';
import type { Selection, Source } from '../data/source';
import { makeLookup } from '../lib/format';
import { StageScale, useStage } from '../lib/stage';
import type { Lookup } from '../lib/format';
import type { RunLive } from '../run/reducer';
import type { AppState, RunResult } from '../types';
import ForecastStage from './ForecastStage';
import Inbox from './Inbox';
import OpsBrief from './OpsBrief';
import PipelineRibbon from './PipelineRibbon';
import SteeringDrawer from './SteeringDrawer';
import TopBar from './TopBar';

/** What every panel needs to know about "now". */
export interface View {
  state: AppState;
  lastRun: RunResult | null;
  run: RunLive;
  /** a run is in flight (or just finished and its results are still being fetched) */
  live: boolean;
  /** Qwen4 is not answering (live) or was not used for the run on screen */
  qwenOffline: boolean;
  lookup: Lookup;
}

export default function ControlRoom({ source, sel, setSel }: { source: Source; sel: Selection | null; setSel: (s: Selection) => void }) {
  const { state, run } = source;
  const [drawer, setDrawer] = useState(false);
  const stage = useStage();

  // first load (or a bad ?branch= / ?category=): fall back to the first branch and category the API lists
  useEffect(() => {
    if (!state) return;
    const okB = sel && state.branches.some((b) => b.branch_id === sel.branch);
    const okC = sel && state.categories.some((c) => c.id === sel.category);
    if (!okB || !okC) setSel({ branch: okB ? sel!.branch : state.branches[0].branch_id, category: okC ? sel!.category : state.categories[0].id });
  }, [state, sel, setSel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const view: View | null = useMemo(() => {
    if (!state) return null;
    const lastRun = state.last_run;
    const live = run.phase === 'running' || (run.phase === 'done' && lastRun?.run_id !== run.run_id);
    const qwenOffline = live ? (state.services ? state.services.qwen4.status !== 'ok' : false) : lastRun ? lastRun.qwen_used === false : state.services ? state.services.qwen4.status !== 'ok' : false;
    return { state, lastRun, run, live, qwenOffline, lookup: makeLookup(state.branches, state.categories) };
  }, [state, run]);

  const toast = source.notice ?? (run.phase === 'error' ? `The run failed: ${run.error}` : null);

  return (
    <StageScale.Provider value={stage.scale}>
    {/* the shell is the window; the stage inside it is the 1920x1080 composition, drawn smaller when the window is smaller */}
    <div className="fixed inset-0 w-full max-w-full overflow-hidden overflow-x-hidden bg-ink" data-testid="shell">
    <div className="relative flex min-w-0 flex-col overflow-hidden bg-ink text-paper" style={{ zoom: stage.scale, width: stage.width, height: stage.height }} data-stage data-stage-scale={stage.scale}>
      {/* capture mode (?capture=1) has no strip: the header carries a small "Recorded live run" pill instead */}
      {source.replay && !source.replay.capture && <ReplayStrip source={source} />}
      <TopBar source={source} view={view} sel={sel} setSel={setSel} />
      {view && sel ? (
        <>
          <PipelineRibbon view={view} clock={source.clock} onOpenTranslate={() => setDrawer(true)} />
          <main className="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,24fr)_minmax(0,48fr)_minmax(0,28fr)] gap-3 px-4 pb-3">
            <Inbox view={view} sel={sel} setSel={setSel} imageUrl={source.imageUrl} />
            <ForecastStage view={view} source={source} sel={sel} setSel={setSel} />
            <OpsBrief view={view} clock={source.clock} setSel={setSel} sel={sel} />
          </main>
          {drawer && <SteeringDrawer view={view} clock={source.clock} imageUrl={source.imageUrl} onClose={() => setDrawer(false)} />}
        </>
      ) : (
        <div className="grid flex-1 place-items-center px-8">
          <p className="max-w-xl text-center text-[17px] text-soft">{source.problem ?? 'Loading the control room.'}</p>
        </div>
      )}
      {view && source.problem && <Toast tone="coral">{source.problem}</Toast>}
      {toast && <Toast tone={run.phase === 'error' && !source.notice ? 'coral' : 'amber'}>{toast}</Toast>}
    </div>
    </div>
    </StageScale.Provider>
  );
}

function Toast({ tone, children }: { tone: 'coral' | 'amber'; children: React.ReactNode }) {
  return (
    <div role="status" className={`fixed bottom-6 left-1/2 z-40 max-w-3xl -translate-x-1/2 rounded-md border bg-panel px-4 py-2.5 text-[14px] shadow-2xl ${tone === 'coral' ? 'border-coral text-paper' : 'border-amber text-paper'}`}>
      {children}
    </div>
  );
}

/** Shown whenever replay mode is on, so a recording can never pass for a live run. */
function ReplayStrip({ source }: { source: Source }) {
  const r = source.replay!;
  const word = { loading: 'loading', missing: 'not found', ready: 'starting', playing: 'playing', finished: 'finished' }[r.status];
  return (
    <div data-replay-status={r.status} className="flex h-7 min-w-0 shrink-0 items-center gap-4 border-b border-amber/40 bg-amber/10 px-4 text-[12.5px] text-amber">
      <span className="shrink-0 rounded-sm bg-amber px-1.5 py-px font-bold tracking-wide text-ink">REPLAY of a recorded run</span>
      <span className="shrink-0 text-paper">
        {r.name} <span className="text-mute">/ {r.speed === 1 ? 'recorded speed' : `${r.speed}x speed`} / {word}</span>
      </span>
      <span className="min-w-0 truncate text-soft">Nothing here calls the API: events, state and series come from the recording.</span>
      <span className="ml-auto flex shrink-0 items-center gap-1.5">
        {r.recordings.map((x) => (
          <a
            key={x.name}
            href={`?replay=${x.name}${r.speed !== 1 ? `&speed=${r.speed}` : ''}`}
            title={x.name}
            className={`rounded-sm px-1.5 py-px no-underline ${x.name === r.name ? 'bg-amber/25 text-paper' : 'text-amber hover:bg-amber/15'}`}
          >
            {x.label ? x.label.split(' - ')[0] : x.name}
          </a>
        ))}
        <button onClick={r.restart} disabled={r.status === 'loading' || r.status === 'missing'} className="ml-2 rounded-sm border border-amber/60 px-2 py-px text-amber hover:bg-amber/15 disabled:opacity-40">
          Play again
        </button>
      </span>
    </div>
  );
}
