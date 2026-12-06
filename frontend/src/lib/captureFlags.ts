/** Settings only capture mode (?capture=1) ever changes, through window.__capture. Everywhere else they keep these defaults. */
export const captureFlags = {
  /** whether "Text Steering" is on when a chart is first shown (the switch still flips it either way) */
  steerDefaultOn: true,
};
