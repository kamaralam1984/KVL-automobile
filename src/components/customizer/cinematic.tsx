"use client";

/**
 * Phase 18 cinematic camera and Phase 16 frame-rate meter (inside the R3F canvas).
 * A cue drives the camera along one of four shots for a set duration; the page records
 * the canvas with MediaRecorder while it plays.
 */
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { CameraControls } from "@react-three/drei";
import * as THREE from "three";
import type { CinematicShot } from "@/components/customizer/options";

export type CinematicCue = { shot: CinematicShot; seconds: number; seq: number };

const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Camera pose for a shot at progress u (0…1): azimuth/elevation in degrees, distance in m. */
export function shotPose(shot: CinematicShot, u: number) {
  const e = ease(u);
  switch (shot) {
    case "Low sweep": return { az: lerp(105, -45, e), el: 3 + 2 * Math.sin(u * Math.PI), dist: lerp(6.4, 5.2, e), dy: -0.12 };
    case "Detail pass": return { az: lerp(62, -128, e), el: lerp(12, 16, e), dist: 4.3 + 0.6 * Math.sin(u * Math.PI), dy: 0 };
    case "Top drop": return { az: lerp(0, 95, e), el: lerp(80, 11, e), dist: lerp(10.5, 6.6, e), dy: 0 };
    default: return { az: lerp(-30, 330, u), el: 8 + 6 * Math.sin(u * Math.PI * 2), dist: lerp(8.2, 6.4, e), dy: 0 };
  }
}

export function CinematicRig({ cue, targetY, onDone }: { cue: CinematicCue | null; targetY: number; onDone?: () => void }) {
  const controls = useThree((s) => s.controls) as unknown as CameraControls | null;
  const invalidate = useThree((s) => s.invalidate);
  const start = useRef<number | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!cue) { start.current = null; return; }
    start.current = performance.now();
    if (controls) controls.enabled = false;
    invalidate(); // on-demand canvas: kick off the first frame
    return () => { if (controls) controls.enabled = true; };
  }, [cue, controls, invalidate]);

  useFrame((state) => {
    if (!cue || start.current === null || !controls) return;
    const u = Math.min(1, (performance.now() - start.current) / (cue.seconds * 1000));
    const p = shotPose(cue.shot, u);
    const polar = THREE.MathUtils.degToRad(90 - p.el), az = THREE.MathUtils.degToRad(p.az);
    const ty = targetY + p.dy;
    void controls.setLookAt(
      p.dist * Math.sin(polar) * Math.sin(az), ty + p.dist * Math.cos(polar), p.dist * Math.sin(polar) * Math.cos(az),
      0, ty, 0, false,
    );
    state.invalidate();
    if (u >= 1) { start.current = null; controls.enabled = true; done.current?.(); }
  });
  return null;
}

/** Counts rendered frames each second; 0 means the scene is idle (on-demand rendering). */
export function FpsMeter({ onFps }: { onFps: (fps: number) => void }) {
  const frames = useRef(0);
  const cb = useRef(onFps);
  cb.current = onFps;
  useFrame(() => { frames.current += 1; });
  useEffect(() => {
    const id = window.setInterval(() => { cb.current(frames.current); frames.current = 0; }, 1000);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
