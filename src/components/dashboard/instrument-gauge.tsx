"use client";

import { useId } from "react";
import { clamp, polarPoint } from "@/engines/knob-engine";

type Props = {
  label: string;
  value: number;
  max: number;
  unit: string;
  size?: number;
  /** Distance between numbered marks, in value units. */
  majorStep?: number;
  /** Numbers on the dial are divided by this (e.g. 1000 for an RPM ×1000 dial). */
  numberDivisor?: number;
  /** Values from here to max are drawn as the red zone. */
  redline?: number;
  color?: string;
};

/**
 * Car-cluster style gauge for the dark display window: printed numerals, minor ticks,
 * red zone, illuminated progress arc and a tapered needle with a hub cap.
 */
export function InstrumentGauge({ label, value, max, unit, size = 260, majorStep, numberDivisor = 1, redline, color = "#E3B56B" }: Props) {
  const hubId = `hub-${useId().replace(/:/g, "")}`;
  const cx = 130, cy = 130, r = 104;
  const start = -135, sweep = 270;
  const step = majorStep ?? max / 8;
  const ratio = clamp(value / max, 0, 1);
  const angle = start + sweep * ratio;
  const toA = (v: number) => start + sweep * clamp(v / max, 0, 1);
  const arc = (a0: number, a1: number, rad: number) => {
    const p0 = polarPoint(cx, cy, rad, a0), p1 = polarPoint(cx, cy, rad, a1);
    return `M ${p0.x} ${p0.y} A ${rad} ${rad} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${p1.x} ${p1.y}`;
  };
  const majors: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) majors.push(v);
  const minors: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step / 4) minors.push(v);
  const inRed = redline !== undefined && value >= redline;

  return (
    <div className="flex min-w-0 flex-col items-center">
      <div className="relative w-full" style={{ maxWidth: size, aspectRatio: "1" }}>
        <svg viewBox="0 0 260 260" width="100%" height="100%" role="img" aria-label={`${label}: ${Math.round(value)} ${unit}${inRed ? ", in red zone" : ""}`}>
          <defs>
            <radialGradient id={`face-${label}`} cx="50%" cy="45%" r="60%">
              <stop offset="0" stopColor="#23292C" />
              <stop offset="1" stopColor="#111416" />
            </radialGradient>
          </defs>
          <circle cx={cx} cy={cy} r="124" fill={`url(#face-${label})`} stroke="#3A4043" strokeWidth="1.5" />
          <circle cx={cx} cy={cy} r="119" fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="3" />
          {redline !== undefined && <path d={arc(toA(redline), start + sweep, r - 3)} stroke="#D6463A" strokeWidth="6" fill="none" opacity=".9" />}
          <path d={arc(start, start + sweep, r + 6)} stroke="#FFFFFF14" strokeWidth="3" fill="none" />
          {ratio > 0.002 && (
            <path d={arc(start, angle, r + 6)} stroke={inRed ? "#E8574A" : color} strokeWidth="3" fill="none" strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 4px ${inRed ? "#E8574A" : color})` }} />
          )}
          {minors.map((v, i) => {
            const a = toA(v), p0 = polarPoint(cx, cy, r, a), p1 = polarPoint(cx, cy, r - 6, a);
            return <line key={`n${i}`} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={redline !== undefined && v >= redline ? "#E8574A" : "#FFFFFF73"} strokeWidth="1" />;
          })}
          {majors.map((v) => {
            const a = toA(v), p0 = polarPoint(cx, cy, r, a), p1 = polarPoint(cx, cy, r - 13, a), t = polarPoint(cx, cy, r - 26, a);
            const hot = redline !== undefined && v >= redline;
            return (
              <g key={v}>
                <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={hot ? "#F06A5D" : "#F3EEE2"} strokeWidth="2.2" />
                <text x={t.x} y={t.y} textAnchor="middle" dominantBaseline="central" fontSize="13" fontFamily="DM Mono, monospace" fill={hot ? "#F06A5D" : "#E9E4D8"}>
                  {Math.round(v / numberDivisor)}
                </text>
              </g>
            );
          })}
          <text x={cx} y={cy + 40} fill={inRed ? "#F06A5D" : "#F7F4EC"} textAnchor="middle" fontSize="32" fontFamily="DM Mono, monospace" letterSpacing="-1.5" className="tabular">
            {Math.round(value)}
          </text>
          <text x={cx} y={cy + 58} fill="#9AA3A0" textAnchor="middle" fontSize="10" letterSpacing="2">{unit}{numberDivisor !== 1 ? ` · ×${numberDivisor}` : ""}</text>
          <text x={cx} y={cy + 96} fill="#7F8986" textAnchor="middle" fontSize="9" letterSpacing="2.2">{label.toUpperCase()}</text>
          <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${cx}px ${cy}px`, transition: "transform .35s cubic-bezier(.25,1.2,.45,1)" }}>
            <path d={`M ${cx - 3.2} ${cy + 14} L ${cx - 1} ${cy - r + 10} L ${cx + 1} ${cy - r + 10} L ${cx + 3.2} ${cy + 14} Z`} fill="#F05A4A" style={{ filter: "drop-shadow(0 0 3px rgba(240,90,74,.7))" }} />
          </g>
          <circle cx={cx} cy={cy} r="13" fill={`url(#${hubId})`} stroke="#0B0D0E" strokeWidth="1" />
          <defs>
            <radialGradient id={hubId} cx="40%" cy="35%" r="70%">
              <stop offset="0" stopColor="#6B7175" />
              <stop offset="1" stopColor="#1B1F21" />
            </radialGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
}
