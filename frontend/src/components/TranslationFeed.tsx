import { useEffect, useRef } from 'react';
import type { Clock } from '../data/source';
import { useNow } from '../data/source';
import { fmtSec } from '../lib/format';
import type { View } from './ControlRoom';
import NoteBlock from './NoteBlock';

/** Stage 4 while it happens: each shop note is translated on its own, and the statements land as Qwen4 finishes. */
export default function TranslationFeed({ view, clock }: { view: View; clock: Clock }) {
  const { run, lookup } = view;
  const st = run.stages;
  const now = useNow(clock, run.phase === 'running');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [run.notes.length, run.notes.filter((n) => n.done).length]);

  const translating = st.translate.status === 'running';
  // step-shifted notes cost no LLM call, so they are counted apart from the ones Qwen4 translates in this run
  const carried = run.notes.filter((n) => n.carried_forward).length;
  const fresh = run.notes.filter((n) => !n.carried_forward);
  const freshDone = fresh.filter((n) => n.done).length;
  // how many notes are still to come is not known until the stage ends, so no "of N" before then
  const count = [
    fresh.length > 0 ? `${freshDone} translated by Qwen4${fresh.length > freshDone ? ', 1 in progress' : ''}` : carried > 0 && !translating ? 'no LLM call needed' : '',
    carried > 0 ? `${carried} step-shifted from cache` : '',
  ].filter(Boolean).join(', ');
  const elapsed = (since?: number) => (since != null ? fmtSec(Math.max(0, now - since)) : '');
  const after =
    st.forecast.status === 'running' ? { text: 'Chronos-3 is forecasting with these statements', time: elapsed(st.forecast.startedAt), tone: 'text-paper' }
    : st.brief.status === 'running' ? { text: 'Forecast done. Qwen4 is writing the ops brief', time: elapsed(st.brief.startedAt), tone: 'text-steer' }
    : run.phase === 'done' ? { text: 'Run finished. Loading the new forecast', time: '', tone: 'text-local' }
    : null;

  return (
    <section className="flex h-full min-h-0 flex-col rounded-lg border border-steer/40 bg-panel/60" data-testid="translation-feed">
      <header className="flex items-start justify-between gap-6 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-[19px] font-bold tracking-[-0.01em]">{translating ? 'Qwen4 is translating shop notes for Chronos-3' : 'Shop notes, translated for Chronos-3'}</h2>
          <p className="mt-0.5 text-[13.5px] text-soft">One note at a time, on this machine, with Amazon's own translator prompts. No AWS Bedrock.</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-[22px] font-semibold text-steer">{translating ? elapsed(st.translate.startedAt) : st.translate.info ? fmtSec(st.translate.info.ms) : ''}</div>
          <div className="narrow text-[13px] text-soft" data-testid="feed-count">{count}</div>
        </div>
      </header>

      <div className="thin-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
        {run.notes.map((n) => (
          <NoteBlock
            key={n.note_id}
            n={{ ...n, runningSince: n.done ? undefined : n.startedAt, attempts: n.report?.attempts, reasoning_tokens: n.report?.reasoning_tokens, fell_back_to_unsteered: n.report?.fell_back_to_unsteered }}
            simDate={run.sim_date ?? view.state.sim_date}
            lookup={lookup}
            clock={clock}
            reveal
          />
        ))}
        <div ref={end} />
      </div>

      {after && (
        <footer className={`flex items-center justify-between border-t border-line px-4 py-2.5 text-[14.5px] font-semibold ${after.tone}`}>
          <span>{after.text}</span>
          <span className="font-mono">{after.time}</span>
        </footer>
      )}
    </section>
  );
}
