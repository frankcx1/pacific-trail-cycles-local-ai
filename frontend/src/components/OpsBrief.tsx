import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Clock, Selection } from '../data/source';
import { useNow } from '../data/source';
import { ALERT_RULE, brokenEdge, falseAlarms } from '../lib/falseAlarms';
import { describeCite, fmtSec, num, shortName } from '../lib/format';
import type { Anomaly } from '../types';
import type { View } from './ControlRoom';

/** Says who wrote the line that follows: Python from the data, or Qwen4. */
function Tag({ tone, children }: { tone: 'paper' | 'steer'; children: React.ReactNode }) {
  return <span className={`narrow mr-2 inline-block rounded-sm border px-1.5 py-px align-[1px] text-[12px] leading-tight font-semibold whitespace-nowrap ${tone === 'steer' ? 'border-steer/60 text-steer' : 'border-mute text-paper'}`}>{children}</span>;
}

function Banner({ tone, title, children, onClick, testid, hint }: { tone: 'coral' | 'amber' | 'steer' | 'local'; title: React.ReactNode; children: React.ReactNode; onClick?: () => void; testid?: string; hint?: string }) {
  const c = { coral: 'border-coral bg-coral/10', amber: 'border-amber bg-amber/10', steer: 'border-steer/60 bg-steer/5', local: 'border-local bg-local/10' }[tone];
  const t = { coral: 'text-coral', amber: 'text-amber', steer: 'text-steer', local: 'text-local' }[tone];
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} data-testid={testid} title={hint} className={`block w-full shrink-0 rounded-md border-l-[3px] px-3 py-1.5 text-left ${c} ${onClick ? 'hover:brightness-125' : ''}`}>
      <div className={`text-[13.5px] font-bold ${t}`}>{title}</div>
      <div className="mt-0.5 text-[13px] leading-snug text-soft">{children}</div>
    </Tag>
  );
}

/** An action's citation chips. Normally they wrap. When the brief has to tighten they go on one line, and the ones
 *  that do not fit are counted in a last "+N more" chip (hover lists them all): no chip is ever cut off or faded out. */
function CiteChips({ oneLine, all, children }: { oneLine: boolean; all: string[]; children: React.ReactNode[] }) {
  const row = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(children.length);
  // drop one chip at a time until the line fits (the component is re-keyed, so every new brief starts from all of them)
  useLayoutEffect(() => {
    const el = row.current;
    if (oneLine && el && el.scrollWidth > el.clientWidth + 0.5 && shown > 1) setShown(shown - 1);
  });
  const hidden = children.length - shown;
  return (
    <div ref={row} className={`mt-0.5 flex gap-1 ${oneLine ? 'flex-nowrap overflow-hidden [&>*]:shrink-0 [&>*]:whitespace-nowrap' : 'flex-wrap'}`} title={oneLine ? all.join(', ') : undefined}>
      {oneLine ? children.slice(0, shown) : children}
      {oneLine && hidden > 0 && <span className="narrow rounded-sm border border-dashed border-line-2 px-1.5 py-px text-[12.5px] text-soft" title={all.slice(shown).join(', ')}>+{hidden} more</span>}
    </div>
  );
}

