import { createContext, useContext, useEffect, useState } from 'react';

/** The screen is one composition designed for 1920x1080. */
export const DESIGN = { width: 1920, height: 1080 };

export interface Stage {
  /** 1 at 1920x1080 and above; below that, how much the whole composition is shrunk to fit the window */
  scale: number;
  /** the stage's own size in design pixels: it always fills the window, and is never smaller than 1920x1080 */
  width: number;
  height: number;
}

function measure(): Stage {
  const iw = Math.max(1, window.innerWidth);
  const ih = Math.max(1, window.innerHeight);
  // never above 1: a larger window gets a larger stage, not larger type
  const scale = Math.max(0.1, Math.min(1, iw / DESIGN.width, ih / DESIGN.height));
  // floor, so the scaled stage can never be a fraction of a pixel wider or taller than the window
  return { scale, width: Math.floor(iw / scale), height: Math.floor(ih / scale) };
}

/** Fits the composition to the window. A window smaller than 1920x1080 does not reflow the panels (four inbox cards,
 *  the chart, two cards and a brief cannot fit 1280x720): the whole stage is drawn smaller with CSS `zoom`, which
 *  re-lays text out at the smaller size, so it stays sharp. One side of the stage is then exactly 1920 or 1080 design
 *  pixels and the other is at least that, so there is no letterbox. On a 1080p display at 150% Windows scaling
 *  (1280x720 CSS pixels, device pixel ratio 1.5) this gives the design at its full physical size, 1920x1080 device
 *  pixels (boxes land within a pixel or two of the 1:1 layout; it is not bit-identical). */
export function useStage(): Stage {
  const [stage, setStage] = useState<Stage>(measure);
  useEffect(() => {
    const again = () => setStage((s) => { const n = measure(); return n.scale === s.scale && n.width === s.width && n.height === s.height ? s : n; });
    window.addEventListener('resize', again);
    again();
    return () => window.removeEventListener('resize', again);
  }, []);
  return stage;
}

/** The current stage scale, for the few things that draw their own pixels (the chart canvas). */
export const StageScale = createContext(1);
export const useStageScale = () => useContext(StageScale);

/** A value that only changes once it has been still for `ms`: keeps the chart from being rebuilt on every frame of a window drag. */
export function useSettled<T>(value: T, ms = 160): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    if (Object.is(v, value)) return;
    const id = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms, v]);
  return v;
}
