import type { Selection } from '../data/source';
import { fmtMs, fmtRange, num, squash } from '../lib/format';
import type { Branch, FeedMessage, FeedStatus } from '../types';
import type { View } from './ControlRoom';

const STATUS: Record<FeedStatus, { text: string; cls: string }> = {
  ACCEPTED: { text: 'Accepted', cls: 'border-local/60 text-local' },
  EVENT_DETECTED: { text: 'Event detected', cls: 'border-steer/70 bg-steer/10 text-steer' },
  QUARANTINED_TYPO: { text: 'Quarantined typo', cls: 'border-amber bg-amber/15 text-amber' },
  MISSING_REPORT: { text: 'Missing report', cls: 'border-coral bg-coral/15 text-coral' },
};

/** Short labels for the safety-stock cells of an empty card; a category that is not listed keeps the API's own label. */
const STOCK_LABEL: Record<string, string> = { commuter_ebike: 'E-Bike safety stock', gravel_road: 'Gravel safety stock' };

function Badge({ status }: { status: FeedStatus }) {
  const s = STATUS[status] ?? { text: status, cls: 'border-line-2 text-soft' };
  return <span className={`narrow shrink-0 rounded-sm border px-1.5 py-0.5 text-[12.5px] font-semibold whitespace-nowrap ${s.cls}`}>{s.text}</span>;
}

/** The three reported figures. A flagged cell is the number the guardrail refused. */
function Units({ view, units, flagged, revenue }: { view: View; units: Record<string, number | null> | null | undefined; flagged?: string[]; revenue?: number | null }) {
  return (
    <div className={`grid w-full gap-1.5 ${revenue !== undefined ? 'grid-cols-[1.22fr_1fr_1fr_1.1fr]' : 'grid-cols-3'}`}>
      {view.state.categories.map((c) => {
        const v = units?.[c.id];
        const bad = flagged?.includes(c.id);
        return (
          <div key={c.id} className={`min-w-0 rounded-sm border px-1.5 py-1 ${bad ? 'border-amber bg-amber/10' : 'border-line bg-ink/50'}`}>
            <div className={`narrow truncate text-[12.5px] ${bad ? 'text-amber' : 'text-soft'}`}>{c.label}</div>
            <div className={`text-[18px] leading-tight font-semibold ${bad ? 'text-amber line-through decoration-2' : v == null ? 'text-mute' : 'text-paper'}`}>{v == null ? 'none' : num(v)}</div>
          </div>
        );
      })}
      {revenue !== undefined && (
        <div className="min-w-0 rounded-sm border border-line bg-ink/50 px-1.5 py-1">
          <div className="narrow truncate text-[12.5px] text-soft">Till</div>
          <div className={`text-[18px] leading-tight font-semibold ${revenue == null ? 'text-mute' : 'text-paper'}`}>{revenue == null ? 'none' : `$${num(revenue)}`}</div>
        </div>
      )}
    </div>
  );
}

