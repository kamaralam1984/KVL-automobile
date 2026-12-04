"use client";

/**
 * Phases 22 & 26 test-drive HUD over the 3D view: speed/gear/lane readout, gear
 * selector (P R N D, manual 1–6 with −/+), turn indicators and hazards, a draggable
 * steering wheel with lock, BRAKE and GO pedals with locks, and a latched throttle
 * slider (it stays where you leave it, so the car keeps driving). Keyboard works too.
 */
import { useRef } from "react";
import { ArrowBigLeft, ArrowBigRight, Bot, Camera, Lock, LockOpen, LogOut, TriangleAlert } from "lucide-react";
import type { DriveTelemetry, Gear } from "@/components/customizer/car-scene";
import { CAM_LABEL, DRIVE_CAMS, type CamMode } from "@/components/customizer/cabin-cams";
import type { DriveControlsState, Indicator } from "@/components/customizer/drive-controls";
import { fmtLap } from "@/components/customizer/track";
import { MiniMap, ParkSensor, type Warning } from "@/components/customizer/drive-assist";

type Act = {
  pedal: (k: "throttle" | "brake" | "steerKey", v: number) => void;
  setGear: (g: Gear) => void; shift: (d: number) => void; setSlider: (v: number) => void;
  toggle: (k: "goLock" | "brakeLock" | "steerLock") => void; setWheel: (v: number) => void; setIndicator: (i: Indicator) => void;
};

const glass = "pointer-events-auto border border-white/30 bg-black/45 text-white backdrop-blur-sm";

function Hold({ label, onDown, onUp, className = "", children }: { label: string; onDown: () => void; onUp: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onDown(); }}
      onPointerUp={onUp} onPointerCancel={onUp} onLostPointerCapture={onUp}
      className={`${glass} grid select-none place-items-center rounded-2xl active:bg-black/65 touch-none ${className}`}>
      {children}
    </button>
  );
}

function LockBtn({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onClick}
      className={`pointer-events-auto grid h-7 w-full place-items-center rounded-lg text-[10px] font-bold ${on ? "bg-[#E2B850] text-[#20252A]" : "bg-black/45 text-white/85"}`}>
      {on ? <Lock size={12} aria-hidden /> : <LockOpen size={12} aria-hidden />}
    </button>
  );
}

/** Drag to turn (±120° = full lock); returns to centre on release unless locked. */
function SteeringWheel({ value, locked, onChange }: { value: number; locked: boolean; onChange: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ a: number; v: number } | null>(null);
  const angle = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * (180 / Math.PI);
  };
  const deg = Math.round(value * 120);
  return (
    <div ref={ref} role="slider" tabIndex={0} aria-label="Steering wheel" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}
      aria-valuetext={deg === 0 ? "centre" : `${Math.abs(deg)} degrees ${deg > 0 ? "right" : "left"}`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = { a: angle(e), v: value }; }}
      onPointerMove={(e) => {
        if (!start.current) return;
        let d = angle(e) - start.current.a; if (d > 180) d -= 360; if (d < -180) d += 360;
        onChange(Math.max(-1, Math.min(1, start.current.v + d / 120)));
      }}
      onPointerUp={() => { start.current = null; if (!locked) onChange(0); }}
      onPointerCancel={() => { start.current = null; if (!locked) onChange(0); }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") onChange(Math.max(-1, value - 0.1)); else if (e.key === "ArrowRight") onChange(Math.min(1, value + 0.1)); else if (e.key === "Home") onChange(0); else return; e.preventDefault(); e.stopPropagation(); }}
      className="pointer-events-auto h-[84px] w-[84px] cursor-grab touch-none select-none rounded-full outline-offset-2 active:cursor-grabbing">
      <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow" style={{ transform: `rotate(${deg}deg)` }} aria-hidden>
        <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(20,22,24,.85)" strokeWidth="9" />
        <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1.5" />
        <rect x="47" y="4" width="6" height="9" rx="2" fill="#E2B850" />
        <path d="M8 52 H38 M62 52 H92 M50 62 V92" stroke="rgba(20,22,24,.85)" strokeWidth="8" strokeLinecap="round" />
        <circle cx="50" cy="52" r="13" fill="rgba(20,22,24,.92)" stroke="#E2B850" strokeWidth="1.5" />
        <text x="50" y="55.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#E2B850" fontFamily="Arial">KVL</text>
      </svg>
    </div>
  );
}

