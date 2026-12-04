"use client";

import { useEffect, useRef } from "react";
import {
  dragToValue, keyToValue, normalizeValue, polarPoint, scaleTicks, stepDecimals, valueToAngle, valueToRatio,
  type KnobConfig,
} from "@/engines/knob-engine";

export type KnobVariant = "steel" | "black" | "brass";
export type KnobScale = "ticks" | "numbers" | "leds";

export type MetalKnobProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  /** Outer diameter including the scale, in px. */
  size?: number;
  variant?: KnobVariant;
  scale?: KnobScale;
  /** Double-click or Delete returns to this value. */
  defaultValue?: number;
  /** Values at or beyond this are drawn as a red zone on the scale. */
  redline?: number;
  showReadout?: boolean;
  /** Optional custom text for screen readers and the readout. */
  format?: (v: number) => string;
};

/**
 * Spun-metal rotary knob. The conic sheen stays fixed (the light source does not
 * move), only the pointer rotates — which is what makes a real knob read as metal.
 * Interaction: vertical drag (Shift = fine), mouse wheel while focused, arrow keys,
 * PageUp/PageDown, Home/End, double-click to reset.
 */
export function MetalKnob({
  label, value, min, max, step = 1, unit = "", onChange, size = 132, variant = "steel", scale = "ticks",
  defaultValue, redline, showReadout = true, format,
}: MetalKnobProps) {
  const config: KnobConfig = { min, max, step };
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; v: number } | null>(null);
  const latest = useRef({ value, onChange, config });
  latest.current = { value, onChange, config };

  const angle = valueToAngle(value, config);
  const ratio = valueToRatio(value, config);
  const decimals = stepDecimals(step);
  const text = format ? format(value) : value.toFixed(decimals);

  // Wheel needs a non-passive listener to prevent page scroll; only acts while focused.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (document.activeElement !== el) return;
      e.preventDefault();
      const { value: v, onChange: cb, config: c } = latest.current;
      const s = c.step ?? 1;
      cb(normalizeValue(v + (e.deltaY < 0 ? s : -s), c));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const c = 50; // scale viewBox centre (0..100)
  const ticks = scaleTicks(scale === "leds" ? 20 : 40, config, scale === "leds" ? 1 : 5);
  const numbers = scale === "numbers" ? scaleTicks(10, config, 1) : [];
  const skirt = size * (scale === "numbers" ? 0.52 : 0.62);
  const cap = size * (scale === "numbers" ? 0.41 : 0.5);

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div
        ref={ref}
        className="hw-knob"
        data-variant={variant}
        style={{ width: size, height: size }}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${text}${unit ? ` ${unit}` : ""}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.focus();
          drag.current = { y: e.clientY, v: value };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          onChange(dragToValue(drag.current.v, e.clientY - drag.current.y, config, 220, e.shiftKey));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
        onKeyDown={(e) => {
          if ((e.key === "Delete" || e.key === "Backspace") && defaultValue !== undefined) {
            e.preventDefault();
            onChange(defaultValue);
            return;
          }
          const next = keyToValue(e.key, value, config, e.shiftKey);
          if (next !== null) {
            e.preventDefault();
            onChange(next);
          }
        }}
      >
        <svg className="hw-knob-scale" viewBox="0 0 100 100" aria-hidden>
          {scale === "leds"
            ? ticks.map((t, i) => {
                const p = polarPoint(c, c, 46, t.angle);
                const lit = t.ratio <= ratio + 1e-6 && ratio > 0;
                const hot = redline !== undefined && min + t.ratio * (max - min) >= redline;
                return (
                  <circle key={i} cx={p.x} cy={p.y} r={2.1}
                    fill={lit ? (hot ? "var(--led-red)" : "var(--led-amber)") : "#BDBEB9"}
                    style={lit ? { filter: `drop-shadow(0 0 1.6px ${hot ? "#E8483B" : "#F2A93B"})` } : undefined}
                    stroke="rgba(0,0,0,.25)" strokeWidth=".4" />
                );
              })
            : ticks.map((t, i) => {
                const a = polarPoint(c, c, t.major ? (scale === "numbers" ? 42 : 41) : 44, t.angle);
                const b = polarPoint(c, c, 47, t.angle);
                const hot = redline !== undefined && min + t.ratio * (max - min) >= redline;
                return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={hot ? "#C8402F" : "#3B4043"} strokeWidth={t.major ? 1.1 : 0.55} strokeLinecap="round" />;
              })}
          {numbers.map((t, i) => {
            const p = polarPoint(c, c, 34.5, t.angle);
            const n = min + t.ratio * (max - min);
            return (
              <text key={i} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" fontSize="5.6" fontFamily="DM Mono, monospace" fill="#3B4043">
                {Number.isInteger(n) ? n : n.toFixed(1)}
              </text>
            );
          })}
        </svg>

        <div className="hw-knob-skirt" style={{ width: skirt, height: skirt }} />
        <div className="hw-knob-cap" style={{ width: cap, height: cap }} />
        <div className="hw-knob-pointer" style={{ width: skirt, height: skirt, inset: "auto", transform: `rotate(${angle}deg)` }}>
          <span
            className="absolute left-1/2 rounded-full"
            style={{
              top: size * 0.035,
              width: Math.max(3, size * 0.028),
              height: size * 0.11,
              marginLeft: -Math.max(3, size * 0.028) / 2,
              background: variant === "black" ? "#F4F1E6" : variant === "brass" ? "#3A2A12" : "#20252A",
              boxShadow: variant === "black" ? "0 0 0 .5px rgba(0,0,0,.6)" : "0 1px 0 rgba(255,255,255,.6)",
            }}
          />
        </div>
      </div>

      <div className="text-center">
        <div className="control-label">{label}</div>
        {showReadout && (
          <div className="hw-knob-readout mt-1.5" aria-hidden>
            {text}{unit && <small>{unit}</small>}
          </div>
        )}
      </div>
    </div>
  );
}