function Shell({ branch, selected, onSelect, right, children }: { branch: Branch; selected: boolean; onSelect: () => void; right: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      data-testid={`inbox-${branch.branch_id}`}
      className={`flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-hidden rounded-md border px-3 py-1.5 text-left transition-colors ${selected ? 'border-paper bg-raise' : 'border-line bg-panel hover:border-line-2'}`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="truncate text-[15px] font-semibold">{branch.name}</span>
        {right}
      </div>
      {children}
    </button>
  );
}

export default function Inbox({ view, sel, setSel, imageUrl }: { view: View; sel: Selection; setSel: (s: Selection) => void; imageUrl: (p: string) => string }) {
  const { state, lastRun, live, run } = view;
  const pick = (b: string) => setSel({ ...sel, branch: b });
  const feedDone = run.stages.feed.status === 'done';

  return (
    <section className="flex min-h-0 min-w-0 flex-col" aria-label="Branch inbox">
      <header className="flex h-8 min-w-0 shrink-0 items-baseline justify-between gap-3">
        <h2 className="text-[16px] font-bold">Branch inbox</h2>
        <span className="narrow text-[13.5px] text-soft">
          {live ? `Day ${run.day_number ?? ''} arriving, ${Object.keys(run.parsed).length} of ${state.branches.length} read` : lastRun ? `${lastRun.feed.length} messages, as received` : 'nothing received yet'}
        </span>
      </header>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        {state.branches.map((b) => {
          const selected = sel.branch === b.branch_id;
          if (live) {
            const f = run.feed[b.branch_id];
            const p = run.parsed[b.branch_id];
            const v = run.validated[b.branch_id];
            const offline = !!p && p.parsed == null && view.qwenOffline;
            const units = v?.units ?? f?.pos?.units ?? p?.parsed?.reported_units;
            const status = v ? (
              <Badge status={v.status} />
            ) : p ? (
              <span className="narrow shrink-0 text-[12.5px] text-steer">{offline ? 'not read' : `read in ${fmtMs(p.ms)}`}</span>
            ) : f ? (
              <span className="narrow shrink-0 rounded-sm border border-line-2 px-1.5 py-0.5 text-[12.5px] font-semibold text-soft" data-testid="received">received</span>
            ) : (
              <span className="narrow shrink-0 text-[12.5px] text-mute">{feedDone ? 'waiting for Qwen4' : 'arriving'}</span>
            );
            return (
              <Shell key={b.branch_id} branch={b} selected={selected} onSelect={() => pick(b.branch_id)} right={status}>
                {f && (
                  <>
                    {units ? (
                      <Units view={view} units={units} flagged={v?.detail.map((d) => d.split(':')[0])} revenue={f.pos?.revenue_usd ?? p?.parsed?.reported_revenue_usd ?? null} />
                    ) : (
                      <p className="narrow rounded-sm border border-dashed border-line-2 px-2 py-1.5 text-[13px] text-soft">{p ? 'No sales figures in this message.' : 'No POS export attached. Any figures are in the text below, waiting for Qwen4 to read them.'}</p>
                    )}
                    <div className="flex w-full shrink-0 gap-2.5">
                      {f.image && <img src={imageUrl(f.image)} alt="Whiteboard photo" className="h-[40px] w-[56px] shrink-0 rounded-sm border border-line-2 object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                      <p className="clamp-2 text-[13.5px] leading-snug text-soft">{f.note ? squash(f.note) : 'No note.'}</p>
                    </div>
                  </>
                )}
                {p ? (
                  <>
                    {!f && <Units view={view} units={v?.units ?? p.parsed?.reported_units} flagged={v?.detail.map((d) => d.split(':')[0])} />}
                    {offline && <p className="text-[13px] text-amber">Qwen4 offline: this message was not read.</p>}
                    {v?.detail.map((d, i) => (
                      <p key={i} className="text-[13px] text-amber">{labelDetail(view, d)}</p>
                    ))}
                    {p.parsed?.event_detected && p.parsed.event_summary && <Finding tone="steer" lead="Qwen4 found an event">{p.parsed.event_summary}</Finding>}
                    {p.whiteboard?.constraint_detected && p.whiteboard.constraint_summary && <Finding tone="steer" lead="Read from the photo">{p.whiteboard.constraint_summary}</Finding>}
                    {!f && !p.parsed?.event_detected && p.parsed?.explains_todays_numbers && !v?.detail.length && <p className="clamp-2 text-[13px] text-soft">{p.parsed.explains_todays_numbers}</p>}
                    {p.reads > 1 && <SecondRead problems={p.first_read_problems} />}
                  </>
                ) : f ? null : (
                  <div className="mt-1 space-y-2" aria-hidden="true">
                    <div className="h-11 rounded-sm bg-line/60" />
                    <div className="h-3 w-4/5 rounded-sm bg-line/60" />
                    <div className="h-3 w-3/5 rounded-sm bg-line/60" />
                  </div>
                )}
              </Shell>
            );
          }
          const m = lastRun?.feed.find((x) => x.branch_id === b.branch_id);
          if (!m) {
            return (
              <Shell key={b.branch_id} branch={b} selected={selected} onSelect={() => pick(b.branch_id)} right={<span className="narrow shrink-0 text-[12.5px] text-mute">{b.region}</span>}>
                <p className="text-[13.5px] text-soft">No message yet.</p>
                <dl className="narrow mt-auto grid w-full grid-cols-3 gap-3 text-[13px]" data-testid="inbox-stats">
                  <div className="min-w-0 rounded-sm border border-line px-2 py-1">
                    <dt className="text-[12.5px] leading-tight text-mute" title="Service bay capacity">Bay capacity</dt>
                    <dd className="text-[15px] font-semibold whitespace-nowrap text-paper">{b.mechanic_capacity} <span className="text-[13px] font-normal text-soft">a day</span></dd>
                  </div>
                  {Object.entries(b.target_safety_stock).map(([cat, n]) => (
                    <div key={cat} className="min-w-0 rounded-sm border border-line px-2 py-1">
                      <dt className="text-[12.5px] leading-tight text-mute" title={`${view.lookup.categoryLabel(cat)}: target safety stock`}>{STOCK_LABEL[cat] ?? view.lookup.categoryLabel(cat)}</dt>
                      <dd className="text-[15px] font-semibold whitespace-nowrap text-paper">{num(n)}{STOCK_LABEL[cat] ? null : <span className="text-[13px] font-normal text-soft"> safety stock</span>}</dd>
                    </div>
                  ))}
                </dl>
              </Shell>
            );
          }
          return <MessageCard key={b.branch_id} view={view} b={b} m={m} selected={selected} onSelect={() => pick(b.branch_id)} imageUrl={imageUrl} />;
        })}
      </div>
    </section>
  );
}

/** "commuter_ebike: 42 is more than 3x ..." -> "Commuter E-Bikes: 42 is more than 3x ..." */
function labelDetail(view: View, d: string): string {
  const i = d.indexOf(':');
  return i > 0 ? `${view.lookup.categoryLabel(d.slice(0, i))}${d.slice(i)}` : d;
}

function Finding({ tone, lead, children }: { tone: 'steer' | 'amber' | 'coral'; lead: string; children: React.ReactNode }) {
  const c = { steer: 'border-steer text-steer', amber: 'border-amber text-amber', coral: 'border-coral text-coral' }[tone];
  return (
    <p className={`clamp-2 border-l-2 pl-2 text-[13px] leading-snug text-soft ${c.split(' ')[0]}`}>
      <span className={`font-semibold ${c.split(' ')[1]}`}>{lead}: </span>
      {children}
    </p>
  );
}

function SecondRead({ problems }: { problems: string[] }) {
  return (
    <p className="clamp-1 text-[12.5px] text-mute" title={problems.join('; ')}>
      <span className="narrow mr-1.5 rounded-sm border border-line-2 px-1.5 py-px font-semibold text-soft">second read</span>
      {problems.length ? `first read ${problems[0]}` : 'Python asked Qwen4 to read it again'}
    </p>
  );
}

function MessageCard({ view, b, m, selected, onSelect, imageUrl }: { view: View; b: Branch; m: FeedMessage; selected: boolean; onSelect: () => void; imageUrl: (p: string) => string }) {
  const alerts = (view.lastRun?.alerts ?? []).filter((a) => a.branch_id === m.branch_id);
  const typed = m.numbers_source === 'message_text';
  const units = m.pos?.units ?? (typed ? m.parsed?.reported_units : null);
  const revenue = m.pos?.revenue_usd ?? (typed ? m.parsed?.reported_revenue_usd : null);
  const flagged = alerts.filter((a) => a.kind === 'QUARANTINED_TYPO' && a.category).map((a) => a.category!);
  const origin = m.numbers_source === 'pos_export' ? 'POS export' : typed ? 'typed by the manager' : 'no numbers';
  const p = m.parsed;
  const quiet = alerts.length === 0 && !p?.event_detected && !m.whiteboard?.constraint_detected && m.parse_reads.reads <= 1;
  return (
    <Shell
      branch={b}
      selected={selected}
      onSelect={onSelect}
      right={
        <span className="flex shrink-0 items-center gap-2">
          <span className="narrow text-[12.5px] text-mute" title={typed ? 'Figures typed into the message and read out by Qwen4; the typo guardrail applies' : undefined}>{origin}</span>
          <Badge status={m.status} />
        </span>
      }
    >
      <Units view={view} units={units} flagged={flagged} revenue={revenue ?? null} />
      <div className="flex w-full shrink-0 gap-2.5">
        {m.image && <img src={imageUrl(m.image)} alt="Whiteboard photo" className="h-[40px] w-[56px] shrink-0 rounded-sm border border-line-2 object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
        <p className={`${quiet ? 'clamp-4' : 'clamp-2'} text-[13.5px] leading-snug text-soft`}>{m.note ? squash(m.note) : 'No note.'}</p>
      </div>
      {alerts.map((a, i) => (
        <Finding key={i} tone={a.kind === 'MISSING_REPORT' ? 'coral' : 'amber'} lead={a.kind === 'MISSING_REPORT' ? 'Guardrail' : `Guardrail, ${view.lookup.categoryLabel(a.category ?? null)}`}>
          {a.detail}
        </Finding>
      ))}
      {p?.event_detected && p.event_summary && (
        <Finding tone="steer" lead={`Qwen4 found an event${p.event_start_date ? `, ${fmtRange(p.event_start_date, p.event_end_date ?? p.event_start_date)}` : ''}`}>{p.event_summary}</Finding>
      )}
      {m.whiteboard?.constraint_detected && m.whiteboard.constraint_summary && <Finding tone="steer" lead="Qwen4 read the photo">{m.whiteboard.constraint_summary}</Finding>}
      {view.qwenOffline && !p && <p className="text-[13px] text-amber">Qwen4 offline: this message was not read.</p>}
      {m.parse_reads.reads > 1 && <SecondRead problems={m.parse_reads.first_read_problems} />}
    </Shell>
  );
}
