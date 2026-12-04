"use client";

/**
 * Phase 10 hardware console for the 3D studio. Every control drives the live WebGL
 * scene: camera (orbit / elevation / zoom / presets), lighting (key light, exposure,
 * environment, floor reflections, headlights) and vehicle (steering, doors, ride
 * height, hazards, rolling wheels, turntable). These are visual controls for a
 * concept model only — nothing here connects to a real vehicle.
 */
import { MetalKnob } from "@/components/hardware/metal-knob";
import { Led, Plate, PushKey, ToggleSwitch } from "@/components/hardware/panel-parts";
import { LcdReadout } from "@/components/hardware/meters";
import { OUTDOOR_ENVS, QUALITIES, STUDIO_ENVS, type Quality, type RenderQuality, type StudioEnv, type View } from "@/components/customizer/options";
import { QUALITY_SETTINGS } from "@/lib/graphics-quality";
import { CABIN_CAMS, CAM_LABEL, type CabinCam } from "@/components/customizer/cabin-cams";

export type StudioState = {
  azimuth: number;
  elevation: number;
  distance: number;
  view: View | null;
  keyLightDeg: number;
  exposure: number;
  env: StudioEnv;
  reflections: boolean;
  headlights: boolean;
  steerDeg: number;
  doorDeg: number;
  rideMm: number;
  hazards: boolean;
  brakes: boolean;
  rolling: boolean;
  turntable: boolean;
  /** Phase 16–17: graphics quality, hour of day (outdoor scenes) and wet ground. */
  quality: Quality;
  hour: number;
  wet: boolean;
  /** Phase 26: camera used by the CABIN view. */
  cabinCam: CabinCam;
  /** Phase 28: rain weather. */
  rain: boolean;
};

export const DEFAULT_STUDIO: StudioState = {
  azimuth: 8, elevation: 10, distance: 7.4, view: "Side",
  keyLightDeg: 40, exposure: 0, env: "Studio", reflections: true, headlights: false,
  steerDeg: 0, doorDeg: 0, rideMm: 0, hazards: false, brakes: false, rolling: false, turntable: false,
  quality: "Auto", hour: 12, wet: false, cabinCam: "driver", rain: false,
};

const pad = (n: number, w = 3) => (n < 0 ? "-" : " ") + String(Math.abs(Math.round(n))).padStart(w, "0");

/** Equal-width key caps that fill their grid cell. */
const KEY = "!min-w-0 w-full !px-1 !text-[10px]";

/** A labelled row inside a console group; `bottom` pins the last row to the group's base so rows line up across groups. */
function Row({ label, bottom = false, children }: { label: string; bottom?: boolean; children: React.ReactNode }) {
  return (
    <div className={`border-t border-[#D3D2CC] pt-3 ${bottom ? "mt-auto" : ""}`}>
      <div className="control-label mb-2">{label}</div>
      {children}
    </div>
  );
}

