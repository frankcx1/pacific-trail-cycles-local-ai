import type { Clock } from '../data/source';
import { fmtSec, num, signed } from '../lib/format';
import type { View } from './ControlRoom';
import NoteBlock from './NoteBlock';
import type { NoteView } from './NoteBlock';

/** "Under the Hood: Local Steering". Opened from pipeline node 4: every note beside the statements made from it. */
export default function SteeringDrawer({ view, clock, imageUrl, onClose }: { view: View; clock: Clock; imageUrl: (p: string) => string; onClose: () => void }) {
  const { lastRun, run, live, lookup } = view;
  const simDate = live ? (run.sim_date ?? view.state.sim_date) : (lastRun?.sim_date ?? view.state.sim_date);
  const notes: NoteView[] = live
    ? run.notes.map((n) => ({ ...n, runningSince: n.done ? undefined : n.startedAt, attempts: n.report?.attempts, reasoning_tokens: n.report?.reasoning_tokens, fell_back_to_unsteered: n.report?.fell_back_to_unsteered }))
    : (lastRun?.translation_notes ?? []);
  const t = live ? run.stages.translate.info : lastRun?.stages.translate;
  const steering = live ? [] : (lastRun?.steering ?? []);
  const carriedCount = notes.filter((n) => n.carried_forward).length;
  const photoOf = (branch: string) => (live ? null : (lastRun?.feed.find((m) => m.branch_id === branch && m.image)?.image ?? null));

  return (
    <div className="fixed inset-0 z-30 flex justify-end" role="dialog" aria-modal="true" aria-label="Under the Hood: Local Steering">
      <button className="absolute inset-0 cursor-default bg-ink/70" aria-label="Close" onClick={onClose} />
      <aside className="drawer-in relative flex h-full w-[1240px] max-w-[92%] flex-col border-l border-line-2 bg-ink shadow-2xl" data-testid="steering-drawer">
        <header className="flex items-start justify-between gap-6 border-b border-line px-6 py-4">
          <div>
            <h2 className="wide text-[22px] font-bold tracking-[-0.01em]">Under the Hood: Local Steering</h2>
            <p className="mt-1 max-w-[860px] text-[14.5px] text-soft">
              The translator is <span className="font-semibold text-steer">Qwen4 running locally</span> with Amazon's own prompts, not AWS Bedrock. Each shop note is rewritten into the restricted sentences Chronos-3 accepts as steering text.
            </p>
          </div>
          <button onClick={onClose} className="shrink-0 rounded-md border border-line-2 px-3 py-1.5 text-[13.5px] text-soft hover:border-paper hover:text-paper">
            Close
          </button>
        </header>

        <div className="grid grid-cols-[4fr_9fr] px-6 pt-3 pb-1.5 text-[13px] font-semibold text-soft">
          <span className="pl-3.5">Raw shop note</span>
          <span className="pl-3.5">What Qwen4 hands to Chronos-3</span>
        </div>

        <div className="thin-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto px-6 pb-4">
          {notes.map((n) => {
            const photo = n.source === 'whiteboard_photo' ? photoOf(n.branch_id) : null;
            return <NoteBlock key={n.note_id} n={n} simDate={simDate} lookup={lookup} clock={clock} reveal={false} full thumb={photo ? imageUrl(photo) : undefined} />;
          })}
          {notes.length === 0 && (
            <p className="rounded-md border border-line bg-panel px-4 py-6 text-[14.5px] text-soft">
              {view.qwenOffline ? 'Qwen4 offline: no note was translated in this run, and the forecast is numbers only.' : "No event in today's notes: nothing sent to the translator, forecast unchanged. Try Street Fair + Demo Day, the whiteboard photo, the promo or a custom note."}
            </p>
          )}
        </div>

        {(t || steering.length > 0) && (
          <footer className="border-t border-line px-6 py-3.5">
            {t && (
              <dl className="narrow flex flex-wrap gap-x-7 gap-y-1 text-[13px] text-soft">
                <Fact k="notes" v={num(t.notes ?? notes.length)} />
                <Fact k="statements kept" v={num(t.statements ?? 0)} />
                <Fact k="Qwen4 calls" v={num(t.llm_calls ?? 0)} />
                {carriedCount > 0 && <Fact k="step-shifted from cache, no LLM call" v={num(carriedCount)} />}
                {(t.cached ?? 0) - carriedCount > 0 && <Fact k="same-day cache hits" v={num((t.cached ?? 0) - carriedCount)} />}
                <Fact k="stage time" v={fmtSec(t.ms)} />
                {t.effort && <Fact k="reasoning effort" v={t.effort} />}
                {t.thinking_budget_tokens != null && <Fact k="thinking budget per call" v={`${num(t.thinking_budget_tokens)} tokens`} />}
              </dl>
            )}
            {steering.length > 0 && (
              <div className="mt-3">
                <div className="text-[13px] font-semibold text-soft">What the statements did to the 14-day median forecast</div>
                <div className="mt-1.5 grid grid-cols-3 gap-x-6 gap-y-1">
                  {steering.map((s) => (
                    <div key={`${s.branch_id}|${s.category}`} className="flex items-baseline justify-between gap-2 border-b border-line py-1 text-[13px]">
                      <span className="narrow truncate text-soft">
                        {lookup.branchName(s.branch_id).split(' ')[0]}, {lookup.categoryLabel(s.category)}
                      </span>
                      <span className="shrink-0 font-mono text-[12.5px]">
                        <span className="text-mute">{num(s.baseline_p50_sum_14d)}</span> <span className="text-mute">to</span> <span className="text-steer">{num(s.steered_p50_sum_14d)}</span>
                        {s.delta_pct != null && <span className={`ml-2 font-semibold ${s.delta_pct === 0 ? 'text-mute' : 'text-paper'}`}>{signed(s.delta_pct)}%</span>}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </footer>
        )}
      </aside>
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt>{k}</dt>
      <dd className="font-mono text-[13px] text-paper">{v}</dd>
    </div>
  );
}
