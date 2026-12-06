import type { Clock } from '../data/source';
import { useNow } from '../data/source';
import { fmtMs, fmtSec, num } from '../lib/format';
import type { StageLive } from '../run/reducer';
import { STAGES } from '../types';
import type { StageId, StageInfo } from '../types';
import type { View } from './ControlRoom';

type Engine = 'qwen' | 'python' | 'chronos';
// `does` is the division of labour in plain words, read left to right as one story. The line under it is the evidence.
const NODES: { id: StageId; title: string; does: string; engine: Engine }[] = [
  { id: 'feed', title: 'Raw Branch Feed', does: 'raw shop feed, as it arrives', engine: 'python' },
  { id: 'parse', title: 'Qwen4 Parse', does: 'reads messy text and photos', engine: 'qwen' },
  { id: 'guard', title: 'Python Guard & SQL', does: 'checks typos and rules', engine: 'python' },
  { id: 'translate', title: 'Qwen4 Translate', does: 'translates notes for Chronos-3', engine: 'qwen' },
  { id: 'forecast', title: 'Chronos-3 Math', does: 'forecasts the next 14 days', engine: 'chronos' },
  { id: 'brief', title: 'Qwen4 Ops Brief', does: 'writes verified actions', engine: 'qwen' },
];
// The chart's colours, reused: cyan is what Qwen4's reading adds, white is Chronos-3's numbers, slate is plain Python.
const TONE: Record<Engine, { text: string; border: string; chip: string }> = {
  qwen: { text: 'text-steer', border: 'border-steer', chip: 'bg-steer text-ink' },
  chronos: { text: 'text-paper', border: 'border-paper', chip: 'bg-paper text-ink' },
  python: { text: 'text-mute', border: 'border-mute', chip: 'bg-line-2 text-paper' },
};

const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

function doneLine(id: StageId, i: StageInfo): string {
  switch (id) {
    case 'feed':
      return i.messages != null ? `${plural(i.messages, 'branch message')} in` : 'feed received';
    case 'parse': {
      const second = i.second_reads?.length ?? 0;
      return `${plural(i.calls ?? 0, 'read')}${second ? `, ${second} read twice` : ''}${i.output_tokens ? `, ${num(i.output_tokens)} tokens` : ''}`;
    }
    case 'guard':
      return `${plural(i.alerts ?? 0, 'alert')} raised, history updated`;
    case 'translate':
      // a routine day: the parse step found no event, so the translator was never called
      if (i.notes === 0 && !i.llm_calls) return 'no event, nothing sent';
      return i.cached ? `${plural(i.notes ?? 0, 'note')}, ${i.cached} from cache` : `${plural(i.notes ?? 0, 'note')}, ${plural(i.statements ?? 0, 'statement')}`;
    case 'forecast': {
      const calls = Object.keys(i.chronos_ms ?? {}).length;
      return `${plural(calls, 'call')}${i.steered ? ', steered' : ', numbers only'}${i.anomalies ? `, ${plural(i.anomalies, 'anomaly', 'anomalies')}` : ''}`;
    }
    case 'brief': {
      const bad = i.unverified_numbers?.length ?? 0;
      return `${i.output_tokens ? `${num(i.output_tokens)} tokens, ` : ''}${bad ? `${bad} unverified numbers` : 'every number checked'}`;
    }
  }
}

function runningLine(id: StageId, view: View): string {
  const { run, state } = view;
  switch (id) {
    case 'feed':
      return 'collecting the branch messages';
    case 'parse':
      return `${Object.keys(run.parsed).length} of ${state.branches.length} messages read`;
    case 'guard':
      return 'checking numbers against history';
    case 'translate': {
      const done = run.notes.filter((n) => n.done).length;
      const cur = run.notes.find((n) => !n.done);
      return cur ? `note ${done + 1}: ${view.lookup.branchName(cur.branch_id)}` : `${done} translated`;
    }
    case 'forecast':
      return 'baseline, steered, totals, peaks';
    case 'brief':
      return 'writing from the checked numbers';
  }
}

