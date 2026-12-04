"use client";

/**
 * Phase 14 paint & detail studio: any custom colour from three hardware knobs (hue,
 * saturation, lightness), five finishes including satin and matte, rim finish, glass
 * tint and a cabin ambient light. Visual options for the concept model only.
 */
import { MetalKnob } from "@/components/hardware/metal-knob";
import { Led, Plate, PushKey, ToggleSwitch } from "@/components/hardware/panel-parts";
import { FINISHES, type Finish, type Paint, type RimFinish } from "@/components/customizer/options";

const r = (n: number) => Math.round(n);

export function hexToHsl(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  const R = ((v >> 16) & 255) / 255, G = ((v >> 8) & 255) / 255, B = (v & 255) / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2;
  if (max === min) return [0, 0, r(l * 100)];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h *= 60;
  return [r(h) % 360, r(s * 100), r(l * 100)];
}

export function hslToHex(h: number, s: number, l: number) {
  const S = s / 100, L = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((x) => r(x * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}

const AMBIENT: { name: string; hex: string }[] = [
  { name: "Warm", hex: "#FFB86B" },
  { name: "Ivory", hex: "#FFF1D6" },
  { name: "Ice", hex: "#BFDCF5" },
  { name: "Rose", hex: "#F2A08E" },
  { name: "Sage", hex: "#A9D3B6" },
];

export function PaintStudio({ paint, onPaint, rim, onRim, tint, onTint, ambient, onAmbient, disabled }: {
  paint: Paint; onPaint: (p: Paint) => void;
  rim: RimFinish; onRim: (r: RimFinish) => void;
  tint: number; onTint: (t: number) => void;
  ambient: string | null; onAmbient: (hex: string | null) => void;
  disabled: boolean;
}) {
  const [h, s, l] = hexToHsl(paint.hex);
  const custom = (hh: number, ss: number, ll: number) => onPaint({ name: "Custom", hex: hslToHex(hh, ss, ll), finish: paint.finish });
  const knob = 88;

  return (
    <Plate code="PNT-14" title="Paint & detail studio" status={<Led color={disabled ? "amber" : "green"} on label={disabled ? "KVL MODELS ONLY" : "LIVE ON MODEL"} />}>
      <div inert={disabled} className={`grid gap-4 xl:grid-cols-[1.4fr_1fr_1fr] ${disabled ? "opacity-40" : ""}`}>
        <fieldset className="min-w-0 rounded-2xl border border-[#D3D2CC] bg-white/35 p-4">
          <legend className="px-1.5 control-label">Custom colour</legend>
          <div className="flex flex-wrap items-center justify-around gap-3">
            <MetalKnob label="Hue" value={h} min={0} max={359} step={1} unit="°" size={knob} defaultValue={0} onChange={(v) => custom(v, s, l)} />
            <MetalKnob label="Saturation" value={s} min={0} max={100} step={1} unit="%" size={knob} defaultValue={0} variant="black" onChange={(v) => custom(h, v, l)} />
            <MetalKnob label="Lightness" value={l} min={5} max={95} step={1} unit="%" size={knob} defaultValue={50} variant="brass" onChange={(v) => custom(h, s, v)} />
            <div className="flex flex-col items-center gap-2">
              <span className="h-14 w-14 rounded-full border border-black/15 shadow-[inset_0_2px_6px_rgba(0,0,0,.25)]" style={{ background: paint.hex }} aria-hidden />
              <span className="metric text-[11px]">{paint.hex}</span>
            </div>
          </div>
          <div role="group" aria-label="Paint finish" className="mt-4 flex flex-wrap gap-2">
            {FINISHES.map((f: Finish) => (
              <PushKey key={f} tone="light" pressed={paint.finish === f} lamp="amber" onClick={() => onPaint({ ...paint, finish: f })} className="!min-w-[64px] !text-[10px]">{f.toUpperCase()}</PushKey>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0 rounded-2xl border border-[#D3D2CC] bg-white/35 p-4">
          <legend className="px-1.5 control-label">Wheels &amp; glass</legend>
          <div role="group" aria-label="Rim finish" className="flex flex-wrap gap-2">
            {(["Silver", "Black", "Bronze"] as RimFinish[]).map((x) => (
              <PushKey key={x} tone="light" pressed={rim === x} lamp="white" onClick={() => onRim(x)} className="!min-w-[64px] !text-[10px]">{x.toUpperCase()}</PushKey>
            ))}
          </div>
          <div className="mt-4 flex justify-center">
            <MetalKnob label="Glass tint" value={tint} min={10} max={90} step={1} unit="%" size={knob} defaultValue={55} scale="leds" onChange={onTint} />
          </div>
        </fieldset>

        <fieldset className="min-w-0 rounded-2xl border border-[#D3D2CC] bg-white/35 p-4">
          <legend className="px-1.5 control-label">Cabin ambient light</legend>
          <ToggleSwitch label="Ambient light" checked={ambient !== null} onChange={(on) => onAmbient(on ? AMBIENT[0].hex : null)} led="amber" onLabel="ON" offLabel="OFF" />
          <div role="radiogroup" aria-label="Ambient colour" className="mt-4 flex flex-wrap gap-2">
            {AMBIENT.map((a) => (
              <button key={a.hex} type="button" role="radio" aria-checked={ambient === a.hex} aria-label={`${a.name} ambient light`} onClick={() => onAmbient(a.hex)}
                className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[9.5px] ${ambient === a.hex ? "border-[#A58B62] bg-[#F8F6F1]" : "border-transparent"}`}>
                <span className="h-6 w-6 rounded-full border border-black/10" style={{ background: a.hex }} />{a.name}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[10.5px] leading-4 text-[#80858A]">Best seen in CABIN view or the NIGHT environment.</p>
        </fieldset>
      </div>
      <p className="mt-4 text-[11px] text-[#80858A]">Custom colours and finishes are a visual preview of the concept model, not a paint code or an order. The demo price adds a custom-paint and rim-finish surcharge.</p>
    </Plate>
  );
}
