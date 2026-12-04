"use client";
import { useId } from "react";

type Props = { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void };

/** Slotted fader with a metal cap (styled via .range in hardware.css) and an LCD value window. */
export function RangeControl({ label, value, min, max, step = 1, unit = "", onChange }: Props) {
  const id = useId();
  const ticks = 10;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="control-label">{label}</label>
        <span className="rounded bg-[#15181A] px-2 py-1 font-mono text-[12px] tabular text-[#F2B24A] shadow-[inset_0_1px_3px_rgba(0,0,0,.8),0_1px_0_rgba(255,255,255,.85)]" aria-hidden>
          {value}{unit}
        </span>
      </div>
      <input id={id} className="range" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={`${value}${unit}`} />
      <div className="flex justify-between px-[7px]" aria-hidden>
        {Array.from({ length: ticks + 1 }, (_, i) => (
          <span key={i} className="block w-px bg-[#55595C]" style={{ height: i % 5 === 0 ? 7 : 4 }} />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-[#80858A]" aria-hidden><span>{min}{unit}</span><span>{max}{unit}</span></div>
    </div>
  );
}
