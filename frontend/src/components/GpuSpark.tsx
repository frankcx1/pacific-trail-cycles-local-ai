import type { Clock } from '../data/source';
import { useNow } from '../data/source';
import type { GpuSample } from '../run/reducer';

const W = 48;
const H = 16;
export const SPARK_SPAN_MS = 30_000;

/** The last 30 seconds of one card's utilisation on a fixed 0-100% scale, so the two cards can be compared at a glance:
 *  Qwen4's card works, goes quiet, and Chronos-3's card takes over. Readings are held until the next one arrives
 *  (one a second live; in an older recording only the stage boundaries carry a reading).
 *  `hold` is the latest reading from /api/state, used until the first reading on the stream. */
export default function GpuSpark({ trail, gpu, clock, hold, tone }: { trail: GpuSample[]; gpu: number; clock: Clock; hold: number | null; tone: 'steer' | 'paper' }) {
  const now = useNow(clock, true, 250);
  const t0 = now - SPARK_SPAN_MS;
  const x = (t: number) => +(Math.max(0, Math.min(1, (t - t0) / SPARK_SPAN_MS)) * W).toFixed(2);
  const y = (v: number) => +(H - 1.5 - (Math.max(0, Math.min(100, v)) / 100) * (H - 3)).toFixed(2);

  let d = '';
  let entering: number | null = hold;
  for (const s of trail) {
    if (s.at > now) break;
    const v = s.gpus.find((g) => g.gpu === gpu)?.util_pct;
    if (v == null) continue;
    if (s.at <= t0) { entering = v; continue; }
    if (d === '') d = entering != null ? `M0 ${y(entering)}H${x(s.at)}V${y(v)}` : `M${x(s.at)} ${y(v)}`;
    else d += `H${x(s.at)}V${y(v)}`;
  }
  if (d === '' && entering != null) d = `M0 ${y(entering)}`;
  if (d !== '') d += `H${W}`;
  const startX = d.startsWith('M0 ') ? 0 : Number(d.slice(1).split(' ')[0]);
  const color = tone === 'steer' ? '#22D3EE' : '#F8FAFC';

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="shrink-0" role="img" aria-label={`GPU ${gpu} utilisation, last 30 seconds`} data-testid="gpu-spark" data-gpu={gpu}>
      <title>{`GPU ${gpu} utilisation over the last 30 seconds, 0 to 100%`}</title>
      {/* 0% and 100% rails: an idle card is a flat line on the lower one, never an empty box */}
      <path d={`M0 ${H - 0.5}H${W}`} stroke="#334155" strokeWidth="1" />
      <path d={`M0 0.5H${W}`} stroke="#1F2937" strokeWidth="1" />
      {d !== '' && (
        <>
          <path d={`${d}V${H - 1}H${startX}Z`} fill={color} opacity="0.2" />
          <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
