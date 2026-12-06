import ReactECharts from 'echarts-for-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { brokenEdge } from '../lib/falseAlarms';
import { addDays, episodeDates, fmtDate, fmtDay, weekdayOf } from '../lib/format';
import { useSettled, useStageScale } from '../lib/stage';
import type { FalseAlarm, Series } from '../types';

const C = { paper: '#F8FAFC', soft: '#CBD5E1', label: '#B6C2D2', mute: '#94A3B8', line: '#1F2937', panel: '#111827', steer: '#22D3EE', coral: '#F43F5E', amber: '#F59E0B', local: '#10B981' };
const HORIZON = 14;
/** Fill opacity of the p10-p90 ribbons. Raised a little (from 0.07 / 0.17) so the bands survive 1080p video compression;
 *  the steered ribbon stays clearly stronger than the numbers-only one. */
const BAND = { baseline: 0.13, steered: 0.25 };
const FONT = '"Archivo Variable", "Segoe UI", sans-serif';
/** How long the "Text Steering" switch takes to fade the steered curve and the event window in or out. */
export const STEER_FADE_MS = 380;

/** How visible the steered layers are right now: 1 = on, 0 = off, in between while the switch is fading. */
interface Fade { k: number; raf: number }

/** Last 30 days of actuals (white, gaps left open), Chronos-3's numbers-only baseline (dotted slate) and,
 *  when a note steers this series, the steered forecast (cyan) with its p10-p90 ribbon.
 *  `steerOn` only fades the cyan layers: both forecasts stay in the chart, so the y axis is the same either way. */
