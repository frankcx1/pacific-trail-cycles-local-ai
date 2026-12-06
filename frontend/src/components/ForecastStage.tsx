import { useMemo, useState } from 'react';
import type { Selection, Source } from '../data/source';
import { captureFlags } from '../lib/captureFlags';
import { falseAlarms } from '../lib/falseAlarms';
import { num, shortName, signed } from '../lib/format';
import AggregateCards from './AggregateCards';
import type { View } from './ControlRoom';
import ForecastChart, { STEER_FADE_MS } from './ForecastChart';
import TranslationFeed from './TranslationFeed';

/** `marks` puts up to two dots on a pill: the first says what wants a look, the second (green) a prevented false alarm. */
function Pills<T extends string>({ items, value, onPick, marks, testid }: { items: { id: T; label: string }[]; value: T; onPick: (id: T) => void; marks?: Record<string, { dot: string; why?: string }[] | undefined>; testid: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="tablist">
      {items.map((it) => {
        const on = it.id === value;
        const dots = marks?.[it.id] ?? [];
        return (
          <button
            key={it.id}
            role="tab"
            aria-selected={on}
            data-testid={`${testid}-${it.id}`}
            onClick={() => onPick(it.id)}
            title={dots.map((d) => d.why).filter(Boolean).join('; ') || undefined}
            className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[13.5px] font-semibold whitespace-nowrap transition-colors ${on ? 'border-paper bg-paper text-ink' : 'border-line-2 text-soft hover:border-mute hover:text-paper'}`}
          >
            {dots.length > 0 && (
              <span className="flex items-center gap-[3px]">
                {dots.map((d, i) => <span key={i} className={`h-2 w-2 rounded-full ${d.dot} ${d.dot === 'bg-local' && on ? 'ring-1 ring-ink/40' : ''}`} />)}
              </span>
            )}
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

export default function ForecastStage({ view, source, sel, setSel }: { view: View; source: Source; sel: Selection; setSel: (s: Selection) => void }) {
  const { state, lastRun, live, run } = view;
  const series = source.series;
  const alarms = useMemo(() => falseAlarms(lastRun), [lastRun]);
  // "Text Steering" is on again for every new chart (another shop, another category, another run)
  const chartKey = `${sel.branch}|${sel.category}|${lastRun?.run_id ?? ''}`;
  const [steer, setSteer] = useState<{ key: string; on: boolean } | null>(null);
  const steerOn = steer?.key === chartKey ? steer.on : captureFlags.steerDefaultOn;

  // Stage 4 takes the whole column while notes are being translated, and holds it until the new forecast is in.
  if (live && run.notes.length > 0) {
    return (
      <section className="min-h-0 min-w-0" aria-label="Translation in progress">
        <TranslationFeed view={view} clock={source.clock} />
      </section>
    );
  }

  // a dot on a branch pill: something on that branch wants a look (red anomaly, amber guardrail, cyan steering)
  // a second, green dot: a false alarm was prevented at that shop (and, on the category pills, in that category)
  const marks: Record<string, { dot: string; why?: string }[] | undefined> = {};
  const catMarks: Record<string, { dot: string; why?: string }[] | undefined> = {};
  if (lastRun && !live) {
    for (const b of state.branches) {
      const first = lastRun.anomalies.some((a) => a.branch_id === b.branch_id)
        ? 'bg-coral'
        : lastRun.alerts.some((a) => a.branch_id === b.branch_id)
          ? 'bg-amber'
          : lastRun.statements[b.branch_id]?.length
            ? 'bg-steer'
            : undefined;
      marks[b.branch_id] = [...(first ? [{ dot: first }] : []), ...(alarms.some((f) => f.branch_id === b.branch_id) ? [{ dot: 'bg-local', why: 'False alarm prevented here' }] : [])];
    }
    for (const f of alarms) if (f.branch_id === sel.branch) catMarks[f.category] = [{ dot: 'bg-local', why: 'False alarm prevented in this category' }];
  }
  const unit = sel.category === 'service_bay' ? 'work orders closed per day' : 'units sold per day';
  const steered = !!series?.steered;
  const st = series?.steering;
  const alarm = (!live && series && alarms.find((f) => f.branch_id === series.branch && f.category === series.category && f.date === series.sim_date)) || null;
  const noEvent = 'No event in today\'s notes: nothing sent to the translator, forecast unchanged';
  const translateDone = run.stages.translate.status === 'done' ? run.stages.translate.info : undefined;

  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-2" aria-label="Forecast">
      <header className="flex min-h-8 min-w-0 shrink-0 flex-wrap items-center justify-between gap-2" data-testid="tab-row">
        <Pills testid="branch" items={state.branches.map((b) => ({ id: b.branch_id, label: shortName(b.name) }))} value={sel.branch} onPick={(branch) => setSel({ ...sel, branch })} marks={marks} />
        <Pills testid="category" items={state.categories} value={sel.category} onPick={(category) => setSel({ ...sel, category })} marks={catMarks} />
      </header>

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col rounded-lg border border-line bg-panel">
        <div className="narrow flex h-10 shrink-0 items-center gap-4 border-b border-line px-3.5 text-[13.5px] text-soft">
          <Key label="Actual"><path d="M1 5 H27" stroke="#F8FAFC" strokeWidth="2.2" /></Key>
          {!!series?.baseline.length && <Key label="Chronos-3 baseline, numbers only"><path d="M1 5 H27" stroke="#94A3B8" strokeWidth="2.2" strokeDasharray="1 5" strokeLinecap="round" /></Key>}
          {steered && !live && (
            // with Text Steering off these two keys leave with the layers they describe (they keep their place, so nothing shifts)
            <span className="flex items-center gap-4 transition-opacity" style={{ opacity: steerOn ? 1 : 0, transitionDuration: `${STEER_FADE_MS}ms` }} aria-hidden={!steerOn}>
              <Key label="Chronos-3 + Qwen4 steered">
                <rect x="0" y="0" width="28" height="10" fill="#22D3EE" opacity="0.3" />
                <path d="M1 5 H27" stroke="#22D3EE" strokeWidth="3" />
              </Key>
              {series!.statements.length > 0 && (
                <Key label="days the note names">
                  <rect x="4" y="0" width="20" height="10" fill="#22D3EE" opacity="0.12" />
                  <path d="M4 1 H24" stroke="#22D3EE" strokeWidth="2" />
                </Key>
              )}
            </span>
          )}
          <span className="narrow ml-auto flex items-center gap-3 whitespace-nowrap">
            {live ? (
              translateDone && (translateDone.notes ?? 0) === 0 && run.notes.length === 0 && !view.qwenOffline ? (
                <span className="font-semibold text-paper" data-testid="no-event">
                  {noEvent} <span className="font-normal text-mute">/ Day {run.day_number ?? state.day_number + 1} redraws when the run finishes</span>
                </span>
              ) : (
                <span className="font-semibold text-paper">
                  Day {run.day_number ?? state.day_number + 1} is coming in <span className="font-normal text-mute">/ this chart still shows {state.label.split(' - ')[0]} and redraws when the run finishes</span>
                </span>
              )
            ) : steered ? (
              <SteerSwitch on={steerOn} onChange={(on) => setSteer({ key: chartKey, on })} />
            ) : lastRun && !view.qwenOffline ? (
              lastRun.stages.translate?.notes === 0 ? <span className="text-mute" data-testid="no-event">{noEvent}</span> : <span className="text-mute">No shop note steers this series</span>
            ) : lastRun ? (
              <span className="text-amber">Qwen4 offline: numbers-only forecast</span>
            ) : null}
          </span>
        </div>

        <div className={`relative min-h-0 flex-1 transition-opacity duration-500 ${live ? 'opacity-45' : ''}`} data-testid="chart" data-false-alarm={alarm ? 'shown' : undefined} data-anomaly={!live && series?.anomaly ? `actual ${series.anomaly.actual}, normal range ${series.anomaly.p05} to ${series.anomaly.p95}` : undefined} data-steered={steered && !live ? 'yes' : undefined} data-series={series ? `${series.branch}|${series.category}|${series.sim_date}` : undefined}>
          {series && <ForecastChart series={series} unit={unit} steerOn={steerOn} falseAlarm={alarm} />}
          {/* what the steering did to the 14-day total: it sits under the switch and fades with the cyan curve */}
          {steered && !live && (
            <div className="narrow pointer-events-none absolute top-[5px] right-3.5 text-[13.5px] whitespace-nowrap text-soft transition-opacity" style={{ opacity: steerOn ? 1 : 0, transitionDuration: `${STEER_FADE_MS}ms` }} aria-hidden={!steerOn} data-testid="steer-delta">
              {st ? (
                <>
                  14-day median <span className="font-mono text-mute">{num(st.baseline_p50_sum)}</span> to <span className="font-mono font-semibold text-steer">{num(st.steered_p50_sum)}</span>
                  {st.delta_pct != null && <span className="ml-1.5 font-mono font-semibold text-paper">{signed(st.delta_pct)}%</span>}
                </>
              ) : (
                <span className="text-mute">No shop note steers this series</span>
              )}
            </div>
          )}
          {series && series.baseline.length === 0 && !live && (
            <div className="pointer-events-none absolute top-[30%] right-[3%] w-[27%] text-center">
              <p className="text-[17px] font-semibold text-paper">No forecast yet</p>
              <p className="mt-1 text-[13.5px] text-mute">Press Step +1 Day. Chronos-3 fills these 14 days once the first branch messages are in.</p>
            </div>
          )}
        </div>

      </div>

      <AggregateCards view={view} series={series} branch={sel.branch} category={sel.category} />
    </section>
  );
}

/** "Text Steering: OFF / ON". Off leaves only what Chronos-3 forecasts from the numbers; on brings back what the notes add. */
function SteerSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      data-testid="steer-toggle"
      data-on={on}
      title={on ? 'Hide the steered forecast: show the numbers-only baseline alone' : 'Show the text-steered forecast again'}
      className="group flex h-8 shrink-0 items-center gap-2 whitespace-nowrap"
    >
      <span className="text-[13.5px] font-semibold text-paper">Text Steering</span>
      <span className={`relative grid h-[26px] w-[86px] grid-cols-2 items-center rounded-full border text-[12.5px] font-bold transition-colors duration-300 ${on ? 'border-steer/70 bg-steer/10' : 'border-mute bg-ink'} group-hover:border-paper`}>
        <span className={`absolute top-[2px] bottom-[2px] left-[2px] w-[40px] rounded-full transition-[translate,background-color] duration-300 ${on ? 'translate-x-[40px] bg-steer' : 'translate-x-0 bg-soft'}`} />
        <span className={`relative text-center transition-colors duration-300 ${on ? 'text-soft' : 'text-ink'}`}>OFF</span>
        <span className={`relative text-center transition-colors duration-300 ${on ? 'text-ink' : 'text-soft'}`}>ON</span>
      </span>
    </button>
  );
}

function Key({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <svg width="28" height="10" viewBox="0 0 28 10" aria-hidden="true">{children}</svg>
      {label}
    </span>
  );
}
