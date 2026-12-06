import type { Branch, Bundle, Category } from '../types';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function utc(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
export function addDays(iso: string, n: number): string {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekdayOf = (iso: string) => utc(iso).getUTCDay();
/** "Jun 16" */
export function fmtDate(iso: string): string {
  const d = utc(iso);
  return `${MO[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
/** "Tue Jun 16" */
export function fmtDay(iso: string): string {
  return `${WD[weekdayOf(iso)]} ${fmtDate(iso)}`;
}
export function fmtRange(a: string, b: string): string {
  return a === b ? fmtDay(a) : `${fmtDay(a)} to ${fmtDay(b)}`;
}
/** An episode is [first step, last step] of the forecast window. Step 0 is the day after the sim date. */
export function episodeDates(simDate: string, ep: [number, number]): [string, string] {
  return [addDays(simDate, 1 + ep[0]), addDays(simDate, 1 + ep[1])];
}

export const fmtMs = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
export const fmtSec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
export const gb = (mib: number) => (mib / 1024).toFixed(1);
export const num = (n: number) => n.toLocaleString('en-US');
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
export const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
export const shortName = (name: string) => name.split(' ')[0];
export const sourceLabel = (s: string) => (s === 'whiteboard_photo' ? 'whiteboard photo' : s === 'manager_note' ? 'manager note' : s.replace(/_/g, ' '));

export interface Lookup {
  branch: (id: string) => Branch | undefined;
  branchName: (id: string) => string;
  categoryLabel: (id: string | null) => string;
}
export function makeLookup(branches: Branch[], categories: Category[]): Lookup {
  const b = new Map(branches.map((x) => [x.branch_id, x]));
  const c = new Map(categories.map((x) => [x.id, x.label]));
  return {
    branch: (id) => b.get(id),
    branchName: (id) => b.get(id)?.name ?? id,
    categoryLabel: (id) => (id == null ? 'all categories' : (c.get(id) ?? id)),
  };
}

export interface Cite { key: string; label: string; branch?: string; category?: string }
/** Turns a brief citation key ("reorder.B02_TRAILHEAD.gravel_road", "alerts[0]", "steering[2]") into a readable chip.
 *  Indexed keys are resolved against the bundle the brief was written from. */
export function describeCite(key: string, branches: Branch[], categories: Category[], bundle: Bundle | undefined): Cite {
  const m = key.match(/^([a-z_]+)(?:\[(\d+)\])?((?:\.[A-Za-z0-9_]+)*)$/);
  if (!m) return { key, label: key };
  const head = m[1];
  let idx = m[2] != null ? Number(m[2]) : null;
  const rest = m[3] ? m[3].slice(1).split('.') : [];
  // "alerts.0" is the same citation as "alerts[0]"
  if (idx == null && rest.length && /^\d+$/.test(rest[0])) idx = Number(rest.shift());
  let branch = rest.find((t) => branches.some((b) => b.branch_id === t));
  let category = rest.find((t) => categories.some((c) => c.id === t));
  const extra = rest.filter((t) => t !== branch && t !== category).map((t) => t.replace(/_/g, ' ').toLowerCase());
  if (idx != null && bundle) {
    const row = (bundle as Record<string, unknown[] | undefined>)[head]?.[idx] as { branch_id?: string; category?: string; source?: string } | undefined;
    if (row) {
      branch = branch ?? row.branch_id;
      category = category ?? row.category;
      if (row.source) extra.push(row.source.replace(/_/g, ' '));
    }
  }
  const title = { reorder: 'Reorder', staffing: 'Staffing', steering: 'Steering', alerts: 'Alert', events: 'Event', anomalies: 'Anomaly', today: 'Today' }[head] ?? head;
  const parts = [idx != null ? `${title} ${idx + 1}` : rest.length === 0 && m[3] === '' ? `All ${head.replace(/_/g, ' ')}` : title];
  if (branch) parts.push(shortName(branches.find((b) => b.branch_id === branch)?.name ?? branch));
  if (category) parts.push(categories.find((c) => c.id === category)?.label ?? category);
  parts.push(...extra);
  return { key, label: parts.join(' / '), branch, category };
}
