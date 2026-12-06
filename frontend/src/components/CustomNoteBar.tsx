import { useEffect, useRef } from 'react';
import type { Source } from '../data/source';
import { shortName } from '../lib/format';
import type { Branch } from '../types';

export const NOTE_MAX = 600;

/** One-click example notes. They only fill the text box: they do not start a run and do not change the shop.
 *  The texts are fixed on purpose (they are the two notes tested live against Qwen4): do not reword them. */
export const NOTE_FILLS: { id: string; label: string; text: string }[] = [
  { id: 'routine', label: 'Routine note (should ignore)', text: 'Quiet close today. Swept the workshop, tidied the helmet wall and watered the plants. Nothing to report.' },
  { id: 'disruption', label: 'New disruption', text: 'Heads up: the city is closing the street outside our shop for resurfacing next Monday and Tuesday. Expect far fewer walk-ins both days.' },
];

/** A note in the presenter's own words for one shop, run as the next day (POST /api/custom-note).
 *  It lies over the pipeline ribbon while it is open. The text and any error live in the top bar, so the bar can
 *  close the moment "Run Day with Note" is clicked and come back, text intact, if the API refuses the note. */
export default function CustomNoteBar({ source, branches, branch, setBranch, text, setText, error, onRun, onClose }: { source: Source; branches: Branch[]; branch: string; setBranch: (id: string) => void; text: string; setText: (t: string) => void; error: string | null; onRun: () => void; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const replay = source.mode === 'replay';
  const empty = text.trim().length === 0;
  const blocked = replay || !source.canAct;
  const why = replay ? 'Live mode only' : !source.canAct ? 'A run is in progress' : undefined;

  useEffect(() => { input.current?.focus(); }, []);

  return (
    <div
      role="group"
      aria-label="Custom note"
      data-testid="custom-note-bar"
      data-overlay="custom-note"
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
      className="pop-in absolute inset-x-4 top-full z-20 mt-1 flex h-[80px] flex-col justify-center gap-1 rounded-lg border border-steer/60 bg-raise px-3.5 shadow-2xl shadow-black/60"
    >
      <div className="flex h-8 items-center gap-3">
        <span className="narrow shrink-0 text-[14px] font-semibold whitespace-nowrap text-paper">Custom note for</span>

        <div className="flex shrink-0 items-center gap-1" role="radiogroup" aria-label="Branch">
          {branches.map((b) => {
            const on = b.branch_id === branch;
            return (
              <button
                key={b.branch_id}
                role="radio"
                aria-checked={on}
                data-testid={`note-branch-${b.branch_id}`}
                onClick={() => setBranch(b.branch_id)}
                title={b.name}
                className={`h-7 rounded-full border px-3 text-[13.5px] font-semibold whitespace-nowrap transition-colors ${on ? 'border-paper bg-paper text-ink' : 'border-line-2 text-soft hover:border-mute hover:text-paper'}`}
              >
                {shortName(b.name)}
              </button>
            );
          })}
        </div>

        <span className="ml-3 h-6 w-px shrink-0 bg-line-2" aria-hidden="true" />
        <span className="narrow shrink-0 text-[13px] whitespace-nowrap text-soft">Fill the box with</span>
        <div className="flex shrink-0 items-center gap-1.5">
          {NOTE_FILLS.map((f) => (
            <button
              key={f.id}
              data-testid={`note-fill-${f.id}`}
              onClick={() => { setText(f.text); input.current?.focus(); }}
              title={f.text}
              className="narrow h-[26px] rounded-full border border-dashed border-steer/60 px-2.5 text-[13px] font-semibold whitespace-nowrap text-steer hover:border-solid hover:bg-steer/10"
            >
              {f.label}
            </button>
          ))}
        </div>

        <span className="min-w-0 flex-1" />

        {error ? (
          <span role="alert" className="narrow max-w-[440px] min-w-0 shrink truncate text-[13.5px] font-semibold text-coral" title={error} data-testid="note-error">{error}</span>
        ) : why ? (
          <span className="narrow shrink-0 rounded-sm border border-amber/60 px-1.5 py-0.5 text-[12.5px] font-semibold whitespace-nowrap text-amber" data-testid="note-hint">{why.toLowerCase()}</span>
        ) : null}

        <button
          onClick={onRun}
          disabled={blocked || empty}
          title={why ?? (empty ? 'Type a note first' : 'Runs the next day with this note typed in for that shop')}
          data-testid="note-run"
          className="h-[30px] shrink-0 rounded-md bg-steer px-3.5 text-[14px] font-bold whitespace-nowrap text-ink hover:brightness-110 disabled:opacity-55"
        >
          Run Day with Note
        </button>
        <button onClick={onClose} aria-label="Close the custom note bar" className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-soft hover:bg-panel hover:text-paper">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M3 3 L11 11 M11 3 L3 11" />
          </svg>
        </button>
      </div>

      <div className="relative">
        <input
          ref={input}
          value={text}
          maxLength={NOTE_MAX}
          onChange={(e) => setText(e.target.value.slice(0, NOTE_MAX))}
          onKeyDown={(e) => { if (e.key === 'Enter' && !blocked && !empty) onRun(); }}
          placeholder="Write it the way a shop manager would. Routine notes are fine: no event means no steering."
          aria-label="Note text"
          data-testid="note-text"
          className="h-9 w-full rounded-md border border-line-2 bg-ink pr-[76px] pl-3 text-[14.5px] text-paper placeholder:text-mute focus:border-steer focus:outline-none"
        />
        <span className={`pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-[12px] ${text.length >= NOTE_MAX ? 'text-amber' : 'text-mute'}`} data-testid="note-count">
          {text.length}/{NOTE_MAX}
        </span>
      </div>
    </div>
  );
}
