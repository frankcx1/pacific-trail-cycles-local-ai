import { useEffect, useRef, useState } from 'react';
import type { LedgerView, Source } from '../data/source';
import { gb, num } from '../lib/format';

const NA = 'n/a';
const n = (v: number | null | undefined) => (v == null ? NA : num(v));
const things = (v: number | null | undefined, one: string, many = `${one}s`) => `${n(v)} ${v === 1 ? one : many}`;

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[112px_1fr] gap-x-3 border-t border-line py-2 first:border-t-0">
      <dt className="narrow pt-px text-[12.5px] font-semibold tracking-[0.02em] text-mute uppercase">{k}</dt>
      <dd className="min-w-0 text-[13.5px] leading-snug text-paper">{children}</dd>
    </div>
  );
}

/** The "Sovereign Ledger": what stayed on this machine, read from /api/ledger (or, in replay, from the recording).
 *  Every line is a count or a check the backend made. A missing field reads "n/a"; nothing is filled in.
 *  Bytes are not metered anywhere, so nothing here speaks of bytes. */
export default function LedgerPopover({ source, refreshKey, anchor, onClose }: { source: Source; refreshKey: string; anchor: React.RefObject<HTMLElement | null>; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<LedgerView | null>(null);

  useEffect(() => {
    let dead = false;
    void source.loadLedger().then((v) => { if (!dead) setView(v); });
    return () => { dead = true; };
    // loadLedger is rebuilt on every render in replay; refreshKey says when its answer can have changed
  }, [refreshKey, source.mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [onClose, anchor]);

  const L = view?.ledger ?? null;
  const derived = view?.scope === 'derived';
  const ep = L?.endpoints;
  const bothLiteral = !!ep?.qwen4?.includes('127.0.0.1') && !!ep?.chronos3?.includes('127.0.0.1');
  const nl = L?.non_local_connections;
  const p = L?.processed_locally;
  const t = L?.translations;
  const cloud = L?.cloud_calls;
  // a recording made before the ledger existed has none of the network checks: leave them out rather than list "n/a" four times
  const show = (present: boolean) => present || !derived;

  return (
    <div ref={box} role="dialog" aria-label="Sovereign Ledger" data-testid="ledger-popover" data-overlay="ledger" className="pop-in absolute top-full right-0 z-50 mt-2.5 w-[520px] rounded-lg border border-local/60 bg-ink text-left shadow-2xl shadow-black/60">
      <header className="flex items-baseline justify-between gap-4 border-b border-line px-4 py-2.5">
        <h2 className="wide text-[15.5px] font-bold tracking-[-0.005em] text-local">Sovereign Ledger</h2>
        <span className="narrow text-[13px] text-soft" data-testid="ledger-scope">
          {!view ? 'reading' : view.problem ? '' : derived ? "this recording's last run only" : L?.days_run != null ? `${things(L.days_run, 'day')} run since the last reset` : `days run: ${NA}`}
        </span>
      </header>

      {!view ? (
        <p className="px-4 py-5 text-[13.5px] text-soft">Reading the ledger.</p>
      ) : view.problem || !L ? (
        <p className="px-4 py-5 text-[13.5px] text-amber">{view.problem ?? 'No ledger to show yet.'}</p>
      ) : (
        <>
          <div className="border-b border-line bg-local/[0.07] px-4 py-3">
            <p className="text-[16px] leading-snug font-semibold text-paper" data-testid="ledger-headline">
              {cloud === 0 ? (
                <><span className="text-local">0 model calls</span> left this machine.</>
              ) : cloud == null ? (
                <>Model calls that left this machine: {NA}.</>
              ) : (
                <span className="text-coral">{things(cloud, 'model call')} left this machine.</span>
              )}
              {L.all_endpoints_loopback === true && <span className="block">{bothLiteral ? 'Both model endpoints are 127.0.0.1.' : 'Both model endpoints are loopback addresses on this machine.'}</span>}
              {L.all_endpoints_loopback === false && <span className="block text-amber">A model endpoint is not a loopback address.</span>}
              {L.all_endpoints_loopback == null && !derived && <span className="block">Model endpoints: {NA}.</span>}
            </p>
            {ep && (ep.qwen4 || ep.chronos3) && (
              <p className="mt-1 flex flex-wrap gap-x-4 font-mono text-[12px] text-soft">
                <span className="whitespace-nowrap">Qwen4 {ep.qwen4 ?? NA}</span>
                <span className="whitespace-nowrap">Chronos-3 {ep.chronos3 ?? NA}</span>
              </p>
            )}
            {show(!!nl) && (
              <p className="mt-1.5 text-[13.5px] leading-snug text-paper">
                {nl?.checked ? `${things(nl.count, 'open connection')} to non-local hosts across the ${n(nl.processes)} showcase ${nl.processes === 1 ? 'process' : 'processes'}.` : `Open connections to non-local hosts: ${NA} (not checked).`}
              </p>
            )}
            {show(L.hf_hub_offline != null || L.aws_credentials_in_env != null) && (
              <p className="mt-1 text-[13.5px] leading-snug text-paper">
                {L.hf_hub_offline == null ? `Hugging Face offline mode: ${NA}` : L.hf_hub_offline ? 'Hugging Face offline mode on' : <span className="text-amber">Hugging Face offline mode off</span>}
                <span className="text-mute"> · </span>
                {L.aws_credentials_in_env == null ? `AWS credentials: ${NA}` : L.aws_credentials_in_env ? <span className="text-amber">AWS credentials present in the environment</span> : 'no AWS credentials in the environment'}
              </p>
            )}
          </div>

          <dl className="px-4 py-1">
            <Row k="Processed locally">
              {p ? (
                <>
                  <span className="whitespace-nowrap">{things(p.pos_exports, 'POS export')} ({things(p.pos_rows, 'row')})</span> <span className="text-mute">·</span> <span className="whitespace-nowrap">{things(p.typed_emails, 'typed email')}</span> <span className="text-mute">·</span> <span className="whitespace-nowrap">{things(p.manager_notes, 'manager note')}</span> <span className="text-mute">·</span> <span className="whitespace-nowrap">{things(p.whiteboard_photos, 'whiteboard photo')}</span>
                </>
              ) : NA}
            </Row>
            <Row k="Local model calls">
              {L.local_calls ? (
                <span className="font-mono text-[13px]">
                  <span className="text-steer">Qwen4 {n(L.local_calls.qwen4)}</span> <span className="text-mute">·</span> Chronos-3 {n(L.local_calls.chronos3)}
                </span>
              ) : NA}
            </Row>
            <Row k="Translator">
              {t ? (
                <>
                  <span className="font-semibold">{things(t.by_qwen4, 'note translation')} by local Qwen4</span> in place of Amazon's Bedrock translator (which Amazon evaluated with Claude). About {n(t.prompt_chars_each)} characters of prompt each <span className="text-mute">·</span> {t.metered_api_cost_usd == null ? NA : `$${t.metered_api_cost_usd.toFixed(2)}`} metered API cost.
                  <span className="mt-1 block text-soft">{n(t.step_shifted_from_cache)} more carried forward by Python step-shifting <span className="text-mute">·</span> 0 ms</span>
                </>
              ) : NA}
            </Row>
            <Row k="GPU memory in use">
              {L.gpu_memory && L.gpu_memory.length > 0 ? (
                <span className="flex flex-wrap gap-x-5 gap-y-0.5 font-mono text-[13px]">
                  {L.gpu_memory.map((g) => (
                    <span key={g.gpu} className="whitespace-nowrap">
                      <span className={g.gpu === 1 ? 'text-steer' : 'text-paper'}>GPU {g.gpu} · {g.role ?? NA}</span> {g.used_mib == null ? NA : gb(g.used_mib)} / {g.total_mib == null ? NA : gb(g.total_mib)} GB
                    </span>
                  ))}
                </span>
              ) : NA}
            </Row>
          </dl>

          <footer className="narrow border-t border-line px-4 py-2 text-[12.5px] leading-snug text-mute" data-testid="ledger-foot">
            {view.scope === 'live' && 'Read just now from /api/ledger: counts from the database, endpoints from configuration, connections from a live socket check.'}
            {view.scope === 'recording' && 'Recorded with this run: counts from the database, endpoints from configuration, connections from a socket check at that moment.'}
            {derived && 'This recording was made before the ledger existed, so the counts cover its last run only and the network checks are not shown.'}
          </footer>
        </>
      )}
    </div>
  );
}
