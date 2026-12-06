// Shapes derived from the recordings in ..\fixtures\*.json and from backend/app.py + backend/orchestrator.py.

export type StageId = 'feed' | 'parse' | 'guard' | 'translate' | 'forecast' | 'brief';
export const STAGES: StageId[] = ['feed', 'parse', 'guard', 'translate', 'forecast', 'brief'];

export type FeedStatus = 'ACCEPTED' | 'EVENT_DETECTED' | 'QUARANTINED_TYPO' | 'MISSING_REPORT';
export type NumbersSource = 'pos_export' | 'message_text' | 'none';
export type NoteSource = 'manager_note' | 'whiteboard_photo';

export interface Branch {
  branch_id: string;
  name: string;
  region: string;
  mechanic_capacity: number;
  target_safety_stock: Record<string, number>;
}
export interface Category { id: string; label: string }
export interface Gpu { gpu: number; used_mib: number; total_mib: number; util_pct: number }
export interface ServiceHealth { status?: string; url?: string; model?: string; error?: string }

export interface Statement {
  sentence: string;
  type: string;
  variate: string | null;
  episodes: [number, number][];
  period_steps: number | null;
  lows: unknown[];
  value_hints: number[];
  floor: number | null;
  ceiling: number | null;
}

export interface Parsed {
  has_sales_figure: boolean;
  reported_units: Record<string, number | null> | null;
  reported_revenue_usd: number | null;
  numbers_source: string | null;
  explains_todays_numbers: string | null;
  event_detected: boolean;
  event_summary: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  expected_direction: string | null;
  affected_categories: string[] | null;
  other_notes: string | null;
}
export interface Whiteboard {
  transcription: string | null;
  constraint_detected: boolean;
  constraint_summary: string | null;
  affected_categories: string[] | null;
  expected_direction: string | null;
  duration_days: number | null;
  ends_on_weekday: string | null;
}
export interface ParseReads { reads: number; first_read_problems: string[]; used: string }

/** A branch message exactly as it arrived (the `feed` event, sent right after stage 1). */
export interface RawMessage {
  branch_id: string;
  pos: { branch_id: string; business_date: string; source: string; units: Record<string, number | null>; revenue_usd: number | null } | null;
  note: string | null;
  image: string | null;
}

export interface FeedMessage extends RawMessage {
  parsed: Parsed | null;
  whiteboard: Whiteboard | null;
  status: FeedStatus;
  numbers_source: NumbersSource;
  parse_reads: ParseReads;
}

export interface Alert {
  branch_id: string;
  kind: 'QUARANTINED_TYPO' | 'MISSING_REPORT' | string;
  detail: string;
  category?: string;
  reported_value?: number;
  same_weekday_median?: number;
  manager_said?: string;
}
export interface Anomaly {
  branch_id: string;
  category: string;
  actual: number;
  expected_p05: number;
  expected_p50: number;
  expected_p95: number;
  flag: 'OUT_OF_BAND_LOW' | 'OUT_OF_BAND_HIGH' | string;
  manager_explanation: string | null;
  /** which forecast the band came from: "numbers-only forecast" or "yesterday's steered forecast" */
  judged_against?: string;
}
/** A day the numbers-only forecast would have flagged, but that the steered forecast expected. */
export interface PlayedOut {
  branch_id: string;
  category: string;
  actual: number;
  steered_forecast_p50: number;
  numbers_only_p05: number;
  numbers_only_p50: number;
  numbers_only_p95: number;
  direction: string;
}

/** `false_alarms_prevented` on the current backend: the same days as PlayedOut, with yesterday's full steered band. */
export interface FalseAlarmRaw {
  branch_id: string;
  category: string;
  date?: string;
  actual: number;
  steered_p05?: number | null;
  steered_p50: number;
  steered_p95?: number | null;
  numbers_only_p05: number;
  numbers_only_p50: number;
  numbers_only_p95: number;
  direction: string;
  rule?: string;
}
/** What the screen uses: either list, normalised (lib/falseAlarms.ts). */
export interface FalseAlarm {
  branch_id: string;
  category: string;
  date: string;
  actual: number;
  steered_p05: number | null;
  steered_p50: number;
  steered_p95: number | null;
  numbers_only_p05: number;
  numbers_only_p50: number;
  numbers_only_p95: number;
  direction: 'below' | 'above';
}

