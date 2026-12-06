import type { Clock } from '../data/source';
import { useNow } from '../data/source';
import { episodeDates, fmtDay, fmtMs, fmtRange, fmtSec, num, sourceLabel, squash } from '../lib/format';
import type { Lookup } from '../lib/format';
import type { CarriedForward, NoteSource, Statement } from '../types';

export interface NoteView {
  note_id: number;
  branch_id: string;
  source: NoteSource;
  note: string;
  cached: boolean;
  /** an unchanged note moved to today's forecast window by arithmetic: no LLM call, no timer */
  carried_forward?: CarriedForward | null;
  /** set while Qwen4 is still working on this note */
  runningSince?: number;
  statements?: Statement[];
  attempts?: number;
  ms?: number;
  reasoning_tokens?: number | null;
  fell_back_to_unsteered?: boolean;
}

/** One shop note and what the translator made of it: raw words on the left, Chronos-3's vocabulary on the right.
 *  Used by the live feed (stage 4) and by the "Under the Hood" drawer. */
export default function NoteBlock({ n, simDate, lookup, clock, reveal, thumb, full }: { n: NoteView; simDate: string; lookup: Lookup; clock: Clock; reveal: boolean; thumb?: string; full?: boolean }) {
  const carried = n.carried_forward ?? null;
  const running = n.runningSince != null && !carried;
  const now = useNow(clock, running);
  const photo = n.source === 'whiteboard_photo';
  const days = carried ? `${carried.shift_days} ${carried.shift_days === 1 ? 'day' : 'days'}` : '';
  const how = carried ? `translated on ${fmtDay(carried.translated_on)}; positions moved ${days} by arithmetic, no LLM call` : '';
  return (
    <article className={`grid grid-cols-[4fr_9fr] gap-0 overflow-hidden rounded-md border ${running ? 'border-steer/70' : 'border-line-2'} bg-panel`} data-testid={running ? 'note-running' : carried ? 'note-carried' : 'note-done'}>
      <div className="border-r border-line bg-ink/40 px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className="text-[14.5px] font-semibold">{lookup.branchName(n.branch_id)}</span>
          <span className={`narrow rounded-sm border px-1.5 py-px text-[12.5px] ${photo ? 'border-amber/60 text-amber' : 'border-line-2 text-soft'}`}>{sourceLabel(n.source)}</span>
        </div>
        {carried && (
          <div className="mt-1.5">
            <span title={how} className="narrow inline-block rounded-sm border border-local/70 bg-local/10 px-1.5 py-0.5 text-[13px] font-semibold whitespace-nowrap text-local" data-testid="carried-badge">
              step-shifted from cache · {fmtMs(n.ms ?? 0)}
            </span>
          </div>
        )}
        <div className="mt-2 flex gap-3">
          {thumb && <img src={thumb} alt="Whiteboard photo" className="h-[84px] w-[112px] shrink-0 rounded-sm border border-line-2 object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
          <p className={`text-[13.5px] leading-[1.5] text-soft ${photo ? 'whitespace-pre-line' : ''} ${full ? '' : 'clamp-4'}`}>{photo ? n.note.replace(/\n{2,}/g, '\n') : squash(n.note)}</p>
        </div>
      </div>

      <div className="px-3.5 py-3">
        {running ? (
          <div className="flex h-full min-h-[64px] items-center justify-between gap-4">
            <div>
              <div className="text-[14.5px] font-semibold text-steer">
                Qwen4 is thinking
                <span className="think ml-0.5">
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              </div>
              <div className="narrow mt-0.5 text-[13px] text-soft">turning these words into statements Chronos-3 can read</div>
            </div>
            <div className="font-mono text-[26px] font-semibold text-steer" data-testid="note-timer">{fmtSec(Math.max(0, now - n.runningSince!))}</div>
          </div>
        ) : (
          <>
            <ul className="space-y-2">
              {(n.statements ?? []).map((s, i) => (
                <li key={i} className={reveal && !carried ? 'arrive' : ''} style={reveal && !carried ? { animationDelay: `${i * 380}ms` } : undefined}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="narrow rounded-sm bg-steer/15 px-1.5 py-px text-[12.5px] font-semibold text-steer">{s.type.replace(/_/g, ' ')}</span>
                    <span className="narrow rounded-sm border border-line-2 px-1.5 py-px text-[12.5px] text-paper">{lookup.categoryLabel(s.variate)}</span>
                    <span className="narrow ml-auto text-[12.5px] font-semibold text-paper">{s.episodes.map((ep) => fmtRange(...episodeDates(simDate, ep))).join(', ')}</span>
                  </div>
                  <p className="mt-1 font-mono text-[12px] leading-[1.5] text-soft">{s.sentence}</p>
                </li>
              ))}
            </ul>
            {n.statements == null && carried && <p className="text-[13.5px] text-soft">Moving the stored statements forward {days}.</p>}
            {n.statements != null && n.statements.length === 0 && (
              <p className="text-[13.5px] text-amber">
                {carried ? 'Every statement from this note is now in the past, so it no longer steers the forecast.' : n.fell_back_to_unsteered === false ? 'No statements returned.' : 'No statement kept for this note, so it does not steer the forecast.'}
              </p>
            )}
            {carried ? (
              <p className="narrow mt-2.5 border-t border-line pt-2 text-[13px] text-soft" data-testid="carried-line">
                <span className="font-semibold text-local">Carried forward, Qwen4 not asked again. </span>
                {how[0].toUpperCase() + how.slice(1)}.
                {carried.statements_past_and_dropped > 0 && ` ${carried.statements_past_and_dropped} ${carried.statements_past_and_dropped === 1 ? 'statement was' : 'statements were'} already in the past and dropped.`}
              </p>
            ) : (
              <dl className="narrow mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line pt-2 text-[13px] text-mute">
                {n.attempts != null && <Fact k="attempts" v={String(n.attempts)} />}
                {n.ms != null && <Fact k="time" v={n.cached ? 'none (cached)' : fmtSec(n.ms)} />}
                {n.reasoning_tokens != null && <Fact k="thinking tokens" v={num(n.reasoning_tokens)} />}
                {n.cached && <span className="rounded-sm border border-local/60 px-1.5 py-px font-semibold text-local">cached</span>}
              </dl>
            )}
          </>
        )}
      </div>
    </article>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt>{k}</dt>
      <dd className="font-mono text-[12.5px] text-paper">{v}</dd>
    </div>
  );
}
