import { num } from '../lib/format';
import type { Series, Staffing } from '../types';
import type { View } from './ControlRoom';

function Card({ title, sub, note, children, testid }: { title: string; sub: string; note: string | undefined; children: React.ReactNode; testid: string }) {
  return (
    <div className="flex min-w-0 flex-1 basis-0 flex-col rounded-md border border-line bg-panel px-3.5 py-3" data-testid={testid}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15.5px] leading-tight font-bold">{title}</h3>
          <p className="narrow mt-0.5 text-[13px] leading-tight text-mute">{sub}</p>
        </div>
        {/* the honesty marker: these two cards come from the numbers-only forecast, not the steered one */}
        <span title={note} className="narrow shrink-0 rounded-sm border border-dashed border-mute px-1.5 py-0.5 text-center text-[12px] leading-[1.2] font-semibold whitespace-nowrap text-paper" data-testid="baseline-badge">
          Numbers-only baseline
          <br />
          Chronos-3 aggregation
        </span>
      </div>
      <div className="mt-2 flex min-h-0 flex-1 flex-col justify-between">{children}</div>
    </div>
  );
}

function Stat({ k, v, big, tone }: { k: string; v: string; big?: boolean; tone?: string }) {
  return (
    <div className="min-w-0">
      <div className={`leading-none font-semibold ${big ? 'text-[34px] tracking-[-0.02em]' : 'text-[22px]'} ${tone ?? 'text-paper'}`}>{v}</div>
      <div className="narrow mt-1 text-[13px] whitespace-nowrap text-soft">{k}</div>
    </div>
  );
}

function Pill({ good, children }: { good: boolean; children: React.ReactNode }) {
  return <span className={`shrink-0 rounded-sm px-2.5 py-1 text-[13.5px] font-bold whitespace-nowrap ${good ? 'border border-local/70 text-local' : 'bg-coral text-ink'}`}>{children}</span>;
}

/** A shared scale: the bar is expected demand (solid to the expected p50, lighter to the high-end p90), the tick is the thing compared against it. */
function Gauge({ p50, p90, mark, markLabel, good }: { p50: number; p90: number; mark: number | null; markLabel: string; good: boolean }) {
  const max = Math.max(p90, mark ?? 0) * 1.12 || 1;
  const pct = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="relative h-9 min-w-0 flex-1" aria-hidden="true">
      <div className="absolute inset-x-0 top-1 h-3 rounded-sm bg-line">
        <div className="absolute inset-y-0 left-0 rounded-sm bg-paper/25" style={{ width: pct(p90) }} />
        <div className="absolute inset-y-0 left-0 rounded-sm bg-paper/80" style={{ width: pct(p50) }} />
      </div>
      {mark != null && (
        <>
          <div className={`absolute top-0 h-5 w-[3px] rounded-sm ${good ? 'bg-local' : 'bg-coral'}`} style={{ left: `calc(${pct(mark)} - 1.5px)` }} />
          <div className={`narrow absolute top-[21px] text-[12.5px] leading-none font-semibold whitespace-nowrap ${good ? 'text-local' : 'text-coral'}`} style={mark / max > 0.6 ? { right: `calc(100% - ${pct(mark)} - 2px)` } : { left: `calc(${pct(mark)} - 2px)` }}>
            {markLabel}
          </div>
        </>
      )}
    </div>
  );
}

