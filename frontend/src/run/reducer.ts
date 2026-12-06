// One reducer for a run in flight. The live SSE stream and replay mode both feed it the same events;
// `at` is the time on the caller's clock (real ms for live, recorded ms for replay) so timers can tick.
import { STAGES } from '../types';
import type { CarriedForward, FeedStatus, Gpu, NoteReport, NoteSource, NumbersSource, Parsed, ParseReads, PipelineEvent, RawMessage, StageId, StageInfo, Statement, Whiteboard } from '../types';

export interface StageLive { status: 'idle' | 'running' | 'done'; startedAt?: number; info?: StageInfo }
export interface ParsedLive extends ParseReads { parsed: Parsed | null; whiteboard: Whiteboard | null; ms: number }
export interface ValidatedLive { status: FeedStatus; detail: string[]; numbers_source: NumbersSource; units: Record<string, number | null> }
export interface NoteLive {
  note_id: number;
  branch_id: string;
  source: NoteSource;
  note: string;
  cached: boolean;
  /** step-shifted from an earlier day's translation: no LLM call, so no timer */
  carried_forward: CarriedForward | null;
  startedAt: number;
  done: boolean;
  ms?: number;
  statements?: Statement[];
  report?: NoteReport;
}

export interface RunLive {
  phase: 'idle' | 'running' | 'done' | 'error';
  run_id?: string;
  sim_date?: string;
  day_number?: number;
  preset?: string;
  startedAt?: number;
  total_ms?: number;
  error?: string;
  stages: Record<StageId, StageLive>;
  /** the raw messages by branch, once the `feed` event has arrived */
  feed: Record<string, RawMessage>;
  parsed: Record<string, ParsedLive>;
  validated: Record<string, ValidatedLive>;
  notes: NoteLive[];
  /** latest GPU reading carried by any event (telemetry every second, plus each stage boundary) */
  gpus: Gpu[] | null;
  /** the recent GPU readings with the time each arrived, oldest first: what the header sparklines draw */
  gpuTrail: GpuSample[];
  /** set on a "custom" run: the note the presenter typed */
  custom_note?: { branch_id: string; text: string };
}

export interface GpuSample { at: number; gpus: Gpu[] }
/** The sparklines show 30 s; a little more is kept so the line can enter the window from its left edge. */
export const TRAIL_KEEP_MS = 45_000;

const idleStages = () => Object.fromEntries(STAGES.map((s) => [s, { status: 'idle' }])) as Record<StageId, StageLive>;
export const initialRun: RunLive = { phase: 'idle', stages: idleStages(), feed: {}, parsed: {}, validated: {}, notes: [], gpus: null, gpuTrail: [] };

export interface RunAction { ev: PipelineEvent; at: number }

export function runReducer(prev: RunLive, { ev, at }: RunAction): RunLive {
  // a clock that went backwards (a replay started again) makes the old readings meaningless
  const last = prev.gpuTrail[prev.gpuTrail.length - 1];
  const kept = last && at < last.at ? [] : prev.gpuTrail;
  const s: RunLive = ev.gpus && ev.gpus.length
    ? { ...prev, gpus: ev.gpus, gpuTrail: [...kept.filter((x, i) => x.at >= at - TRAIL_KEEP_MS || i === kept.length - 1), { at, gpus: ev.gpus }] }
    : kept === prev.gpuTrail ? prev : { ...prev, gpuTrail: kept };
  switch (ev.type) {
    case 'hello':
      // joined while a run was already going: its earlier events are gone, later ones will still land
      return ev.running && s.phase !== 'running' ? { ...initialRun, gpus: s.gpus, gpuTrail: s.gpuTrail, phase: 'running' } : s;
    case 'telemetry':
      return s;
    case 'reset':
      return { ...initialRun, gpus: s.gpus, gpuTrail: s.gpuTrail };
    case 'run_start':
      return { ...initialRun, gpus: s.gpus, gpuTrail: s.gpuTrail, phase: 'running', run_id: ev.run_id, sim_date: ev.sim_date, day_number: ev.day_number, preset: ev.preset, custom_note: ev.custom_note, startedAt: at };
    case 'stage_start':
      return { ...s, phase: 'running', stages: { ...s.stages, [ev.stage]: { status: 'running', startedAt: at } } };
    case 'stage_done': {
      const { type: _t, stage, run_id: _r, gpus: _g, t: _tt, dt_ms: _d, ...info } = ev;
      return { ...s, stages: { ...s.stages, [stage]: { ...s.stages[stage], status: 'done', info } } };
    }
    case 'feed':
      return { ...s, feed: Object.fromEntries(ev.messages.map((m) => [m.branch_id, m])) };
    case 'parsed':
      return { ...s, parsed: { ...s.parsed, [ev.branch_id]: { parsed: ev.parsed, whiteboard: ev.whiteboard, ms: ev.ms, reads: ev.reads, first_read_problems: ev.first_read_problems, used: ev.used } } };
    case 'validated':
      return { ...s, validated: { ...s.validated, [ev.branch_id]: { status: ev.status, detail: ev.detail, numbers_source: ev.numbers_source, units: ev.units } } };
    case 'translate_item_start':
      return { ...s, notes: [...s.notes.filter((n) => n.note_id !== ev.note_id), { note_id: ev.note_id, branch_id: ev.branch_id, source: ev.source, note: ev.note, cached: ev.cached, carried_forward: ev.carried_forward ?? null, startedAt: at, done: false }] };
    case 'translate_item_done':
      return { ...s, notes: s.notes.map((n) => (n.note_id === ev.note_id ? { ...n, done: true, ms: ev.ms, cached: ev.cached, carried_forward: ev.carried_forward ?? ev.report?.carried_forward ?? n.carried_forward, statements: ev.statements, report: ev.report } : n)) };
    case 'translated':
      return s;
    case 'run_done': {
      const stages = { ...s.stages };
      for (const id of STAGES) if (ev.stages[id]) stages[id] = { ...stages[id], status: 'done', info: ev.stages[id] };
      return { ...s, phase: 'done', total_ms: ev.total_ms, stages };
    }
    case 'run_error':
      return { ...s, phase: 'error', error: ev.error };
    default:
      return s;
  }
}