export default function PipelineRibbon({ view, clock, onOpenTranslate }: { view: View; clock: Clock; onOpenTranslate: () => void }) {
  const { run, lastRun, live } = view;
  const now = useNow(clock, live && run.phase === 'running');

  // what each node shows: the run in flight, else the last finished run, else idle
  const stage = (id: StageId): StageLive => (live ? run.stages[id] : lastRun ? { status: 'done', info: lastRun.stages[id] } : { status: 'idle' });
  const spent = (id: StageId) => {
    const s = stage(id);
    return s.status === 'done' ? (s.info?.ms ?? 0) : s.status === 'running' && s.startedAt != null ? Math.max(0, now - s.startedAt) : 0;
  };
  const qwenMs = spent('parse') + spent('translate') + spent('brief');
  const chronosMs = spent('forecast');
  const any = STAGES.some((id) => stage(id).status !== 'idle');
  const scale = Math.max(qwenMs, chronosMs, 1);
  const canOpen = live ? run.notes.length > 0 : !!lastRun;

  return (
    <section className="flex min-w-0 shrink-0 items-stretch gap-0 px-4 py-1.5" aria-label="Pipeline">
      <ol className="grid min-w-0 flex-1 grid-cols-6 items-stretch">
        {NODES.map((n, i) => {
          const s = stage(n.id);
          const tone = TONE[n.engine];
          const skipped = view.qwenOffline && n.engine === 'qwen' && s.status !== 'idle';
          const isT = n.id === 'translate';
          const body = (
            <>
              <div className="flex items-center gap-2">
                <span className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full text-[12.5px] font-bold ${s.status === 'idle' ? 'bg-line text-mute' : tone.chip}`}>{i + 1}</span>
                <span className={`narrow min-w-0 flex-1 text-[15px] leading-tight font-semibold ${s.status === 'idle' ? 'text-soft' : 'text-paper'}`} data-testid={`stage-${n.id}-title`}>{n.title}</span>
                <span className="shrink-0 font-mono text-[13px] whitespace-nowrap" data-testid={`stage-${n.id}-time`}>
                  {skipped ? (
                    <span className="text-amber">skipped</span>
                  ) : s.status === 'running' && s.startedAt != null ? (
                    <span className={tone.text}>{fmtSec(Math.max(0, now - s.startedAt))}</span>
                  ) : s.status === 'done' && s.info ? (
                    <span className="flex items-center gap-1 text-paper">
                      <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                        <path d="M2.5 7.5 L5.8 10.6 L11.5 3.8" fill="none" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {fmtMs(s.info.ms)}
                    </span>
                  ) : (
                    <span className="text-mute">idle</span>
                  )}
                </span>
              </div>
              <div className={`narrow mt-0.5 pl-[30px] text-[13.5px] leading-tight ${s.status === 'idle' ? 'text-soft' : 'text-paper'}`} data-testid={`stage-${n.id}-does`}>{n.does}</div>
              {/* the proof: what this stage measured in the run on screen */}
              <div className="narrow mt-1 flex items-start justify-between gap-2 pl-[30px] text-[12.5px] leading-tight text-mute" data-testid={`stage-${n.id}-evidence`}>
                <span className="min-w-0">
                  {skipped ? 'Qwen4 offline, nothing generated' : s.status === 'running' ? runningLine(n.id, view) : s.status === 'done' && s.info ? doneLine(n.id, s.info) : 'waiting for a run'}
                </span>
                {isT && canOpen && (
                  <span className="flex shrink-0 items-center gap-1 font-semibold whitespace-nowrap text-steer">
                    open
                    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4.5 2 H10 V7.5 M10 2 L2.5 9.5" />
                    </svg>
                  </span>
                )}
              </div>
            </>
          );
          const frame = `relative h-full w-full overflow-hidden rounded-md border px-2 py-1.5 text-left transition-colors duration-300 ${
            s.status === 'running' ? `${tone.border} ${tone.text} travel bg-raise` : s.status === 'done' ? 'border-line-2 bg-panel' : 'border-line bg-transparent'
          }`;
          return (
            <li key={n.id} className="flex min-w-0 items-center">
              {isT ? (
                <button onClick={onOpenTranslate} disabled={!canOpen} data-testid="node-translate" title="Under the Hood: Local Steering" className={`min-w-0 flex-1 ${frame} ${canOpen ? 'hover:border-steer' : ''}`}>
                  {body}
                </button>
              ) : (
                <div className={`min-w-0 flex-1 ${frame}`} data-testid={`node-${n.id}`}>
                  {body}
                </div>
              )}
              <svg width="18" height="18" viewBox="0 0 18 18" className="mx-0.5 shrink-0" aria-hidden="true">
                <path d="M6 3.5 L12 9 L6 14.5" fill="none" stroke={s.status === 'done' ? '#F8FAFC' : '#334155'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </li>
          );
        })}
      </ol>

      {/* where the time goes: the language model thinks, the forecaster is nearly instant */}
      <div className="flex w-[264px] shrink-0 flex-col justify-center gap-1.5 rounded-md border border-line bg-panel px-3" data-testid="time-contrast">
        <TimeRow label="Qwen4 reasoning" ms={qwenMs} scale={scale} show={any && !view.qwenOffline} bar="bg-steer" skipped={view.qwenOffline && any} />
        <TimeRow label="Chronos-3 forecasting" ms={chronosMs} scale={scale} show={any && stage('forecast').status !== 'idle'} bar="bg-paper" idle={any ? 'waiting' : undefined} />
      </div>
    </section>
  );
}

function TimeRow({ label, ms, scale, show, bar, skipped, idle }: { label: string; ms: number; scale: number; show: boolean; bar: string; skipped?: boolean; idle?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 whitespace-nowrap">
        <span className="narrow text-[13.5px] text-paper">{label}</span>
        <span className="shrink-0 font-mono text-[14px] font-semibold">{skipped ? <span className="text-amber">offline</span> : show ? fmtSec(ms) : <span className="text-mute">{idle ?? 'not run yet'}</span>}</span>
      </div>
      <div className="mt-0.5 h-1.5 rounded-full bg-line">
        <div className={`h-full rounded-full ${bar}`} style={{ width: show && ms > 0 ? `${Math.max(1.5, (ms / scale) * 100)}%` : 0 }} />
      </div>
    </div>
  );
}