export default function AggregateCards({ view, series, branch, category }: { view: View; series: Series | null; branch: string; category: string }) {
  const { lastRun, lookup } = view;
  const note = lastRun?.aggregates_note;
  const staffing: Staffing | undefined = lastRun?.staffing[branch];
  const isService = category === 'service_bay';
  const catLabel = lookup.categoryLabel(category);
  const bName = lookup.branchName(branch);
  const sum = series?.sum14 ?? null;
  const max = series?.max7 ?? null;
  const empty = <p className="my-auto text-[14px] text-mute">Appears after the first run.</p>;

  // the service-bay peak always comes from the branch's staffing row (max7 of its service bay); a series' own max7 is only a fallback
  const peak = staffing ? { p50: staffing.peak_day_work_orders_p50, p90: staffing.peak_day_work_orders_p90, cap: staffing.mechanic_capacity } : isService && max ? { p50: max.p50, p90: max.p90, cap: max.mechanic_capacity } : null;
  const capacityPill = staffing && <Pill good={!staffing.over_capacity}>{staffing.over_capacity ? 'OVER CAPACITY' : 'WITHIN CAPACITY'}</Pill>;

  return (
    <div className="min-w-0 shrink-0">
      <div className="flex h-[172px] min-w-0 gap-3">
        {isService ? (
          <Card title="Service Bay Staffing" sub={`${bName}, in place of a reorder target`} note={note} testid="card-reorder">
            {sum && staffing ? (
              <>
                <div className="flex items-end gap-7">
                  <Stat big k="Expected work orders, 14 days (p50)" v={num(sum.p50)} />
                  <Stat k="High-end (p90)" v={num(sum.p90)} />
                  <Stat k="capacity per day" v={num(staffing.mechanic_capacity)} tone={staffing.over_capacity ? 'text-coral' : undefined} />
                </div>
                <div className="flex items-center gap-3">
                  <p className="narrow min-w-0 flex-1 text-[13px] leading-snug text-soft">
                    Busiest day next week: <span className="whitespace-nowrap">{num(staffing.peak_day_work_orders_p50)} expected (p50),</span> <span className="whitespace-nowrap">{num(staffing.peak_day_work_orders_p90)} high-end (p90).</span>
                  </p>
                  {capacityPill}
                </div>
              </>
            ) : empty}
          </Card>
        ) : (
          <Card title="14-Day Reorder Target" sub={`${catLabel}, ${bName}`} note={note} testid="card-reorder">
            {sum ? (
              <>
                <div className="flex items-end gap-7">
                  <Stat big k="Expected units (p50)" v={num(sum.p50)} />
                  <Stat k="High-end / safe stock (p90)" v={num(sum.p90)} />
                  <Stat k="stock on hand" v={sum.stock_on_hand == null ? 'unknown' : num(sum.stock_on_hand)} tone={sum.decision === 'REORDER NOW' ? 'text-coral' : undefined} />
                </div>
                <div className="flex items-center gap-3">
                  <Gauge p50={sum.p50} p90={sum.p90} mark={sum.stock_on_hand} markLabel={`on hand ${sum.stock_on_hand == null ? '' : num(sum.stock_on_hand)}`} good={sum.decision !== 'REORDER NOW'} />
                  {sum.decision && <Pill good={sum.decision !== 'REORDER NOW'}>{sum.decision}</Pill>}
                </div>
              </>
            ) : empty}
          </Card>
        )}

        <Card title="7-Day Peak Service Load" sub={`Service bay, ${bName}`} note={note} testid="card-peak">
          {peak ? (
            <>
              <div className="flex items-end gap-7">
                <Stat big k="Expected busiest day (p50)" v={num(peak.p50)} />
                <Stat k="High-end (p90)" v={num(peak.p90)} />
                <Stat k="mechanic capacity" v={num(peak.cap)} tone={staffing?.over_capacity ? 'text-coral' : undefined} />
              </div>
              <div className="flex items-center gap-3">
                <Gauge p50={peak.p50} p90={peak.p90} mark={peak.cap} markLabel={`capacity ${num(peak.cap)}`} good={!staffing?.over_capacity} />
                {capacityPill}
              </div>
            </>
          ) : empty}
        </Card>
      </div>
      <p className="narrow mt-1.5 flex h-5 items-center gap-2 text-[13px] text-soft" data-testid="aggregates-note" title={note}>
        {note && (
          <>
            <svg width="26" height="6" viewBox="0 0 26 6" className="shrink-0" aria-hidden="true">
              <path d="M1 3 H25" stroke="#94A3B8" strokeWidth="2" strokeDasharray="2 4" strokeLinecap="round" />
            </svg>
            <span className="truncate">{note}</span>
          </>
        )}
      </p>
    </div>
  );
}
