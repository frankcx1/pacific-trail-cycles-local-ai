import type { FalseAlarm, RunResult } from '../types';

/** The alert rule, for tooltips: the same rule put every item on the list. */
export const ALERT_RULE = 'An alert fires when the actual is at least 2 units outside the 5-95% band.';

/** `false_alarms_prevented` on the current backend, `announced_events_played_out` in older recordings.
 *  Both list days the numbers-only forecast would have flagged and the steered forecast expected; nothing else is shown. */
export function falseAlarms(run: RunResult | null | undefined): FalseAlarm[] {
  if (!run) return [];
  if (run.false_alarms_prevented) {
    return run.false_alarms_prevented.map((f) => ({
      branch_id: f.branch_id,
      category: f.category,
      date: f.date ?? run.sim_date,
      actual: f.actual,
      steered_p05: f.steered_p05 ?? null,
      steered_p50: f.steered_p50,
      steered_p95: f.steered_p95 ?? null,
      numbers_only_p05: f.numbers_only_p05,
      numbers_only_p50: f.numbers_only_p50,
      numbers_only_p95: f.numbers_only_p95,
      direction: f.direction === 'above' ? 'above' : 'below',
    }));
  }
  return (run.announced_events_played_out ?? []).map((p) => ({
    branch_id: p.branch_id,
    category: p.category,
    date: run.sim_date,
    actual: p.actual,
    steered_p05: null,
    steered_p50: p.steered_forecast_p50,
    steered_p95: null,
    numbers_only_p05: p.numbers_only_p05,
    numbers_only_p50: p.numbers_only_p50,
    numbers_only_p95: p.numbers_only_p95,
    direction: p.direction === 'above' ? 'above' : 'below',
  }));
}

/** The numbers-only band edge the actual fell outside of: the 5% floor or the 95% ceiling. */
export function brokenEdge(f: FalseAlarm): { word: 'floor' | 'ceiling'; value: number } {
  return f.direction === 'above' ? { word: 'ceiling', value: f.numbers_only_p95 } : { word: 'floor', value: f.numbers_only_p05 };
}
