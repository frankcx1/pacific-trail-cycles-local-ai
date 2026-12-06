import { useEffect } from 'react';

/** Static, checked facts about what runs where. Nothing here is read from the API, and nothing should be added
 *  that has not been checked the same way. */
const ROWS: { where: string; what: string; by: string; tone: 'steer' | 'paper' | 'mute'; facts: string[]; job: string }[] = [
  {
    where: 'GPU 1',
    what: 'Qwen4-35B-A3B',
    by: 'Alibaba',
    tone: 'steer',
    facts: ['Apache 2.0', '35B-parameter mixture-of-experts with 3B active per token', 'text + image input', 'runs as a 4-bit GGUF through llama.cpp'],
    job: 'Reads notes, typed closeouts and the whiteboard photo; translates notes into steering statements; writes the brief commentary.',
  },
  {
    where: 'GPU 0',
    what: 'Chronos-3 Large',
    by: 'Amazon',
    tone: 'paper',
    facts: ['Apache 2.0', '1.5B-parameter time-series model', '103 quantile levels (0.001 to 0.999)'],
    job: 'Daily forecasts with bands, 14-day totals, 7-day peaks, text-steered forecasts.',
  },
  {
    where: 'CPU',
    what: 'Python',
    by: '',
    tone: 'mute',
    facts: [],
    job: 'Deterministic guardrails, exact counts and KPIs, alert rules, 0 ms step-shifting of cached statements.',
  },
];

const TONE = {
  steer: { bar: 'bg-steer', chip: 'bg-steer text-ink', name: 'text-steer' },
  paper: { bar: 'bg-paper', chip: 'bg-paper text-ink', name: 'text-paper' },
  mute: { bar: 'bg-mute', chip: 'bg-line-2 text-paper', name: 'text-paper' },
};

export default function StackModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center" role="dialog" aria-modal="true" aria-label="The stack">
      <button className="absolute inset-0 cursor-default bg-ink/75" aria-label="Close" onClick={onClose} />
      <div className="pop-in relative w-[1000px] max-w-[94%] rounded-xl border border-line-2 bg-panel shadow-2xl" data-testid="stack-modal" data-overlay="stack">
        <header className="flex items-start justify-between gap-6 border-b border-line px-6 py-4">
          <div>
            <div className="font-mono text-[12.5px] text-mute">// what runs where</div>
            <h2 className="wide mt-0.5 text-[20px] leading-tight font-bold tracking-[-0.01em] whitespace-nowrap">The stack: two open-weight releases from December 2026, one desktop</h2>
            <p className="mt-1.5 max-w-[820px] text-[14.5px] leading-snug text-soft" data-testid="stack-thesis">
              Two specialist open models, one deterministic harness: Qwen4 handles messy language and photos, Chronos-3 handles forecasting math, and Python enforces the rules between them.
            </p>
          </div>
          <button onClick={onClose} className="shrink-0 rounded-md border border-line-2 px-3 py-1.5 text-[13.5px] text-soft hover:border-paper hover:text-paper">
            Close
          </button>
        </header>

        <ul className="space-y-2.5 px-6 py-4">
          {ROWS.map((r) => {
            const t = TONE[r.tone];
            return (
              <li key={r.where} className="relative grid grid-cols-[92px_1fr] gap-x-4 overflow-hidden rounded-lg border border-line bg-ink/50 py-3 pr-4 pl-5">
                <span className={`absolute inset-y-0 left-0 w-[3px] ${t.bar}`} />
                <div>
                  <span className={`inline-block rounded-sm px-2 py-0.5 font-mono text-[13px] font-semibold ${t.chip}`}>{r.where}</span>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2.5">
                    <span className={`text-[18px] font-bold tracking-[-0.01em] ${t.name}`}>{r.what}</span>
                    {r.by && <span className="text-[14px] text-soft">{r.by}</span>}
                  </div>
                  {r.facts.length > 0 && (
                    <div className="narrow mt-1.5 flex flex-wrap gap-1.5">
                      {r.facts.map((f) => (
                        <span key={f} className="rounded-sm border border-line-2 px-1.5 py-0.5 text-[13px] text-paper">{f}</span>
                      ))}
                    </div>
                  )}
                  <p className="mt-1.5 text-[14px] leading-snug text-soft">
                    <span className="narrow mr-1.5 font-semibold text-paper">Job here:</span>
                    {r.job}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        <footer className="flex items-center gap-2.5 border-t border-line px-6 py-3.5 text-[14.5px] font-semibold text-local">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-local" />
          Hardware: two used RTX 3090s (24 GB each). 0 cloud calls.
        </footer>
      </div>
    </div>
  );
}
