import { useCallback, useEffect, useRef, useState } from 'react';
import type { Clock, Selection, Source } from '../data/source';
import { useNow } from '../data/source';
import { fmtSec, gb, num } from '../lib/format';
import type { GpuSample } from '../run/reducer';
import type { Gpu } from '../types';
import type { View } from './ControlRoom';
import CustomNoteBar from './CustomNoteBar';
import GpuSpark from './GpuSpark';
import LedgerPopover from './LedgerPopover';
import StackModal from './StackModal';

export default function TopBar({ source, view, sel, setSel }: { source: Source; view: View | null; sel: Selection | null; setSel: (s: Selection) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const badge = useRef<HTMLButtonElement>(null);
  const [stack, setStack] = useState(false);
  const [ledger, setLedger] = useState(false);
  const [noteBar, setNoteBar] = useState(false);
  const [noteBranch, setNoteBranch] = useState<string | null>(null);
  // the note's text and error live here, not in the bar, so the bar can close on "Run" and come back unchanged on a refusal
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const closeStack = useCallback(() => setStack(false), []);
  const closeLedger = useCallback(() => setLedger(false), []);
  const state = view?.state ?? null;
  const gpus = view ? (view.run.gpus ?? view.state.gpus) : [];
  const off = !source.canAct;
  const running = !!view?.live && view.run.phase === 'running';
  const now = useNow(source.clock, running && view?.run.startedAt != null);
  const cloud = state?.calls.cloud ?? 0;
  const svc = view?.state.services;
  const trail = view?.run.gpuTrail ?? [];
  const stateGpus = view?.state.gpus ?? [];
  const branches = state?.branches ?? [];
  const branchForNote = noteBranch ?? sel?.branch ?? branches[0]?.branch_id ?? '';

  // the bar lies over the pipeline ribbon, so it steps aside as soon as any run starts
  useEffect(() => { if (running) setNoteBar(false); }, [running]);

  const runNote = async () => {
    const text = noteText.trim();
    const shop = branchForNote;
    if (!text || !shop || !source.canAct || source.mode === 'replay') return;
    setNoteError(null);
    // collapse at once: the pipeline strip is back in view before the first stage lights up
    setNoteBar(false);
    // show the shop the note was typed for
    if (sel) setSel({ ...sel, branch: shop });
    const problem = await source.customNote(shop, text);
    if (problem) {
      // refused (a run already going, a bad note, no API): back comes the bar, text intact, with the reason in it
      setNoteError(problem);
      setNoteBar(true);
    } else setNoteText('');
  };

  return (
    <header className="relative min-w-0 shrink-0 border-b border-line">
      {/* row 1: who this is and what the hardware is doing right now */}
      <div className="flex h-[46px] min-w-0 items-center gap-3 px-4">
        <div className="flex shrink-0 items-center gap-2" data-hblock="brand">
          <svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true">
            <circle cx="17" cy="17" r="15" fill="none" stroke="#F8FAFC" strokeWidth="1.6" />
            <circle cx="17" cy="17" r="10.5" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="1.5 3" />
            <path d="M7 22 L13 13.5 L17.5 18.5 L21.5 11 L27 16" fill="none" stroke="#22D3EE" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="leading-tight whitespace-nowrap">
            <div className="wide text-[15.5px] font-bold tracking-[-0.01em]">Pacific Trail Cycles</div>
            <div className="font-mono text-[12px] text-mute">// Local AI Ops</div>
          </div>
        </div>
        <button onClick={() => setStack(true)} title="The stack: what runs on which card" aria-haspopup="dialog" data-testid="stack-button" data-hblock="stack" className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-steer/60 px-2.5 text-[13.5px] font-semibold whitespace-nowrap text-steer hover:bg-steer/10">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 2 L14 5 L8 8 L2 5 Z" />
            <path d="M2 8 L8 11 L14 8 M2 11 L8 14 L14 11" />
          </svg>
          Stack
        </button>

        {/* the new day shows from run_start; the confirmed label from /api/state replaces it when the run is done (or fails) */}
        <div className={`flex h-8 shrink-0 items-center justify-center gap-2 rounded-full border bg-panel px-3 text-[14px] font-semibold whitespace-nowrap ${running && view?.run.day_number != null ? 'border-steer/70' : 'border-line-2'}`} data-testid="date-pill" data-hblock="date">
          {running && view?.run.day_number != null ? (
            <>
              <span className="pulse-steer h-2 w-2 rounded-full bg-steer" />
              Day {view.run.day_number} · <span className="text-steer">running...</span>
            </>
          ) : view?.live && view.run.day_number != null ? (
            <>Day {view.run.day_number}</>
          ) : state ? (
            state.label
          ) : (
            'no date yet'
          )}
        </div>

        {/* Capture mode only. The honesty marker of every recorded frame: this is a replay of a recorded real run, and
            this is how fast it is being played. It sits above every scrim and drawer, so it is never dimmed or covered. */}
        {source.replay?.capture && (
          <div
            data-testid="recorded-pill"
            data-hblock="recorded"
            data-replay-status={source.replay.paused ? 'paused' : source.replay.status}
            data-replay-name={source.replay.name}
            className="pointer-events-none relative z-[60] flex h-8 shrink-0 items-center gap-2 rounded-full border border-amber/70 bg-[#211a0c] px-3 text-[13.5px] font-semibold whitespace-nowrap text-amber"
          >
            <span className="h-2 w-2 rounded-full bg-amber" />
            Recorded live run{source.replay.paused ? ' · paused' : source.replay.played && source.replay.speed !== 1 ? ` · ${+source.replay.speed.toFixed(1)}x` : ''}
          </div>
        )}

        <span className="min-w-0 flex-1" />

        <GpuMeter label="GPU 1 · Qwen4" g={gpus.find((x) => x.gpu === 1)} tone="steer" down={svc ? svc.qwen4.status !== 'ok' : false} trail={trail} clock={source.clock} hold={stateGpus.find((x) => x.gpu === 1)?.util_pct ?? null} />
        <GpuMeter label="GPU 0 · Chronos-3" g={gpus.find((x) => x.gpu === 0)} tone="paper" down={svc ? svc.chronos3.status !== 'ok' : false} trail={trail} clock={source.clock} hold={stateGpus.find((x) => x.gpu === 0)?.util_pct ?? null} />
        <div className="shrink-0 leading-tight whitespace-nowrap" data-hblock="last-run">
          <div className="text-[14px] font-semibold" data-testid="last-run">
            {running && view?.run.startedAt != null ? (
              <>Running <span className="font-mono text-steer">{fmtSec(now - view.run.startedAt)}</span></>
            ) : source.starting ? (
              <span className="text-steer">Starting the run</span>
            ) : view?.live && view.run.total_ms != null ? (
              <>Last run {fmtSec(view.run.total_ms)}</>
            ) : view?.lastRun ? (
              <>Last run {fmtSec(view.lastRun.total_ms)}</>
            ) : (
              <span className="text-mute">No run yet</span>
            )}
          </div>
          <div className="narrow mt-[3px] text-[13px] text-soft" data-testid="local-calls" title={state ? `Local model calls in the last run; ${num(state.calls.local)} since the last reset` : undefined}>
            {!running && view?.lastRun?.local_calls ? `Qwen4 ${num(view.lastRun.local_calls.qwen4)} · Chronos-3 ${num(view.lastRun.local_calls.chronos3)}` : state && state.calls.local > 0 ? `${num(state.calls.local)} local model calls` : 'on this machine'}
          </div>
        </div>
        <div className="relative shrink-0" data-hblock="local-badge">
          {/* the same dark scrim as the Stack card, so nothing of the brief shows around the ledger; a click on it closes the ledger */}
          {ledger && <div className="scrim-in fixed inset-0 z-40 bg-ink/75" aria-hidden="true" data-testid="ledger-scrim" />}
          <button
            ref={badge}
            onClick={() => setLedger((v) => !v)}
            aria-haspopup="dialog"
            aria-expanded={ledger}
            title="Open the Sovereign Ledger: what stayed on this machine"
            className={`flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] font-bold whitespace-nowrap transition-colors ${ledger ? 'relative z-50' : ''} ${cloud === 0 ? `border-local/60 text-local hover:bg-local/20 ${ledger ? 'bg-[#0d2a2a]' : 'bg-local/10'}` : 'border-coral bg-coral/15 text-coral'}`}
            data-testid="local-badge"
          >
            <span className={`h-2.5 w-2.5 rounded-full ${cloud === 0 ? 'pulse-dot bg-local' : 'bg-coral'}`} />
            {cloud === 0 ? `100% LOCAL | ${cloud} CLOUD CALLS` : `${cloud} CLOUD CALLS`}
          </button>
          {ledger && <LedgerPopover source={source} refreshKey={`${state?.last_run?.run_id ?? ''}|${state?.day_number ?? ''}|${source.replay?.status ?? ''}`} anchor={badge} onClose={closeLedger} />}
        </div>
      </div>

      {/* row 2: the controls, on their own row so they can never slide under the telemetry; they wrap rather than overlap */}
      <div className="flex min-h-[44px] min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-t border-line/70 px-4 py-1" data-testid="controls-row">
        <button onClick={source.step} disabled={off} data-hblock="step" className="h-9 shrink-0 rounded-md bg-paper px-3.5 text-[14px] font-bold whitespace-nowrap text-ink hover:bg-white disabled:opacity-55">
          Step +1 Day
        </button>
        <button onClick={() => source.inject('chaos')} disabled={off} data-hblock="chaos" className="h-9 shrink-0 rounded-md border border-amber/70 px-3 text-[14px] font-semibold whitespace-nowrap text-amber hover:bg-amber/10 disabled:opacity-55">
          Inject Chaos
        </button>

        {/* three notes, three curve behaviours */}
        <div data-hblock="presets" className={`flex h-9 shrink-0 items-stretch divide-x divide-line-2 overflow-hidden rounded-md border border-line-2 bg-panel ${off ? 'opacity-55' : ''}`}>
          <SteerButton label="Street Fair + Demo Day" behaviour="drop" disabled={off} onClick={() => source.inject('steering')}>
            <path d="M1 5 H9 C13 5 12 13 16 13 H19 C23 13 22 5 26 5 H33" />
          </SteerButton>
          <SteerButton
            label="Upload Whiteboard Photo"
            behaviour="hard zero"
            disabled={off}
            onClick={() => file.current?.click()}
            extra={
              <button onClick={() => source.inject('whiteboard')} disabled={off} title="Run the whiteboard day with the sample photo" className="narrow relative z-10 text-[12px] text-soft underline decoration-line-2 underline-offset-2 enabled:hover:text-paper">
                use sample
              </button>
            }
          >
            <path d="M1 5 H10 V15 H23 V5 H33" />
          </SteerButton>
          <SteerButton label="+40% Promo" behaviour="surge" disabled={off} onClick={() => source.inject('promo')}>
            <path d="M1 13 H10 C14 13 13 3 17 3 S20 13 24 13 H33" />
          </SteerButton>
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) source.uploadWhiteboard(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* stays clickable in replay and during a run: the bar itself says why its Run button is off */}
        <button
          onClick={() => setNoteBar((v) => !v)}
          disabled={!state}
          aria-expanded={noteBar}
          title="Type a note in your own words for one shop and run the next day with it"
          data-testid="custom-note-button"
          data-hblock="custom-note"
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-[14px] font-semibold whitespace-nowrap text-steer transition-colors disabled:opacity-55 ${noteBar ? 'border-steer bg-steer/15' : 'border-steer/60 hover:bg-steer/10'}`}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10.8 2.6 L13.4 5.2 L5.6 13 L2.5 13.5 L3 10.4 Z" />
            <path d="M9.4 4 L12 6.6" />
          </svg>
          Custom Note
        </button>

        <button onClick={source.reset} disabled={off} title="Restore the seeded 180-day history" data-hblock="reset" className="flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[14px] text-mute hover:bg-panel hover:text-paper disabled:opacity-55">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M3 8a5 5 0 1 0 1.6-3.7" />
            <path d="M2.5 2.5v3.2h3.2" />
          </svg>
          Reset
        </button>
      </div>

      {noteBar && state && (
        <CustomNoteBar
          source={source}
          branches={branches}
          branch={branchForNote}
          setBranch={setNoteBranch}
          text={noteText}
          setText={(t) => { setNoteText(t); setNoteError(null); }}
          error={noteError}
          onRun={() => void runNote()}
          onClose={() => setNoteBar(false)}
        />
      )}
      {stack && <StackModal onClose={closeStack} />}
    </header>
  );
}

/** A steering preset. The glyph shows what the note does to the cyan curve against the dotted baseline.
 *  The main button covers the whole cell; `extra` (the "use sample" link) sits above it. */
function SteerButton({ label, behaviour, disabled, onClick, extra, children }: { label: string; behaviour: string; disabled: boolean; onClick: () => void; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative flex items-center gap-2 px-2.5 has-[button:first-child:enabled:hover]:bg-raise">
      <button onClick={onClick} disabled={disabled} aria-label={`${label} (${behaviour})`} className="absolute inset-0" />
      <svg width="34" height="18" viewBox="0 0 34 18" fill="none" aria-hidden="true" className="pointer-events-none shrink-0">
        <path d="M1 5 H33" stroke="#94A3B8" strokeWidth="1.2" strokeDasharray="1.5 2.5" transform={behaviour === 'surge' ? 'translate(0 8)' : undefined} />
        <g stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</g>
      </svg>
      <span className="leading-[1.15]">
        <span className="narrow pointer-events-none block text-[13.5px] font-semibold whitespace-nowrap">{label}</span>
        <span className="flex items-baseline gap-2.5 whitespace-nowrap">
          <span className="narrow pointer-events-none text-[12px] text-steer">{behaviour}</span>
          {extra}
        </span>
      </span>
    </div>
  );
}

/** Memory in use (the bar and the GB figure) and, top right, the last 30 seconds of utilisation with its current value under it. */
function GpuMeter({ label, g, tone, down, trail, clock, hold }: { label: string; g: Gpu | undefined; tone: 'steer' | 'paper'; down: boolean; trail: GpuSample[]; clock: Clock; hold: number | null }) {
  const pct = g ? Math.min(100, (g.used_mib / g.total_mib) * 100) : 0;
  return (
    <div className="w-[172px] shrink-0 leading-tight" data-testid="gpu-meter" data-hblock={`gpu-${tone === 'steer' ? 1 : 0}`} title={g ? `GPU ${g.gpu}: ${g.util_pct}% utilisation` : undefined}>
      <div className="flex items-end justify-between gap-2 whitespace-nowrap">
        <span className="narrow text-[13px] font-semibold">{label}</span>
        <GpuSpark trail={trail} gpu={g?.gpu ?? (tone === 'steer' ? 1 : 0)} clock={clock} hold={hold} tone={tone} />
      </div>
      <div className="mt-[3px] h-1.5 overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full transition-[width] duration-700 ${tone === 'steer' ? 'bg-steer' : 'bg-paper'}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-px flex justify-between font-mono text-[12px] leading-[1.2] text-soft">
        <span>{g ? `${gb(g.used_mib)} / ${gb(g.total_mib)} GB` : 'no reading'}</span>
        {down ? <span className="narrow font-sans font-semibold text-amber">offline</span> : g ? <span className="text-mute">{g.util_pct}%</span> : null}
      </div>
    </div>
  );
}