/** Set when an unchanged note was carried to the next day by arithmetic instead of a new LLM call. */
export interface CarriedForward { shift_days: number; statements_past_and_dropped: number; translated_on: string }

export interface NoteReport {
  note_id: number;
  branch_id: string;
  source: NoteSource;
  note: string;
  attempts: number;
  retries: number;
  kept_statements: number;
  dropped_statements: number | null;
  reasoning_tokens: number | null;
  errors: string[];
  cached: boolean;
  ms: number;
  fell_back_to_unsteered: boolean;
  carried_forward?: CarriedForward | null;
}
export interface TranslationNote extends NoteReport { statements: Statement[] }

export interface SteeringRow {
  branch_id: string;
  category: string;
  baseline_p50_sum_14d: number;
  steered_p50_sum_14d: number;
  delta_pct: number | null;
  days_changed: { date: string; baseline_p50: number; steered_p50: number }[];
}
export interface Reorder { demand_14d_p50: number; demand_14d_p90: number; stock_on_hand: number | null; decision: string }
export interface Staffing { peak_day_work_orders_p50: number; peak_day_work_orders_p90: number; mechanic_capacity: number; over_capacity: boolean }

export interface StageInfo {
  ms: number;
  messages?: number;
  calls?: number;
  per_call_ms?: number[];
  output_tokens?: number | null;
  second_reads?: ({ branch_id: string } & ParseReads)[];
  alerts?: number;
  notes?: number;
  branches?: number;
  llm_calls?: number;
  cached?: number;
  effort?: string;
  thinking_budget_tokens?: number;
  statements?: number;
  failures?: Record<string, unknown>;
  llm_ms?: number[] | number;
  chronos_ms?: Record<string, number>;
  anomalies?: number;
  steered?: boolean;
  unverified_numbers?: number[];
  count_problems?: string[];
  attempts?: number;
}

export interface Brief {
  /** headline_facts + " " + commentary on the current backend; older runs have only this */
  headline: string;
  /** the counts line, written by Python from the data */
  headline_facts?: string;
  /** one sentence written by Qwen4 */
  commentary?: string;
  alerts_written_by?: string;
  alerts_removed_by_python?: unknown[];
  alerts: { branch_id: string; kind: string; text: string }[];
  actions: { text: string; branch_id: string; cites: string[] }[];
}

/** The structured bundle the brief was written from. Only the parts the UI resolves citations against are typed. */
export interface Bundle {
  alerts?: { branch_id: string; category?: string }[];
  anomalies?: { branch_id: string; category: string }[];
  steering?: { branch_id: string; category: string }[];
  events?: { branch_id: string; source: string }[];
}

export interface RunResult {
  run_id: string;
  sim_date: string;
  day_number: number;
  preset: string;
  total_ms: number;
  stages: Record<StageId, StageInfo>;
  feed: FeedMessage[];
  alerts: Alert[];
  anomalies: Anomaly[];
  announced_events_played_out?: PlayedOut[];
  /** newer runs; older recordings only have announced_events_played_out */
  false_alarms_prevented?: FalseAlarmRaw[];
  /** set on a "custom" run: the note the presenter typed, and the shop it was typed for */
  custom_note?: { branch_id: string; text: string };
  notes: Record<string, string>;
  statements: Record<string, Statement[]>;
  steering: SteeringRow[];
  reorder: Record<string, Record<string, Reorder>>;
  staffing: Record<string, Staffing>;
  translation_notes: TranslationNote[];
  aggregates_use_text: boolean;
  aggregates_note: string;
  brief: Brief | null;
  unverified_numbers: number[];
  /** plain-English mismatches between counts the brief states and the counts Python computed (empty = clean) */
  count_problems?: string[];
  qwen_used?: boolean;
  local_calls?: { qwen4: number; chronos3: number };
  bundle?: Bundle;
}

