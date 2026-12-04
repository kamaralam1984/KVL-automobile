"use client";

import { clamp, polarPoint } from "@/engines/knob-engine";

/**
 * Analog panel meter (moving-coil style): cream dial, printed scale, red zone,
 * spring-damped needle and a glass reflection.
 */
export function AnalogMeter({ label, value, min = 0, max, unit, majorStep, redFrom, redTo, lowRed = false, width = 220, caption }: {
  label: string; value: number | null; min?: number; max: number; unit: string; majorStep: number;
  /** Start of red zone (value units). With lowRed the zone runs from min to redTo. */
  redFrom?: number; redTo?: number; lowRed?: boolean; width?: number; caption?: string;
}) {
  const start = -56, end = 56; // sweep in degrees around the pivot
  const cx = 100, cy = 120, r = 98;
  const toAngle = (v: number) => start + ((clamp(v, min, max) - min) / (max - min || 1)) * (end - start);
  const available = value !== null && Number.isFinite(value);
  const angle = available ? toAngle(value) : start - 4; // parked below zero when unavailable

  const majors: number[] = [];
  for (let v = min; v <= max + 1e-9; v += majorStep) majors.push(Number(v.toFixed(4)));
  const minors: number[] = [];
  const minorStep = majorStep / 5;
  for (let v = min; v <= max + 1e-9; v += minorStep) minors.push(v);

  const arc = (a0: number, a1: number, rad: number) => {
    const p0 = polarPoint(cx, cy, rad, a0), p1 = polarPoint(cx, cy, rad, a1);
    return `M ${p0.x} ${p0.y} A ${rad} ${rad} 0 0 1 ${p1.x} ${p1.y}`;
  };
  const red = lowRed && redTo !== undefined ? [min, redTo] : redFrom !== undefined ? [redFrom, max] : null;

  return (
    <figure className="m-0 flex flex-col items-center gap-2">
      <div className="hw-meter" style={{ width }}>
        <div className="hw-meter-face">
          <svg viewBox="0 0 200 124" width="100%" role="img" aria-label={`${label}: ${available ? `${Math.round(value)} ${unit}` : "unavailable"}`}>
            {red && <path d={arc(toAngle(red[0]), toAngle(red[1]), r - 4)} stroke="#D2493C" strokeWidth="7" fill="none" opacity=".85" />}
            <path d={arc(start, end, r)} stroke="#2A2E31" strokeWidth=".8" fill="none" />
            {minors.map((v, i) => {
              const a = toAngle(v), p0 = polarPoint(cx, cy, r, a), p1 = polarPoint(cx, cy, r - 5, a);
              return <line key={`m${i}`} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#2A2E31" strokeWidth=".6" />;
            })}
            {majors.map((v) => {
              const a = toAngle(v), p0 = polarPoint(cx, cy, r, a), p1 = polarPoint(cx, cy, r - 10, a), t = polarPoint(cx, cy, r - 21, a);
              return (
                <g key={v}>
                  <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#1E2225" strokeWidth="1.3" />
                  <text x={t.x} y={t.y} textAnchor="middle" dominantBaseline="central" fontSize="11" fontFamily="DM Mono, monospace" fill="#1E2225">{v}</text>
                </g>
              );
            })}
            <text x="12" y="116" textAnchor="start" fontSize="9" fontFamily="DM Mono, monospace" letterSpacing="1.2" fill="#55595C">{unit}</text>
            <text x="188" y="116" textAnchor="end" fontSize="7" fontFamily="DM Mono, monospace" letterSpacing="1.2" fill="#8A8E91">KVL · SIM</text>
            <g className="hw-meter-needle" style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${cx}px ${cy}px` }}>
              <line x1={cx} y1={cy + 6} x2={cx} y2={cy - r + 3} stroke="#C2382B" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            <circle cx={cx} cy={cy} r="7" fill="#1E2225" />
            <circle cx={cx} cy={cy} r="2.3" fill="#8F9397" />
          </svg>
        </div>
      </div>
      <figcaption className="text-center">
        <div className="control-label">{label}</div>
        <div className="mt-0.5 font-mono text-[12px] tabular text-[#3B4043]">{available ? `${Math.round(value)} ${unit}` : "Unavailable"}</div>
        {caption && <div className="mt-0.5 text-[10px] text-[#80858A]">{caption}</div>}
      </figcaption>
    </figure>
  );
}

/** Recessed LCD readout with ghost segments behind the live value. */
export function LcdReadout({ label, value, unit, tone = "amber", digits = 4, size = 26 }: {
  label?: string; value: string | number | null; unit?: string; tone?: "amber" | "green" | "ice"; digits?: number; size?: number;
}) {
  const text = value === null ? "--" : String(value);
  const ghost = "8".repeat(Math.max(digits, text.length));
  return (
    <div className="hw-lcd" data-tone={tone}>
      {label && <div className="hw-lcd-label mb-1.5">{label}</div>}
      <div className="flex items-baseline justify-end gap-1.5">
        <span className="hw-lcd-digits text-right" style={{ fontSize: size }}>
          <span className="hw-lcd-ghost text-right" aria-hidden>{ghost}</span>
          <span className="hw-lcd-value relative" style={{ display: "inline-block", minWidth: `${ghost.length}ch`, whiteSpace: "pre" }}>{text.padStart(ghost.length, " ")}</span>
        </span>
        {unit && <span className="hw-lcd-label">{unit}</span>}
      </div>
    </div>
  );
}
