"use client";

/**
 * Phase 26 test-drive controls (page side, no three.js): gear selector (P R N D and
 * manual 1–6), pedals with locks, a latched throttle slider, steering wheel with lock,
 * turn indicators that cancel after the turn, and the keyboard map. Writes the
 * effective input into a ref the 3D drive rig reads every frame.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DriveInput, Gear } from "@/components/customizer/car-scene";

export type Indicator = "left" | "right" | null;
export type DriveControlsState = {
  gear: Gear; manual: number;
  slider: number; goLock: boolean; brakeLock: boolean; steerLock: boolean;
  wheel: number; indicator: Indicator;
};

const INITIAL: DriveControlsState = { gear: "D", manual: 1, slider: 0, goLock: false, brakeLock: false, steerLock: false, wheel: 0, indicator: null };

export function useDriveControls(opts: { enabled: boolean; onExit: () => void; onCam: () => void; onAuto: () => void; onHazards: () => void }) {
  const [st, setSt] = useState<DriveControlsState>(INITIAL);
  const stRef = useRef(st);
  const pedal = useRef({ throttle: 0, brake: 0, steerKey: 0 });
  const lockedSteer = useRef(0);
  const input = useRef<DriveInput>({ throttle: 0, brake: 0, steer: 0, gear: "D", manual: 1 });
  const o = useRef(opts);
  o.current = opts;

  const sync = useCallback(() => {
    const s = stRef.current, p = pedal.current;
    const steer = s.steerLock ? lockedSteer.current : p.steerKey !== 0 ? p.steerKey : s.wheel;
    input.current = {
      throttle: Math.max(p.throttle, s.goLock ? 1 : 0, s.slider / 100),
      brake: s.brakeLock ? 1 : p.brake,
      steer, gear: s.gear, manual: s.manual,
    };
  }, []);

  const patch = useCallback((p: Partial<DriveControlsState>) => {
    const next = { ...stRef.current, ...p };
    if (p.steerLock === true && !stRef.current.steerLock) lockedSteer.current = input.current.steer;
    stRef.current = next; setSt(next); sync();
  }, [sync]);

  const actions = useMemo(() => ({
    pedal: (k: "throttle" | "brake" | "steerKey", v: number) => { pedal.current = { ...pedal.current, [k]: v }; sync(); },
    setGear: (gear: Gear) => patch({ gear }),
    shift: (d: number) => patch({ gear: "M", manual: Math.min(6, Math.max(1, stRef.current.manual + d)) }),
    setManual: (manual: number) => patch({ gear: "M", manual }),
    setSlider: (slider: number) => patch({ slider }),
    toggle: (k: "goLock" | "brakeLock" | "steerLock") => patch({ [k]: !stRef.current[k] } as Partial<DriveControlsState>),
    setWheel: (wheel: number) => patch({ wheel }),
    setIndicator: (indicator: Indicator) => patch({ indicator: stRef.current.indicator === indicator ? null : indicator }),
    reset: () => { pedal.current = { throttle: 0, brake: 0, steerKey: 0 }; stRef.current = INITIAL; setSt(INITIAL); sync(); },
  }), [patch, sync]);


  // Indicators cancel themselves once a turn in their direction has been made and unwound.
  const turned = useRef(false);
  const onSteer = useCallback((steerDeg: number) => {
    const ind = stRef.current.indicator;
    if (!ind) { turned.current = false; return; }
    if ((ind === "right" && steerDeg > 12) || (ind === "left" && steerDeg < -12)) turned.current = true;
    else if (turned.current && Math.abs(steerDeg) < 3) { turned.current = false; patch({ indicator: null }); }
  }, [patch]);

  useEffect(() => {
    if (!opts.enabled) return;
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement | null)?.closest?.("input:not([type=range]), select, textarea, [contenteditable]");
    const held: Record<string, ["throttle" | "brake" | "steerKey", number]> = {
      ArrowUp: ["throttle", 1], KeyW: ["throttle", 1], ArrowDown: ["brake", 1], KeyS: ["brake", 1],
      ArrowLeft: ["steerKey", -1], KeyA: ["steerKey", -1], ArrowRight: ["steerKey", 1], KeyD: ["steerKey", 1],
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.repeat && !held[e.code]) return;
      const h = held[e.code];
      if (h) { e.preventDefault(); actions.pedal(h[0], h[1]); return; }
      const k = e.code;
      if (k === "Escape") o.current.onExit();
      else if (k === "KeyC") o.current.onCam();
      else if (k === "KeyO") o.current.onAuto();
      else if (k === "KeyH") o.current.onHazards();
      else if (k === "KeyP") actions.setGear("P");
      else if (k === "KeyR") actions.setGear("R");
      else if (k === "KeyN") actions.setGear("N");
      else if (k === "KeyF") actions.setGear("D");
      else if (/^Digit[1-6]$/.test(k)) actions.setManual(Number(k.slice(5)));
      else if (k === "Equal" || k === "NumpadAdd") actions.shift(1);
      else if (k === "Minus" || k === "NumpadSubtract") actions.shift(-1);
      else if (k === "KeyQ") actions.setIndicator("left");
      else if (k === "KeyE") actions.setIndicator("right");
      else if (k === "KeyL") actions.toggle("goLock");
      else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      const h = held[e.code];
      if (!h) return;
      if (h[0] === "steerKey") { if (pedal.current.steerKey === h[1]) actions.pedal("steerKey", 0); } else actions.pedal(h[0], 0);
    };
    const blur = () => { pedal.current = { throttle: 0, brake: 0, steerKey: 0 }; sync(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
  }, [opts.enabled, sync, actions]);

  return { st, input, actions, onSteer };
}