export interface AppState {
  sim_date: string;
  weekday: string;
  day_number: number;
  label: string;
  branches: Branch[];
  categories: Category[];
  presets: string[];
  running: boolean;
  services?: { qwen4: ServiceHealth; chronos3: ServiceHealth };
  gpus: Gpu[];
  last_run: RunResult | null;
  calls: { cloud: number; local: number };
}

/** GET /api/ledger (and `ledger` in a recording). Any field can be missing or null: the popover then says "n/a". */
export interface Ledger {
  days_run?: number | null;
  cloud_calls?: number | null;
  endpoints?: { qwen4?: string | null; chronos3?: string | null } | null;
  all_endpoints_loopback?: boolean | null;
  hf_hub_offline?: boolean | null;
  aws_credentials_in_env?: boolean | null;
  non_local_connections?: { checked?: boolean | null; count?: number | null; processes?: number | null; error?: string } | null;
  processed_locally?: { pos_exports?: number | null; pos_rows?: number | null; typed_emails?: number | null; manager_notes?: number | null; whiteboard_photos?: number | null } | null;
  local_calls?: { qwen4?: number | null; chronos3?: number | null } | null;
  translations?: { by_qwen4?: number | null; step_shifted_from_cache?: number | null; prompt_chars_each?: number | null; metered_api_cost_usd?: number | null } | null;
  gpu_memory?: { gpu: number; role?: string | null; used_mib?: number | null; total_mib?: number | null }[] | null;
}

export interface QuantileRow { date: string; p05: number; p10: number; p50: number; p90: number; p95: number }
export interface Series {
  branch: string;
  category: string;
  sim_date: string;
  /** units === null is a quarantined or missing day: a gap, never a zero */
  history: { date: string; units: number | null; status: string }[];
  baseline: QuantileRow[];
  steered: QuantileRow[] | null;
  anomaly: { branch_id: string; category: string; actual: number; p05: number; p50: number; p95: number; flag: string } | null;
  sum14: { p10: number; p50: number; p90: number; mode: string; stock_on_hand: number | null; decision: string | null } | null;
  max7: { p10: number; p50: number; p90: number; mode: string; mechanic_capacity: number } | null;
  statements: Statement[];
  note: string | null;
  steering?: { delta_pct: number | null; baseline_p50_sum: number; steered_p50_sum: number };
}

// ---- Server-Sent Events (GET /api/stream). Recordings add dt_ms = ms since the run started.
interface Ev { run_id?: string; t?: number; dt_ms?: number; gpus?: Gpu[] }
export type PipelineEvent =
  | (Ev & { type: 'hello'; running: boolean })
  | (Ev & { type: 'telemetry'; gpus: Gpu[]; running: boolean })
  | (Ev & { type: 'run_start'; sim_date: string; day_number: number; preset: string; custom_note?: { branch_id: string; text: string } })
  | (Ev & { type: 'feed'; sim_date: string; messages: RawMessage[] })
  | (Ev & { type: 'stage_start'; stage: StageId })
  | (Ev & { type: 'stage_done'; stage: StageId } & StageInfo)
  | (Ev & { type: 'parsed'; branch_id: string; parsed: Parsed | null; whiteboard: Whiteboard | null; ms: number } & ParseReads)
  | (Ev & { type: 'validated'; branch_id: string; status: FeedStatus; detail: string[]; numbers_source: NumbersSource; units: Record<string, number | null> })
  | (Ev & { type: 'translate_item_start'; branch_id: string; note_id: number; source: NoteSource; note: string; cached: boolean; carried_forward?: CarriedForward | null })
  | (Ev & { type: 'translate_item_done'; branch_id: string; note_id: number; statements: Statement[]; report: NoteReport; ms: number; cached: boolean; carried_forward?: CarriedForward | null })
  | (Ev & { type: 'translated'; notes: Record<string, string>; statements: Record<string, Statement[]> })
  | (Ev & { type: 'run_done'; total_ms: number; stages: Record<StageId, StageInfo> })
  | (Ev & { type: 'run_error'; error: string })
  | (Ev & { type: 'reset' });

export interface Recording {
  preset?: string;
  state: AppState;
  events?: PipelineEvent[];
  series: Record<string, Series>;
  /** the /api/ledger answer at the end of this run, if it was recorded */
  ledger?: Ledger;
}