export default function ForecastChart({ series, unit, steerOn = true, falseAlarm = null }: { series: Series; unit: string; steerOn?: boolean; falseAlarm?: FalseAlarm | null }) {
  const chart = useRef<ReactECharts>(null);
  const fade = useRef<Fade>({ k: steerOn ? 1 : 0, raf: 0 });
  const wanted = useRef(steerOn);
  wanted.current = steerOn;

  // a new series is drawn straight at the switch's current position; only a flip of the switch fades
  const built = useMemo(() => {
    cancelAnimationFrame(fade.current.raf);
    fade.current.k = wanted.current ? 1 : 0;
    return build(series, unit, falseAlarm, fade.current);
  }, [series, unit, falseAlarm]);

  useEffect(() => {
    const f = fade.current;
    const to = steerOn ? 1 : 0;
    if (f.k === to) return;
    const inst = chart.current?.getEchartsInstance();
    if (!inst) { f.k = to; return; }
    const from = f.k;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let t0: number | null = null;
    const frame = (t: number) => {
      t0 ??= t;
      const p = still ? 1 : Math.min(1, (t - t0) / STEER_FADE_MS);
      const eased = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      f.k = p >= 1 ? to : from + (to - from) * eased;
      // a merge that touches only the cyan layers' opacity: no re-mount, no data change, so nothing else moves
      inst.setOption({ series: built.steerLayers(f.k) }, { lazyUpdate: false });
      if (p < 1) f.raf = requestAnimationFrame(frame);
    };
    f.raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(f.raf);
  }, [steerOn, built]);

  // The stage is shrunk with CSS zoom when the window is smaller than 1920x1080. A canvas under a zoomed ancestor gets
  // its pointer coordinates in the wrong scale (the tooltip lands on the wrong day), so the chart undoes the zoom for
  // itself and is shrunk by a transform instead, which the pointer maths handles. Its canvas is drawn at
  // devicePixelRatio x scale, so one canvas pixel is still one screen pixel.
  const scale = useStageScale();
  const drawScale = useSettled(scale);
  const slot = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = slot.current;
    if (!el) return;
    const read = () => setBox((prev) => (prev && prev.w === el.clientWidth && prev.h === el.clientHeight ? prev : { w: el.clientWidth, h: el.clientHeight }));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const opts = useMemo(() => ({ renderer: 'canvas' as const, devicePixelRatio: Math.round((window.devicePixelRatio || 1) * drawScale * 1000) / 1000 }), [drawScale]);

  return (
    <div ref={slot} className="absolute inset-0 overflow-hidden" data-chart-scale={scale}>
      {box && box.w > 0 && box.h > 0 && (
        <div style={scale === 1 ? { width: box.w, height: box.h } : { width: box.w, height: box.h, zoom: 1 / scale, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
          <ReactECharts ref={chart} option={built.option} notMerge style={{ height: '100%', width: '100%' }} opts={opts} />
        </div>
      )}
    </div>
  );
}

let measurer: CanvasRenderingContext2D | null = null;
function textWidth(text: string, font: string): number {
  measurer ??= document.createElement('canvas').getContext('2d');
  if (!measurer) return text.length * 7;
  measurer.font = font;
  return measurer.measureText(text).width;
}

interface Box { x: number; y: number; w: number; h: number }
interface Plot { x: number; y: number; width: number; height: number }

/** Where the "false alarm prevented" badge goes: beside today's point, at the height where it covers the least of
 *  the lines and ribbons (both forecasts count, shown or not, so the badge stays put when the switch is flipped). */
function placeBadge(px: number, py: number, w: number, h: number, plot: Plot, busy: [number, number][]): Box {
  const GAP = 20;
  let best: Box | null = null;
  let bestScore = Infinity;
  for (const side of [-1, 1]) {
    const x = side < 0 ? px - GAP - w : px + GAP;
    if (x < plot.x + 4 || x + w > plot.x + plot.width - 2) continue;
    for (let y = plot.y + 8; y <= plot.y + plot.height - h - 8; y += 4) {
      let hits = 0;
      for (const [bx, by] of busy) if (bx > x - 6 && bx < x + w + 6 && by > y - 6 && by < y + h + 6) hits++;
      const score = hits * 12 + Math.abs(y + h / 2 - py) * 0.06 + (side > 0 ? 8 : 0);
      if (score < bestScore) { bestScore = score; best = { x, y, w, h }; }
    }
  }
  return best ?? { x: Math.max(plot.x + 4, px - GAP - w), y: plot.y + 8, w, h };
}

function build(s: Series, unit: string, fa: FalseAlarm | null, fade: Fade) {
  const sim = s.sim_date;
  const future = s.baseline.length ? s.baseline.map((r) => r.date) : Array.from({ length: HORIZON }, (_, i) => addDays(sim, i + 1));
  const dates = [...s.history.map((h) => h.date), ...future.filter((d) => d > sim)];
  const at = new Map(dates.map((d, i) => [d, i]));
  const blank = () => dates.map(() => null as number | null);
  const put = (arr: (number | null)[], date: string, v: number | null) => {
    const i = at.get(date);
    if (i != null) arr[i] = v;
  };

  const actual = blank();
  s.history.forEach((h) => put(actual, h.date, h.units));
  const b50 = blank(), b10 = blank(), bBand = blank();
  s.baseline.forEach((r) => { put(b50, r.date, r.p50); put(b10, r.date, r.p10); put(bBand, r.date, r.p90 - r.p10); });
  const s50 = blank(), s10 = blank(), sBand = blank();
  (s.steered ?? []).forEach((r) => { put(s50, r.date, r.p50); put(s10, r.date, r.p10); put(sBand, r.date, r.p90 - r.p10); });
  const baseRow = new Map(s.baseline.map((r) => [r.date, r]));
  const steerRow = new Map((s.steered ?? []).map((r) => [r.date, r]));
  const histRow = new Map(s.history.map((h) => [h.date, h]));

  const gaps = s.history.filter((h) => h.units == null);
  // the days each statement names, clipped to the forecast window
  const windows = s.steered
    ? s.statements
        .flatMap((st) => st.episodes.map((ep) => episodeDates(sim, ep)))
        .map(([a, b]) => [a < future[0] ? future[0] : a, b > future[future.length - 1] ? future[future.length - 1] : b])
        .filter(([a, b]) => a <= b)
        .map(([a, b]) => [at.get(a)!, at.get(b)!])
    : [];

  const band = (name: string, lo: (number | null)[], width: (number | null)[], color: string, opacity: number) => [
    { id: `${name} lo`, name: `${name} lo`, type: 'line', stack: name, data: lo, symbol: 'none', lineStyle: { opacity: 0 }, silent: true, animation: false, z: 1 },
    { id: `${name} band`, name: `${name} band`, type: 'line', stack: name, data: width, symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color, opacity }, silent: true, z: 1, animationDuration: 900 },
  ];

  // ---- the cyan layers, at visibility k (the "Text Steering" switch fades k between 0 and 1)
  const windowItem = (k: number) => (params: { coordSys: Plot }, api: { value: (i: number) => number; coord: (p: number[]) => number[]; size: (p: number[]) => number[] }) => {
    const day = api.size([1, 0])[0];
    const x0 = api.coord([api.value(0), 0])[0] - day / 2;
    const x1 = api.coord([api.value(1), 0])[0] + day / 2;
    return {
      type: 'group',
      children: [
        { type: 'rect', shape: { x: x0, y: params.coordSys.y, width: x1 - x0, height: params.coordSys.height }, style: { fill: C.steer, opacity: 0.07 * k } },
        { type: 'rect', shape: { x: x0, y: params.coordSys.y, width: x1 - x0, height: 2 }, style: { fill: C.steer, opacity: 0.9 * k } },
      ],
    };
  };
  const steerLayers = (k: number) =>
    s.steered
      ? [
          ...(windows.length ? [{ id: 'days named in the note', renderItem: windowItem(k) }] : []),
          { id: 'steered band', areaStyle: { color: C.steer, opacity: BAND.steered * k } },
          { id: 'steered p50', lineStyle: { color: C.steer, width: 3, opacity: k }, itemStyle: { color: C.steer, opacity: k } },
        ]
      : [];
  const k0 = fade.k;

  // ---- "false alarm prevented": only for a day the backend listed, and only on that day's chart
  const faIdx = fa && fa.date === sim && fa.branch_id === s.branch && fa.category === s.category ? at.get(sim) : undefined;
  const faSeries = () => {
    if (!fa || faIdx == null) return [];
    const edge = brokenEdge(fa);
    const title = 'False alarm prevented';
    const detail = `actual ${fa.actual}  ·  steered forecast ${fa.steered_p50}  ·  numbers-only ${edge.word} ${edge.value}`;
    const fTitle = `700 13.5px ${FONT}`;
    const fDetail = `500 13px ${FONT}`;
    // everything drawn in the plot, as [day index, value]: the badge is placed where it covers the least of it
    const lines: (number | null)[][] = [actual, b50, s50, b10, s10, b10.map((v, i) => (v == null || bBand[i] == null ? null : v + bBand[i]!)), s10.map((v, i) => (v == null || sBand[i] == null ? null : v + sBand[i]!))];
    let cache: { key: string; box: Box } | null = null;
    return [{
      id: 'false alarm prevented', name: 'false alarm prevented', type: 'custom', z: 8, silent: true, animation: false, data: [[faIdx, fa.actual]], tooltip: { show: false },
      renderItem: (params: { coordSys: Plot }, api: { value: (i: number) => number; coord: (p: number[]) => number[] }) => {
        const plot = params.coordSys;
        const [px, py] = api.coord([api.value(0), api.value(1)]);
        const w = Math.ceil(Math.max(textWidth(title, fTitle) + 20, textWidth(detail, fDetail))) + 22;
        const h = 46;
        const key = [px, py, w, plot.x, plot.y, plot.width, plot.height].map((v) => Math.round(v)).join('|');
        if (!cache || cache.key !== key) {
          const busy: [number, number][] = [];
          for (const line of lines) {
            let prev: number[] | null = null;
            for (let i = 0; i < line.length; i++) {
              const v = line[i];
              if (v == null) { prev = null; continue; }
              const p = api.coord([i, v]);
              if (prev) {
                const steps = Math.max(1, Math.ceil(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / 5));
                for (let j = 1; j <= steps; j++) busy.push([prev[0] + ((p[0] - prev[0]) * j) / steps, prev[1] + ((p[1] - prev[1]) * j) / steps]);
              } else busy.push([p[0], p[1]]);
              prev = p;
            }
          }
          // the ribbons' insides count too (lightly sampled), so the badge does not sit on a ribbon
          for (const [lo, width] of [[b10, bBand], [s10, sBand]] as const) {
            lo.forEach((v, i) => {
              const wv = width[i];
              if (v == null || wv == null) return;
              const [x, yLo] = api.coord([i, v]);
              const yHi = api.coord([i, v + wv])[1];
              for (let y = yHi; y < yLo; y += 10) busy.push([x, y]);
            });
          }
          cache = { key, box: placeBadge(px, py, w, h, plot, busy) };
        }
        const b = cache.box;
        // leader: from the ring to the nearest point of the badge's edge
        const tx = Math.max(b.x, Math.min(b.x + b.w, px));
        const ty = Math.max(b.y, Math.min(b.y + b.h, py));
        const d = Math.hypot(tx - px, ty - py) || 1;
        const R = 8;
        return {
          type: 'group',
          children: [
            { type: 'line', shape: { x1: px + ((tx - px) * R) / d, y1: py + ((ty - py) * R) / d, x2: tx, y2: ty }, style: { stroke: C.local, lineWidth: 1.5, opacity: 0.9 } },
            { type: 'circle', shape: { cx: px, cy: py, r: R }, style: { fill: 'rgba(16,185,129,0.18)', stroke: C.local, lineWidth: 2 } },
            { type: 'rect', shape: { x: b.x, y: b.y, width: b.w, height: b.h, r: 5 }, style: { fill: '#0E1F22', stroke: C.local, lineWidth: 1.2, opacity: 0.97 } },
            { type: 'polyline', shape: { points: [[b.x + 11, b.y + 15], [b.x + 15, b.y + 19], [b.x + 22, b.y + 10]] }, style: { fill: 'none', stroke: C.local, lineWidth: 2.2, lineCap: 'round', lineJoin: 'round' } },
            { type: 'text', style: { text: title, x: b.x + 29, y: b.y + 7, fill: C.local, font: fTitle, align: 'left', verticalAlign: 'top' } },
            { type: 'text', style: { text: detail, x: b.x + 11, y: b.y + 26, fill: C.paper, font: fDetail, align: 'left', verticalAlign: 'top' } },
          ],
        };
      },
    }];
  };

  const option = {
    backgroundColor: 'transparent',
    textStyle: { fontFamily: FONT },
    animationDuration: 700,
    grid: { left: 46, right: 30, top: 30, bottom: 30 },
    tooltip: {
      trigger: 'axis',
      // kept inside the chart panel, so a tooltip near the right edge is never cut off
      confine: true,
      className: 'chart-tip',
      backgroundColor: C.panel,
      borderColor: '#334155',
      textStyle: { color: C.paper, fontSize: 13 },
      axisPointer: { type: 'line', lineStyle: { color: '#334155' } },
      formatter: (ps: { dataIndex: number }[]) => {
        const d = dates[ps[0].dataIndex];
        const rows = [`<b>${fmtDay(d)}</b>`];
        const h = histRow.get(d);
        if (h) rows.push(h.units == null ? `<span style="color:${C.amber}">no value stored (${h.status.toLowerCase()})</span>` : `Actual: ${h.units}`);
        const b = baseRow.get(d);
        if (b) rows.push(`<span style="color:${C.label}">Numbers-only baseline: expected ${b.p50} (p50), likely range ${b.p10} to ${b.p90} (p10-p90)</span>`);
        const t = steerRow.get(d);
        // with the switch off the steered forecast is hidden, so the tooltip does not quote it either
        if (t && fade.k > 0.5) rows.push(`<span style="color:${C.steer}">Steered by the notes: expected ${t.p50} (p50), likely range ${t.p10} to ${t.p90} (p10-p90)</span>`);
        return rows.join('<br/>');
      },
    },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: true,
      axisLine: { lineStyle: { color: '#334155' } },
      axisTick: { show: false },
      axisLabel: { color: C.label, fontSize: 13, interval: (_: number, v: string) => weekdayOf(v) === 1, formatter: (v: string) => `Mon ${fmtDate(v)}` },
    },
    yAxis: {
      type: 'value',
      min: 0,
      minInterval: 1,
      name: unit,
      nameTextStyle: { color: C.label, fontSize: 13, align: 'left', padding: [0, 0, 2, -34] },
      axisLabel: { color: C.label, fontSize: 13 },
      splitLine: { lineStyle: { color: C.line } },
    },
    series: [
      ...(windows.length
        ? [{ id: 'days named in the note', name: 'days named in the note', type: 'custom', z: 0, silent: true, animation: false, data: windows, encode: { x: [0, 1] }, tooltip: { show: false }, renderItem: windowItem(k0) }]
        : []),
      ...band('baseline', b10, bBand, C.mute, BAND.baseline),
      ...(s.steered ? band('steered', s10, sBand, C.steer, BAND.steered * k0) : []),
      {
        id: 'baseline p50', name: 'baseline p50', type: 'line', data: b50, z: 3, symbol: 'none', smooth: false,
        lineStyle: { color: C.mute, width: 2.2, type: [1, 5], cap: 'round' },
      },
      ...(s.steered
        ? [{
            id: 'steered p50', name: 'steered p50', type: 'line', data: s50, z: 5, symbol: 'circle', symbolSize: 6, animationDuration: 1100,
            lineStyle: { color: C.steer, width: 3, opacity: k0 }, itemStyle: { color: C.steer, opacity: k0 },
          }]
        : []),
      {
        id: 'actual', name: 'actual', type: 'line', data: actual, z: 4, connectNulls: false, symbol: 'circle', symbolSize: 4, animation: false,
        lineStyle: { color: C.paper, width: 2 }, itemStyle: { color: C.paper },
        markLine: {
          silent: true, symbol: 'none', animation: false,
          data: [
            { xAxis: sim, lineStyle: { color: C.mute, type: 'solid', width: 1 }, label: { formatter: `today, ${fmtDay(sim)}`, position: 'end', color: C.paper, fontSize: 13, fontWeight: 600 } },
            ...gaps.map((g) => ({
              xAxis: g.date,
              lineStyle: { color: C.amber, type: [4, 4], width: 1.5 },
              label: { formatter: g.status === 'QUARANTINED' ? 'quarantined, no value' : g.status === 'MISSING' ? 'no report, no value' : 'no value', position: 'insideEndBottom', color: C.amber, fontSize: 12.5 },
            })),
          ],
        },
      },
      ...(s.anomaly
        ? [{
            id: 'anomaly', name: 'anomaly', type: 'effectScatter', z: 9, data: [[sim, s.anomaly.actual]], symbolSize: 13,
            rippleEffect: { scale: 3.6, brushType: 'stroke', period: 3 },
            itemStyle: { color: C.coral, shadowBlur: 18, shadowColor: C.coral },
            label: {
              show: true, position: s.anomaly.flag === 'OUT_OF_BAND_HIGH' ? 'left' : 'top', distance: 14,
              formatter: `actual ${s.anomaly.actual}, normal range ${s.anomaly.p05} to ${s.anomaly.p95} (5-95%)`,
              color: C.paper, fontSize: 13, fontWeight: 600, backgroundColor: C.panel, borderColor: C.coral, borderWidth: 1, borderRadius: 4, padding: [5, 8],
            },
          }]
        : []),
      ...faSeries(),
    ],
  };
  return { option, steerLayers };
}
