/**
 * KNOB engine — pure, deterministic helpers for rotary controls.
 * No React or DOM here so the behaviour can be unit-tested in isolation.
 */
export type KnobConfig = { min: number; max: number; step?: number; startAngle?: number; endAngle?: number };

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Snaps to the step grid (anchored at min) and clamps to range. */
export function normalizeValue(value: number, config: KnobConfig) {
  const step = config.step;
  const stepped = step ? config.min + Math.round((value - config.min) / step) * step : value;
  return clamp(Number(stepped.toFixed(stepDecimals(step))), config.min, config.max);
}

export function valueToAngle(value: number, config: KnobConfig) {
  const start = config.startAngle ?? -135;
  const end = config.endAngle ?? 135;
  const ratio = (normalizeValue(value, config) - config.min) / (config.max - config.min || 1);
  return start + ratio * (end - start);
}

export function valueToRatio(value: number, config: KnobConfig) {
  return (clamp(value, config.min, config.max) - config.min) / (config.max - config.min || 1);
}

export function polarPoint(cx: number, cy: number, radius: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  // Rounded so server- and browser-computed SVG coordinates match exactly (no hydration mismatch).
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  return { x: r3(cx + radius * Math.cos(radians)), y: r3(cy + radius * Math.sin(radians)) };
}

/** Number of decimals implied by a step, e.g. 0.1 → 1, 0.25 → 2, 5 → 0. */
export function stepDecimals(step?: number) {
  if (!step || Number.isInteger(step)) return 0;
  const s = String(step);
  return s.includes("e-") ? Number(s.split("e-")[1]) : (s.split(".")[1]?.length ?? 0);
}

/**
 * Relative drag: moving the pointer up by `travelPx` sweeps the full range.
 * `fine` (Shift held) divides sensitivity by 5 for precise adjustment.
 */
export function dragToValue(startValue: number, deltaY: number, config: KnobConfig, travelPx = 220, fine = false) {
  const range = config.max - config.min;
  const next = startValue + (-deltaY / travelPx) * range * (fine ? 0.2 : 1);
  return normalizeValue(next, config);
}

/** Keyboard model matching the WAI-ARIA slider pattern. Returns null for keys it ignores. */
export function keyToValue(key: string, value: number, config: KnobConfig, shift = false): number | null {
  const step = config.step ?? 1;
  const big = Math.max(step, (config.max - config.min) / 10);
  switch (key) {
    case "ArrowUp":
    case "ArrowRight":
      return normalizeValue(value + (shift ? big : step), config);
    case "ArrowDown":
    case "ArrowLeft":
      return normalizeValue(value - (shift ? big : step), config);
    case "PageUp":
      return normalizeValue(value + big, config);
    case "PageDown":
      return normalizeValue(value - big, config);
    case "Home":
      return config.min;
    case "End":
      return config.max;
    default:
      return null;
  }
}

/** Tick angles for a scale; every `majorEvery`-th tick is major. */
export function scaleTicks(count: number, config: KnobConfig, majorEvery = 5) {
  const start = config.startAngle ?? -135;
  const end = config.endAngle ?? 135;
  return Array.from({ length: count + 1 }, (_, i) => ({
    angle: start + (i / count) * (end - start),
    ratio: i / count,
    major: i % majorEvery === 0,
  }));
}