export default function OpsBrief({ view, clock, sel, setSel }: { view: View; clock: Clock; sel: Selection; setSel: (s: Selection) => void }) {
  const { lastRun, live, run, lookup, state } = view;
  const briefStage = run.stages.brief;
  const now = useNow(clock, live && briefStage.status === 'running');

  // A brief is as long as Qwen4 writes it. If it does not fit the panel, tighten it one step at a time
  // (chips on one line, shorter banners, smaller type, then no quoted explanations) before falling back to scrolling.
  const body = useRef<HTMLDivElement>(null);
  const [tight, setTight] = useState(0);
  const runId = lastRun?.run_id ?? '';
  useLayoutEffect(() => { setTight(0); }, [runId]);
  useLayoutEffect(() => {
    const el = body.current;
    if (el && tight < 4 && el.scrollHeight > el.clientHeight + 1) setTight(tight + 1);
  });
  useEffect(() => {
    const again = () => setTight(0);
    window.addEventListener('resize', again);
    void document.fonts?.ready.then(again);
    return () => window.removeEventListener('resize', again);
  }, []);
  const frame = 'flex min-h-0 min-w-0 flex-col rounded-lg border border-line bg-panel';
  const title = (
    <header className="flex h-11 min-w-0 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
      <h2 className="text-[16px] font-bold whitespace-nowrap">Qwen4 Morning Ops Brief</h2>
      {!live && lastRun?.brief && <span className="narrow text-[13.5px] text-soft">written on this machine in {fmtSec(lastRun.stages.brief.ms)}</span>}
    </header>
  );

  if (live) {
    const writing = briefStage.status === 'running';
    return (
      <section className={frame} aria-label="Ops brief">
        {title}
        <div className="flex flex-1 flex-col px-5 pt-8">
          {writing ? (
            <>
              <p className="text-[19px] font-semibold text-steer">Qwen4 is writing the brief</p>
              <p className="mt-1 font-mono text-[30px] font-semibold text-steer">{briefStage.startedAt != null ? fmtSec(Math.max(0, now - briefStage.startedAt)) : ''}</p>
              <p className="mt-3 max-w-[40ch] text-[14px] text-soft">It only sees the checked bundle: guardrail alerts, Chronos-3 totals and peaks, steering deltas. Python then checks every number it wrote.</p>
            </>
          ) : (
            <>
              <p className="text-[19px] font-semibold">The brief comes last</p>
              <p className="mt-2 max-w-[40ch] text-[14px] text-soft">
                {view.qwenOffline ? 'Qwen4 is offline, so no brief will be written for this run.' : `Qwen4 writes it once Python and Chronos-3 have finished with Day ${run.day_number ?? ''}, from their numbers only.`}
              </p>
            </>
          )}
        </div>
      </section>
    );
  }

  if (!lastRun) {
    return (
      <section className={frame} aria-label="Ops brief">
        {title}
        <div className="flex flex-1 flex-col justify-center px-6">
          <p className="text-[21px] leading-snug font-semibold">No brief yet.</p>
          <p className="mt-2 max-w-[38ch] text-[15px] text-soft">Press Step +1 Day. The four branches report in, the pipeline runs on this machine, and the morning actions appear here.</p>
        </div>
      </section>
    );
  }

  const brief = lastRun.brief;
  // one banner per branch for out-of-band days
  const byBranch = new Map<string, Anomaly[]>();
  lastRun.anomalies.forEach((a) => byBranch.set(a.branch_id, [...(byBranch.get(a.branch_id) ?? []), a]));
  const covered = new Set([...lastRun.alerts.map((a) => `${a.branch_id}|${a.kind}`), ...lastRun.anomalies.map((a) => `${a.branch_id}|ANOMALY`)]);
  const alarms = falseAlarms(lastRun);
  // Python writes the brief's EVENT alerts one-for-one from the same list as the false-alarm entries, so when that list
  // has entries the green cards say it once and the EVENT alerts are not repeated. Every other kind is untouched.
  const extra = (brief?.alerts ?? []).filter((a) => !covered.has(`${a.branch_id}|${a.kind}`) && !(alarms.length > 0 && a.kind === 'EVENT'));
  // branch_id can hold two ids ("B03_SUBURBIA, B04_COASTAL"): name every shop
  const names = (ids: string) => ids.split(',').map((x) => lookup.branchName(x.trim())).filter(Boolean).join(' + ');

  return (
    <section className={frame} aria-label="Ops brief" data-testid="ops-brief">
      {title}
      <div ref={body} data-tight={tight} className={`thin-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-4 ${tight >= 4 ? 'gap-1 py-2' : tight >= 2 ? 'gap-1.5 py-2.5' : 'gap-2 py-3'}`}>
        {lastRun.alerts.map((a, i) => (
          <Banner key={`al${i}`} tone={a.kind === 'MISSING_REPORT' ? 'coral' : 'amber'} title={`${lookup.branchName(a.branch_id)}: ${a.kind === 'MISSING_REPORT' ? 'missing report' : a.kind === 'QUARANTINED_TYPO' ? 'quarantined typo' : a.kind.toLowerCase().replace(/_/g, ' ')}`} onClick={() => setSel({ branch: a.branch_id, category: a.category ?? sel.category })}>
            {a.category ? `${lookup.categoryLabel(a.category)}: ` : ''}
            {a.detail}
            {a.manager_said && tight < 3 && <span className="clamp-1 mt-0.5 text-mute" title={a.manager_said}>Manager: "{a.manager_said}"</span>}
          </Banner>
        ))}
        {[...byBranch.entries()].map(([bid, list]) => (
          <Banner key={`an${bid}`} tone="coral" title={`${lookup.branchName(bid)}: outside Chronos-3's normal range (5-95%)`} onClick={() => setSel({ branch: bid, category: list[0].category })}>
            {list.map((a) => `${lookup.categoryLabel(a.category)} ${num(a.actual)} (normal range ${num(a.expected_p05)} to ${num(a.expected_p95)})`).join(', ')}
            {list[0].judged_against && <span className="text-mute">, judged against {list[0].judged_against}</span>}
            {list[0].manager_explanation && tight < 4 && <span className={`${tight >= 1 ? 'clamp-1' : 'clamp-2'} mt-0.5 text-mute`} title={list[0].manager_explanation}>Manager's explanation, as read by Qwen4: {list[0].manager_explanation}</span>}
          </Banner>
        ))}
        {/* computed by Python from the stored forecasts and today's actuals: the database side, not Qwen4's commentary */}
        {alarms.map((f, i) => {
          const edge = brokenEdge(f);
          return (
            <Banner
              key={`fa${i}`}
              tone="local"
              testid="false-alarm-brief"
              hint={`${ALERT_RULE} Click to show it on the chart.`}
              onClick={() => setSel({ branch: f.branch_id, category: f.category })}
              title={
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                      <path d="M2.5 7.5 L5.8 10.6 L11.5 3.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    False alarm prevented
                  </span>
                  <span className="narrow rounded-sm border border-mute px-1.5 py-px text-[12px] leading-tight font-semibold whitespace-nowrap text-paper">Python, from the database</span>
                </span>
              }
            >
              <span className="text-paper">
                {shortName(lookup.branchName(f.branch_id))} {lookup.categoryLabel(f.category).toLowerCase()} actual {num(f.actual)} matched the steered forecast of {num(f.steered_p50)}; numbers-only expected about {num(f.numbers_only_p50)} ({edge.word} {num(edge.value)}).
              </span>
            </Banner>
          );
        })}
        {extra.map((a, i) => (
          <Banner key={`ex${i}`} tone="steer" testid="brief-extra-alert" title={`${names(a.branch_id)}: ${a.kind.toLowerCase().replace(/_/g, ' ')}, ${brief?.alerts_written_by === 'python' ? 'from the data' : "in Qwen4's words"}`}>
            <span className={tight >= 1 ? 'clamp-1' : 'clamp-2'} title={a.text}>{a.text}</span>
          </Banner>
        ))}

        {brief ? (
          <>
            {brief.headline_facts ? (
              <div className="mt-0.5" data-testid="brief-headline">
                <p className={`leading-[1.3] font-semibold tracking-[-0.005em] ${tight >= 2 ? 'text-[15px]' : 'text-[16px]'}`} data-testid="brief-facts">
                  <Tag tone="paper">counts from the database</Tag>
                  {brief.headline_facts}
                </p>
                {brief.commentary && (
                  <p className={`mt-1.5 text-soft ${tight >= 3 ? 'text-[12.5px] leading-[1.36]' : tight === 2 ? 'text-[13px] leading-[1.38]' : 'text-[13.5px] leading-[1.42]'}`} data-testid="brief-commentary">
                    <Tag tone="steer">Qwen4's words</Tag>
                    {brief.commentary}
                  </p>
                )}
              </div>
            ) : (
              <p className={`mt-0.5 leading-[1.3] font-semibold tracking-[-0.005em] ${tight >= 2 ? 'text-[15px]' : 'text-[16px]'}`} data-testid="brief-headline">{brief.headline}</p>
            )}
            <ol className={tight >= 4 ? 'space-y-0.5' : tight >= 2 ? 'space-y-1' : 'space-y-1.5'}>
              {brief.actions.map((act, i) => (
                <li key={i} className="grid grid-cols-[26px_1fr] gap-x-2">
                  <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-paper text-[12.5px] font-bold text-ink">{i + 1}</span>
                  <div className="min-w-0">
                    <p className={`text-paper ${tight >= 3 ? 'text-[12.5px] leading-[1.36]' : tight === 2 ? 'text-[13px] leading-[1.38]' : 'text-[13.5px] leading-[1.42]'}`}>
                      <span className="mr-1.5 font-bold text-steer">{names(act.branch_id)}.</span>
                      {act.text}
                    </p>
                    <CiteChips key={`${runId}|${i}|${tight >= 1}`} oneLine={tight >= 1} all={act.cites}>
                      {act.cites.map((k) => {
                        const c = describeCite(k, state.branches, state.categories, lastRun.bundle);
                        const go = c.branch ? () => setSel({ branch: c.branch!, category: c.category ?? sel.category }) : undefined;
                        return go ? (
                          <button key={k} onClick={go} title={`${k} (show on the chart)`} className="narrow rounded-sm border border-line-2 px-1.5 py-px text-[12.5px] text-soft hover:border-steer hover:text-steer">
                            {c.label}
                          </button>
                        ) : (
                          <span key={k} title={k} className="narrow rounded-sm border border-line-2 px-1.5 py-px text-[12.5px] text-soft">{c.label}</span>
                        );
                      })}
                    </CiteChips>
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <div className="my-auto px-2">
            <p className="text-[19px] font-semibold text-amber">{lastRun.qwen_used === false ? 'Qwen4 offline' : 'No brief came back'}</p>
            <p className="mt-2 max-w-[40ch] text-[14.5px] text-soft">
              {lastRun.qwen_used === false
                ? 'No brief was written for this run. Parse, translate and brief were skipped, not faked. The guardrails and the numbers-only Chronos-3 forecast still ran.'
                : 'Qwen4 did not return a usable brief for this run, so nothing is shown here.'}
            </p>
          </div>
        )}
      </div>
      {brief && (
        <footer className="shrink-0 border-t border-line px-4 py-2.5 text-[13px]" data-testid="brief-footer">
          {lastRun.unverified_numbers.length === 0 && !(lastRun.count_problems ?? []).length ? (
            <span className="flex items-center gap-2 text-local">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M2.5 7.5 L5.8 10.6 L11.5 3.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Every number checked against the data bundle
              {(brief.alerts_removed_by_python ?? []).length > 0 && <span className="text-amber">, {brief.alerts_removed_by_python!.length} alert(s) in Qwen4's draft removed by Python</span>}
            </span>
          ) : (
            <span className="clamp-2 text-amber" title={(lastRun.count_problems ?? []).join('; ')}>
              {lastRun.unverified_numbers.length > 0 && <>Not found in the data bundle: {lastRun.unverified_numbers.map((n) => num(n)).join(', ')}. </>}
              {(lastRun.count_problems ?? []).length > 0 && <>Count check: {(lastRun.count_problems ?? []).join('; ')}.</>}
            </span>
          )}
        </footer>
      )}
    </section>
  );
}