export function DriveHud({ t, cam, onCam, onPickCam, auto, onAuto, road, track = false, onExit, ctl, act, hazards, onHazards, warnings = [], reversing = false, extra }: {
  t: DriveTelemetry; cam: CamMode; onCam: () => void; onPickCam: (c: CamMode) => void;
  auto: boolean; onAuto: () => void; road: boolean; track?: boolean; onExit: () => void;
  warnings?: Warning[]; reversing?: boolean; extra?: React.ReactNode;
  ctl: DriveControlsState; act: Act; hazards: boolean; onHazards: () => void;
}) {
  const km = (t.distanceM / 1000).toFixed(2);
  const blink = (side: "left" | "right") => (ctl.indicator === side || hazards) ? "animate-[pulse_0.77s_steps(2)_infinite] !bg-[#E8A21F] !text-[#20252A]" : "";
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <span className="w-fit rounded bg-black/55 px-2 py-1 font-mono text-[10px] tracking-[.14em] text-white">TEST DRIVE · SIMULATION</span>
          <div role="group" aria-label="Drive camera" className="pointer-events-auto hidden flex-wrap gap-1 md:flex">
            {DRIVE_CAMS.map((c) => (
              <button key={c} type="button" aria-pressed={cam === c} onClick={() => onPickCam(c)}
                className={`rounded-md px-2 py-1 text-[10px] font-semibold ${cam === c ? "bg-white text-[#20252A]" : "bg-black/45 text-white hover:bg-black/60"}`}>{CAM_LABEL[c]}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
            <button type="button" aria-pressed={auto} onClick={onAuto}
              className={`btn !py-1.5 text-[11px] ${auto ? "!bg-[#2F6B4F] !text-white" : ""}`}><Bot size={13} aria-hidden /> {auto ? "Autopilot ON" : "Autopilot"}</button>
            <button type="button" className="btn !py-1.5 text-[11px] md:hidden" onClick={onCam}><Camera size={13} aria-hidden /> {CAM_LABEL[cam]}</button>
            <button type="button" className="btn !py-1.5 text-[11px]" onClick={onExit}><LogOut size={13} aria-hidden /> Exit drive</button>
          </div>
          <div role="group" aria-label="Indicators" className="flex gap-1.5">
            <button type="button" aria-pressed={ctl.indicator === "left"} aria-label="Left indicator" onClick={() => act.setIndicator("left")} className={`${glass} grid h-8 w-10 place-items-center rounded-lg ${blink("left")}`}><ArrowBigLeft size={18} aria-hidden /></button>
            <button type="button" aria-pressed={hazards} aria-label="Hazard lights" onClick={onHazards} className={`${glass} grid h-8 w-10 place-items-center rounded-lg ${hazards ? "!bg-[#B6534D]" : ""}`}><TriangleAlert size={16} aria-hidden /></button>
            <button type="button" aria-pressed={ctl.indicator === "right"} aria-label="Right indicator" onClick={() => act.setIndicator("right")} className={`${glass} grid h-8 w-10 place-items-center rounded-lg ${blink("right")}`}><ArrowBigRight size={18} aria-hidden /></button>
          </div>
          <div className="hidden md:block"><MiniMap t={t} mode={road ? "city" : track ? "track" : "free"} /></div>
          {extra}
        </div>
      </div>

      <div className="pointer-events-none flex flex-1 flex-col items-center justify-center gap-2">
        {warnings.map((w) => <span key={w.id} role="alert" className="rounded-lg bg-[#B6534D]/90 px-3 py-1 font-mono text-[11px] font-bold tracking-[.14em] text-white">{w.text}</span>)}
        {reversing && <ParkSensor gap={t.rearGap ?? 9} />}
      </div>
      <div className="flex items-end justify-between gap-2">
        {/* Steering */}
        <div className="flex items-end gap-2">
          <div className="flex flex-col items-center gap-1">
            <SteeringWheel value={ctl.wheel} locked={ctl.steerLock} onChange={act.setWheel} />
            <div className="w-16"><LockBtn on={ctl.steerLock} label="Lock steering" onClick={() => act.toggle("steerLock")} /></div>
          </div>
          <div className="hidden flex-col gap-1.5 sm:flex">
            <Hold label="Steer left" onDown={() => act.pedal("steerKey", -1)} onUp={() => act.pedal("steerKey", 0)} className="h-10 w-10"><ArrowBigLeft size={20} aria-hidden /></Hold>
            <Hold label="Steer right" onDown={() => act.pedal("steerKey", 1)} onUp={() => act.pedal("steerKey", 0)} className="h-10 w-10"><ArrowBigRight size={20} aria-hidden /></Hold>
          </div>
        </div>

        {/* Readout + gears */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="rounded-2xl bg-black/55 px-4 py-1.5 text-center text-white" aria-live="off">
            <div className="font-mono text-[28px] leading-none tabular-nums">{String(t.kmh).padStart(3, " ")}</div>
            <div className="mt-1 font-mono text-[10px] tracking-[.14em] text-white/80">KM/H · {t.gear} · {t.steerDeg === 0 ? "0" : `${Math.abs(t.steerDeg)}°${t.steerDeg > 0 ? "R" : "L"}`}</div>
            <div className="mt-0.5 font-mono text-[10px] tracking-[.12em] text-white/70">{road ? `LANE ${t.lane} · ` : ""}{km} KM{auto ? " · AUTO" : ""}{t.offTrack ? " · OFF TRACK" : ""}</div>
            {t.soc !== undefined && (
              <div className="mt-1 flex items-center justify-center gap-2 font-mono text-[10px] tracking-[.1em]">
                <span className="relative h-2 w-16 overflow-hidden rounded bg-white/20" aria-hidden><span className="absolute inset-y-0 left-0" style={{ width: `${t.soc}%`, background: t.soc < 15 ? "#FF3B2E" : "#2BE36A" }} /></span>
                <span className={t.soc < 15 ? "text-[#FF8A7E]" : "text-white/85"}>{Math.round(t.soc)}% · {t.rangeKm ?? 0} KM{t.charging ? " · CHARGING" : ""}</span>
              </div>
            )}
            {track && <div className="mt-0.5 font-mono text-[10px] tracking-[.1em] text-[#F1DEAE]">LAP {t.lap ?? 1} · {fmtLap(t.lapTime ?? 0)} · LAST {fmtLap(t.lastLap ?? 0)} · BEST {fmtLap(t.bestLap ?? 0)}</div>}
          </div>
          <div role="group" aria-label="Gear selector" className="pointer-events-auto flex gap-1 rounded-xl bg-black/55 p-1">
            {(["P", "R", "N", "D", "M"] as Gear[]).map((g) => (
              <button key={g} type="button" aria-pressed={ctl.gear === g} aria-label={{ P: "Park", R: "Reverse", N: "Neutral", D: "Drive", M: "Manual" }[g]} onClick={() => act.setGear(g)}
                className={`h-7 w-7 rounded-md font-mono text-[12px] font-bold ${ctl.gear === g ? "bg-white text-[#20252A]" : "text-white/85 hover:bg-white/15"}`}>{g}</button>
            ))}
            {ctl.gear === "M" && <>
              <button type="button" aria-label="Shift down" onClick={() => act.shift(-1)} className="h-7 w-7 rounded-md font-mono text-[14px] font-bold text-white hover:bg-white/15">−</button>
              <span className="grid h-7 w-6 place-items-center font-mono text-[12px] font-bold text-[#E2B850]">{ctl.manual}</span>
              <button type="button" aria-label="Shift up" onClick={() => act.shift(1)} className="h-7 w-7 rounded-md font-mono text-[14px] font-bold text-white hover:bg-white/15">+</button>
            </>}
          </div>
        </div>

        {/* Pedals + throttle slider */}
        <div className="flex items-end gap-2">
          <label className={`${glass} hidden h-[118px] w-11 flex-col items-center justify-between rounded-2xl py-1.5 text-[9px] font-bold sm:flex`}>
            <span>{Math.round(ctl.slider)}%</span>
            <input type="range" min={0} max={100} step={5} value={ctl.slider} aria-label="Throttle hold (stays where you leave it)"
              onChange={(e) => act.setSlider(Number(e.target.value))}
              className="h-[72px] w-4 accent-[#E2B850] [writing-mode:vertical-lr] [direction:rtl]" />
            <span>HOLD</span>
          </label>
          <div className="flex flex-col gap-1">
            <Hold label="Brake" onDown={() => act.pedal("brake", 1)} onUp={() => act.pedal("brake", 0)} className={`h-12 w-14 text-[11px] font-bold tracking-[.08em] ${ctl.brakeLock ? "!bg-[#B6534D]" : ""}`}>BRAKE</Hold>
            <LockBtn on={ctl.brakeLock} label="Lock brake" onClick={() => act.toggle("brakeLock")} />
          </div>
          <div className="flex flex-col gap-1">
            <Hold label="Accelerate" onDown={() => act.pedal("throttle", 1)} onUp={() => act.pedal("throttle", 0)} className={`h-12 w-14 text-[11px] font-bold tracking-[.08em] ${ctl.goLock ? "!bg-[#2F6B4F]" : ""}`}>GO</Hold>
            <LockBtn on={ctl.goLock} label="Lock accelerator" onClick={() => act.toggle("goLock")} />
          </div>
        </div>
      </div>
    </div>
  );
}