function Group({ code, title, children }: { code: string; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[#D3D2CC] bg-white/35 p-4 shadow-[inset_0_1px_0_#fff]">
      <legend className="px-1.5"><span className="font-mono text-[10px] tracking-[.14em] text-[#5F666B]">{code}</span> <span className="control-label">{title}</span></legend>
      {children}
    </fieldset>
  );
}

/** Wraps controls that only work on KVL body styles; inert (and dimmed) for imported models. */
function VehicleOnly({ on, children, className = "" }: { on: boolean; children: React.ReactNode; className?: string }) {
  return <div inert={!on} className={`${className} ${on ? "" : "opacity-40"}`}>{children}</div>;
}

export function StudioConsole({ state, set, onView, mode, vehicle = true, fps = 0, effectiveQuality = "Medium" }: {
  state: StudioState;
  set: (patch: Partial<StudioState>) => void;
  onView: (v: View) => void;
  mode: "3d" | "2d" | null;
  /** False for imported models: steering, doors, lamps and cabin view need a KVL body. */
  vehicle?: boolean;
  /** Frames rendered in the last second (0 = idle). */
  fps?: number;
  effectiveQuality?: RenderQuality;
}) {
  const cabin = state.view === "Cabin";
  const live = mode === "3d";
  const knob = 84;

  return (
    <Plate code="STU-10" title="Studio control console" status={<div className="flex flex-wrap gap-3"><Led color={live ? "green" : "amber"} on label={live ? "SCENE LINKED" : "3D OFFLINE"} /><Led color="amber" on label="CONCEPT MODEL" /></div>}>
      {!live && mode !== null && <p className="mb-4 text-[12px] text-[#80858A]">3D is unavailable in this browser, so the console has nothing to drive. The 2D illustration still follows paint, wheels and camera presets.</p>}
      <div className="grid gap-4 xl:grid-cols-3">
        <Group code="CAM" title="Camera">
          <div className="grid grid-cols-3 justify-items-center gap-2">
            <MetalKnob label="Orbit" value={state.azimuth} min={-180} max={180} step={1} unit="°" size={knob} defaultValue={8} onChange={(azimuth) => set({ azimuth, view: null })} />
            <MetalKnob label="Elevation" value={state.elevation} min={2} max={85} step={1} unit="°" size={knob} defaultValue={10} variant="black" onChange={(elevation) => set({ elevation, view: null })} />
            <MetalKnob label="Zoom" value={state.distance} min={3.6} max={12} step={0.1} unit="m" size={knob} defaultValue={7.4} scale="leds" onChange={(distance) => set({ distance, view: null })} />
          </div>
          <Row label="View presets">
            <div role="group" aria-label="Camera preset" className="grid grid-cols-5 gap-2">
              {(["Side", "Front", "Rear", "Top", "Cabin"] as View[]).map((v) => (
                <PushKey key={v} tone="light" pressed={state.view === v} lamp={v === "Cabin" ? "blue" : "amber"} onClick={() => onView(v)} disabled={v === "Cabin" && !vehicle} className={KEY}>{v.toUpperCase()}</PushKey>
              ))}
            </div>
          </Row>
          <Row label="Readout" bottom>
            <div className="flex items-center justify-between gap-3">
              <LcdReadout label="AZ · EL" value={cabin ? "CABIN" : `${pad(state.azimuth)}${pad(state.elevation, 2)}`} tone="ice" digits={8} size={18} />
              {cabin && (
                <div role="group" aria-label="Cabin camera" className="grid flex-1 grid-cols-2 gap-2">
                  {CABIN_CAMS.map((c) => (
                    <PushKey key={c} tone="light" pressed={state.cabinCam === c} lamp="blue" onClick={() => set({ cabinCam: c })} className={KEY}>{CAM_LABEL[c].toUpperCase()}</PushKey>
                  ))}
                </div>
              )}
            </div>
            {cabin && <p className="mt-2 text-[11px] text-[#80858A]">Drag inside the 3D view to look around. Turning a camera knob returns to the orbit view.</p>}
          </Row>
        </Group>

        <Group code="LGT" title="Lighting">
          <div className="grid grid-cols-3 justify-items-center gap-2">
            <MetalKnob label="Key light" value={state.keyLightDeg} min={0} max={360} step={5} unit="°" size={knob} defaultValue={40} onChange={(keyLightDeg) => set({ keyLightDeg })} />
            <MetalKnob label="Exposure" value={state.exposure} min={-1.5} max={1.5} step={0.1} unit="EV" size={knob} defaultValue={0} variant="brass" format={(v) => (v > 0 ? "+" : "") + v.toFixed(1)} onChange={(exposure) => set({ exposure })} />
            <div inert={!OUTDOOR_ENVS.includes(state.env)} className={OUTDOOR_ENVS.includes(state.env) ? "" : "opacity-40"}>
              <MetalKnob label="Time of day" value={state.hour} min={0} max={24} step={0.5} unit="h" size={knob} defaultValue={12} variant="brass"
                format={(v) => `${String(Math.floor(v) % 24).padStart(2, "0")}:${v % 1 ? "30" : "00"}`} onChange={(hour) => set({ hour })} />
            </div>
          </div>
          <Row label="Environment">
            <div role="group" aria-label="Environment" className="grid grid-cols-4 gap-2">
              {STUDIO_ENVS.map((e: StudioEnv) => (
                <PushKey key={e} pressed={state.env === e} lamp={e === "Night" || e === "Garage" ? "blue" : e === "Dusk" || e === "Desert" ? "amber" : "white"} onClick={() => set({ env: e })} className={KEY}>{e.toUpperCase()}</PushKey>
              ))}
            </div>
          </Row>
          <Row label="Switches" bottom>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <VehicleOnly on={vehicle}><ToggleSwitch label="Headlights" checked={state.headlights} onChange={(headlights) => set({ headlights })} led="white" onLabel="ON" offLabel="OFF" /></VehicleOnly>
              <ToggleSwitch label="Floor reflection" checked={state.reflections} onChange={(reflections) => set({ reflections })} led="green" onLabel="ON" offLabel="OFF" />
              <ToggleSwitch label="Wet ground" checked={state.wet || state.rain} onChange={(wet) => set({ wet })} led="blue" onLabel="WET" offLabel="DRY" />
              <ToggleSwitch label="Rain" checked={state.rain} onChange={(rain) => set({ rain })} led="blue" onLabel="RAIN" offLabel="CLEAR" />
            </div>
          </Row>
        </Group>

        <Group code="VEH" title="Vehicle">
          <div className="grid grid-cols-3 justify-items-center gap-2">
            <VehicleOnly on={vehicle}><MetalKnob label="Steering" value={state.steerDeg} min={-35} max={35} step={1} unit="°" size={knob} defaultValue={0} variant="black" format={(v) => (v === 0 ? "0" : `${Math.abs(v)}${v > 0 ? "R" : "L"}`)} onChange={(steerDeg) => set({ steerDeg })} /></VehicleOnly>
            <VehicleOnly on={vehicle}><MetalKnob label="Doors" value={state.doorDeg} min={0} max={65} step={1} unit="°" size={knob} defaultValue={0} scale="leds" onChange={(doorDeg) => set({ doorDeg })} /></VehicleOnly>
            <MetalKnob label="Ride height" value={state.rideMm} min={-30} max={30} step={1} unit="mm" size={knob} defaultValue={0} format={(v) => (v > 0 ? "+" : "") + v} onChange={(rideMm) => set({ rideMm })} />
          </div>
          {!vehicle && <p className="text-[11px] text-[#80858A]">Imported model: steering, doors, lamps, rolling wheels and cabin view need a KVL body. Ride height and turntable still work.</p>}
          <Row label="Switches" bottom>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <VehicleOnly on={vehicle}><ToggleSwitch label="Hazards" checked={state.hazards} onChange={(hazards) => set({ hazards })} led="amber" onLabel="ON" offLabel="OFF" /></VehicleOnly>
              <VehicleOnly on={vehicle}><ToggleSwitch label="Brake lights" checked={state.brakes} onChange={(brakes) => set({ brakes })} led="red" onLabel="ON" offLabel="OFF" /></VehicleOnly>
              <VehicleOnly on={vehicle}><ToggleSwitch label="Roll wheels" checked={state.rolling} onChange={(rolling) => set({ rolling })} led="green" onLabel="ROLL" offLabel="STOP" /></VehicleOnly>
              <ToggleSwitch label="Turntable" checked={state.turntable} onChange={(turntable) => set({ turntable })} led="green" onLabel="SPIN" offLabel="HOLD" />
            </div>
          </Row>
        </Group>
      </div>
      <fieldset className="mt-4 min-w-0 rounded-2xl border border-[#D3D2CC] bg-white/35 p-4 shadow-[inset_0_1px_0_#fff]">
        <legend className="px-1.5"><span className="font-mono text-[10px] tracking-[.14em] text-[#5F666B]">GFX</span> <span className="control-label">Graphics quality</span></legend>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div role="group" aria-label="Graphics quality" className="grid w-full max-w-[420px] grid-cols-5 gap-2">
            {QUALITIES.map((qq) => (
              <PushKey key={qq} tone="light" pressed={state.quality === qq} lamp={qq === "Auto" ? "green" : "white"} onClick={() => set({ quality: qq })} className={KEY}>{qq.toUpperCase()}</PushKey>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <LcdReadout label="QUALITY" value={effectiveQuality.toUpperCase()} tone="ice" digits={6} size={16} />
            <LcdReadout label="FPS" value={fps > 0 ? String(fps).padStart(3, " ") : "IDLE"} tone="ice" digits={4} size={16} />
          </div>
        </div>
        <p className="mt-2 text-[11px] text-[#80858A]">{state.quality === "Auto" ? `Auto picked ${effectiveQuality} for this device. ` : ""}{QUALITY_SETTINGS[effectiveQuality].label}. The scene renders only while something moves, so FPS shows IDLE when still.</p>
      </fieldset>
      <p className="mt-4 text-[11px] leading-5 text-[#80858A]">Knobs: drag up/down, scroll or use arrow keys when focused (Shift = fine), double-click to reset. Dragging in the 3D view moves the camera and the Orbit, Elevation and Zoom knobs follow. Visual controls for a concept model — no vehicle is connected.</p>
    </Plate>
  );
}
