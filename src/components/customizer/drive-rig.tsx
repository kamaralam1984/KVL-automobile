"use client";

/**
 * Phases 22 & 26 test drive (inside the R3F canvas). A deliberately simple kinematic
 * model — throttle, brake/reverse, drag and bicycle-model steering — moves the KVL car.
 * In the City it drives a repeating four-lane street (left-hand traffic) with kerbs and
 * traffic; elsewhere it roams within a radius. Autopilot keeps the lane and the speed
 * and brakes for traffic ahead. Eight cameras: chase, driver, passenger, rear seat,
 * dash cam, bonnet cam, wheel cam and top. A visual simulation only, not vehicle dynamics.
 */
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { CameraControls } from "@react-three/drei";
import * as THREE from "three";
import type { CamMode } from "@/components/customizer/cabin-cams";
import { atCharger, ROAD } from "@/components/customizer/road";
import type { PlayerState, TrafficCar } from "@/components/customizer/traffic";
import { nearestOnTrack, TRACK, TRACK_PATH } from "@/components/customizer/track";

export type Gear = "P" | "R" | "N" | "D" | "M";
/** throttle/brake 0…1, steer −1…1 (right +), gear selector and the manual gear (1–6). */
export type DriveInput = { throttle: number; brake: number; steer: number; gear: Gear; manual: number };
/** Manual-mode top speed (m/s) and pulling power per gear 1–6. */
export const MANUAL_GEARS = { cap: [5.5, 11, 18, 26, 36, 50], pull: [4.8, 4.4, 3.9, 3.3, 2.7, 2.2] };
/** Per-frame values the car model reads: steering, wheel spin, body roll/pitch (rad) and tyre skid 0–1. */
export type DriveLive = { steerDeg: number; wheelSpin: number; roll?: number; pitch?: number; skid?: number; kmh?: number; gear?: string; soc?: number };
export type DriveTelemetry = {
  kmh: number; gear: string; steerDeg: number; auto: boolean; lane: number; distanceM: number;
  lap?: number; lapTime?: number; lastLap?: number; bestLap?: number; offTrack?: boolean; skid?: number;
  /** Phase 32: position/heading, scene clock (for signals), lane offset, gap behind, traffic and bump count. */
  x?: number; z?: number; h?: number; clock?: number; laneOffset?: number; rearGap?: number; traffic?: [number, number][]; bumps?: number;
  /** Phase 34: battery state of charge (%), estimated range (km), charging flag. */
  soc?: number; rangeKm?: number; charging?: boolean;
};

export type DriveConfig = {
  active: boolean;
  cam: CamMode;
  /** Local eye/look for every in-car camera (null for chase). */
  cams: Partial<Record<CamMode, { eye: [number, number, number]; look: [number, number, number] } | null>>;
  road: boolean;
  /** Phase 28: race circuit and wet (rain) grip. */
  track?: boolean;
  wet?: boolean;
  /** Phase 34: battery pack (capacity kWh, regen 0–100 %, drive mode) — energy is simulated. */
  battery?: { capacity: number; regen: number; mode: "Eco" | "Normal" | "Sport" };
  startSoc?: number;
  /** Receives the best-lap ghost recording ([t, x, z, h] × n). */
  ghost?: React.MutableRefObject<number[] | null>;
  bounds: number;
  wheelbase: number;
  wheelR: number;
  half: number;
  auto: boolean;
  autoKmh: number;
  input: React.MutableRefObject<DriveInput>;
  live: React.MutableRefObject<DriveLive>;
  onTelemetry?: (t: DriveTelemetry) => void;
  reducedMotion: boolean;
};

const DEG = Math.PI / 180;
export type SimState = {
  x: number; z: number; h: number; v: number; steer: number; last: number; dist: number;
  /** Phase 28: sim clock, skid amount 0–1, track/lap bookkeeping and ghost recording. */
  time?: number; skid?: number; idx?: number; half?: boolean; lapStart?: number; laps?: number; lastLap?: number; bestLap?: number;
  rec?: number[]; recAt?: number; ghost?: number[] | null; offTrack?: boolean; bumps?: number; bumpCool?: number;
  /** Phase 34: battery state of charge %, recent kWh/km and charging flag. */
  soc?: number; kwhKm?: number; charging?: boolean;
};

/** A fresh simulation state at the start line / origin. */
export const newSim = (z = 0, soc = 80): SimState => ({ soc, kwhKm: 0.16, x: 0, z, h: 0, v: 0, steer: 0, last: 0, dist: 0, time: 0, skid: 0, idx: -1, half: false, lapStart: 0, laps: 0, lastLap: 0, bestLap: 0, rec: [], recAt: 0, ghost: null, offTrack: false });

/**
 * One fixed physics sub-step (pure apart from mutating `s`): autopilot, gears, pedals,
 * steering, kerbs, traffic bumps and road wrapping. Returns the X shift applied when the
 * repeating street wraps (0 otherwise). Exported for unit tests.
 */
export function stepDrive(s: SimState, cfg: Pick<DriveConfig, "auto" | "autoKmh" | "road" | "half" | "wheelbase" | "bounds" | "input"> & { track?: boolean; wet?: boolean; battery?: DriveConfig["battery"] }, cars: TrafficCar[], dt: number): number {
  s.time = (s.time ?? 0) + dt;
  let inp = cfg.input.current;
      if (cfg.auto) {
    // Autopilot: hold the lane centre and heading, cruise, and brake for traffic ahead.
    const laneZ = cfg.road ? ROAD.playerLane : s.z;
    let target = cfg.autoKmh / 3.6;
    if (cfg.road) {
      for (const c of cars) {
        if (Math.abs(c.z - s.z) > 1.7) continue;
        const gap = (c.x - s.x) - c.half - cfg.half;
        if (gap > -1 && gap < 32) target = Math.min(target, Math.max(0, (c.dir > 0 ? c.v : 0) + (gap - 8) * 0.45));
      }
    }
    let steer = Math.max(-1, Math.min(1, -0.42 * (s.z - laneZ) + 1.6 * s.h));
    if (cfg.track) {
      // Follow the circuit's centre line: aim at a point ahead, slow for the bends coming up.
      const P = TRACK_PATH.pts, N = P.length;
      const here = nearestOnTrack(s.x, s.z, s.idx !== undefined && s.idx >= 0 ? s.idx : -1), i0 = here.idx;
      const ds = TRACK_PATH.length / N;
      const ahead = Math.round(Math.max(6, Math.abs(s.v) * 0.55) / ds);
      const look = P[(i0 + ahead) % N];
      const want = Math.atan2(-(look.z - s.z), look.x - s.x);
      let e = want - s.h; e = Math.atan2(Math.sin(e), Math.cos(e));
      steer = Math.max(-1, Math.min(1, -2.2 * e - 0.12 * here.side));
      // Slow for the tightest bend in the next ~75 m (curvature over 12 m windows).
      let maxCurv = 0.002;
      for (let k = 0; k < Math.round(75 / ds); k += 3) {
        const p1 = P[(i0 + k) % N], p2 = P[(i0 + k + Math.round(12 / ds)) % N];
        const d = Math.atan2(p1.tx * p2.tz - p1.tz * p2.tx, p1.tx * p2.tx + p1.tz * p2.tz);
        maxCurv = Math.max(maxCurv, Math.abs(d) / 12);
      }
      target = Math.min(target, Math.sqrt(((cfg.wet ? 5.2 : 8.6) * 0.7) / maxCurv));
    }
    const dv = target - s.v;
    inp = { throttle: dv > 0.2 ? Math.min(1, dv * 0.5) : 0, brake: dv < -0.4 ? Math.min(1, -dv * 0.25) : 0, steer, gear: "D", manual: 1 };
    if (cfg.input.current.brake > 0) inp = { ...inp, throttle: 0, brake: cfg.input.current.brake }; // driver brake overrides
  }
  // Longitudinal: drive force depends on the gear; brakes only ever slow the car.
  // Traction-limited at low speed, power-limited above ~70 km/h (top speed ≈ 135 km/h).
  const pull = (max: number) => Math.min(max, 85 / Math.max(1, Math.abs(s.v)));
  let drive = 0, cap = 52;
  if (inp.gear === "D") drive = inp.throttle * pull(4.5);
  else if (inp.gear === "R") { drive = -inp.throttle * 2.6; cap = 6; }
  else if (inp.gear === "M") {
    const g = Math.min(6, Math.max(1, Math.round(inp.manual))) - 1;
    cap = MANUAL_GEARS.cap[g];
    drive = s.v < cap ? inp.throttle * pull(MANUAL_GEARS.pull[g]) : -0.8; // limiter + engine braking
  }
  // Rolling resistance + aerodynamic drag.
  // Battery: drive modes scale the pull; an empty pack gives no drive at all.
  if (cfg.battery) {
    drive *= cfg.battery.mode === "Eco" ? 0.8 : cfg.battery.mode === "Sport" ? 1.15 : 1;
    if ((s.soc ?? 100) <= 0 && drive * Math.sign(s.v || 1) > 0) drive = 0;
  }
  // Off the racing surface (grass) the car drags and grips less.
  const rolling = s.offTrack ? 2.4 : 0.12;
  let a = drive - (Math.abs(s.v) > 0.05 ? rolling * Math.sign(s.v) : 0) - 0.0016 * s.v * Math.abs(s.v);
  if (inp.gear === "R" && s.v < -cap) a = Math.max(a, 0.8);
  s.v += a * dt;
  const brake = inp.gear === "P" ? 1 : inp.brake;
  if (brake > 0) { const dec = brake * 9 * dt; s.v = Math.abs(s.v) <= dec ? 0 : s.v - Math.sign(s.v) * dec; }
  s.v = Math.max(-cap, Math.min(inp.gear === "M" ? cap + 0.5 : 52, s.v));
  if (cfg.battery) {
    // Simple energy model (1.9 t car): traction power out, regeneration back on braking/coasting.
    const m = 1900, speed = Math.abs(s.v), regenFrac = cfg.battery.regen / 100;
    const out = Math.max(0, drive * Math.sign(s.v || 1)) * m * speed / 0.9 + 600;
    const decel = (brake > 0 ? brake * 9 : inp.throttle === 0 && speed > 1 ? 0.5 : 0) * regenFrac;
    const back = Math.min(60000, decel * m * speed * 0.65);
    const net = out - back;
    s.soc = Math.max(0, Math.min(100, (s.soc ?? 80) - (net * dt) / 3600 / (cfg.battery.capacity * 1000) * 100));
    if (speed > 2) s.kwhKm = (s.kwhKm ?? 0.16) * 0.995 + (net / 1000 / (speed * 3.6)) * 0.005;
    s.charging = false;
    if (cfg.road && speed < 0.3 && atCharger(s.x, s.z) && s.soc < 100) { s.soc = Math.min(100, s.soc + 2 * dt); s.charging = true; }
  }
  if (Math.abs(s.v) < 0.03 && inp.throttle === 0) s.v = 0;
  // Steering: less lock at speed, smoothed like a real rack.
  const maxSteer = 32 / (1 + Math.abs(s.v) / 12);
  s.steer += (inp.steer * maxSteer - s.steer) * Math.min(1, dt * 6);
  // Tyre grip limit: beyond it the car understeers (curvature capped) and the tyres slide.
  let curv = Math.tan(s.steer * DEG) / cfg.wheelbase;
  const grip = (cfg.wet ? 5.2 : 8.6) * (s.offTrack ? 0.55 : 1);
  const lat = s.v * s.v * Math.abs(curv);
  let skid = 0;
  if (lat > grip && Math.abs(s.v) > 2) { skid = Math.min(1, (lat - grip) / grip + 0.3); curv = Math.sign(curv) * grip / (s.v * s.v); }
  if (inp.brake > 0.8 && Math.abs(s.v) > 14) skid = Math.max(skid, cfg.wet ? 0.6 : 0.35);
  s.skid = skid;
  s.h += (-(s.v * curv)) * dt;
  const dx = Math.cos(s.h) * s.v * dt, dz = -Math.sin(s.h) * s.v * dt;
  s.x += dx; s.z += dz; s.dist += Math.hypot(dx, dz);

  if (cfg.road) {
    // Kerbs: bounce back onto the road.
    const lim = ROAD.halfWidth - 0.95;
    if (Math.abs(s.z) > lim) { s.z = Math.sign(s.z) * lim; s.v *= 0.6; s.h *= 0.5; }
    // Bump into traffic: stop short and lose speed.
    for (const c of cars) {
      const ox = c.x - s.x, oz = c.z - s.z;
      if (Math.abs(oz) < 1.85 && Math.abs(ox) < c.half + cfg.half - 0.2) {
        s.x -= Math.sign(ox) * 0.08; s.v *= 0.2;
        if ((s.time ?? 0) > (s.bumpCool ?? 0)) { s.bumps = (s.bumps ?? 0) + 1; s.bumpCool = (s.time ?? 0) + 1.5; }
      }
    }
    // The street repeats every PERIOD metres: wrap position and camera together.
    const H = ROAD.PERIOD / 2;
    if (s.x > H || s.x < -H) {
      const shift = s.x > H ? -ROAD.PERIOD : ROAD.PERIOD;
      s.x += shift;
        return shift;
    }
  } else if (cfg.track) {
    // Race circuit: grass beyond the kerbs, a barrier further out, laps at the start line.
    const n = nearestOnTrack(s.x, s.z, s.idx ?? -1);
    s.offTrack = n.dist > TRACK.halfWidth + TRACK.kerb;
    if (n.dist > TRACK.wall) {
      const p = TRACK_PATH.pts[n.idx], k = TRACK.wall / n.dist;
      s.x = p.x + (s.x - p.x) * k; s.z = p.z + (s.z - p.z) * k; s.v *= 0.5;
      // Glance off the barrier: turn the car to run along it instead of sticking.
      const along = Math.atan2(-p.tz, p.tx);
      const pick = Math.abs(Math.atan2(Math.sin(along - s.h), Math.cos(along - s.h))) < Math.PI / 2 ? along : along + Math.PI;
      s.h += Math.atan2(Math.sin(pick - s.h), Math.cos(pick - s.h)) * 0.5;
    }
    const N = TRACK_PATH.pts.length, prev = s.idx ?? -1;
    if (n.idx > N * 0.4 && n.idx < N * 0.6) s.half = true;
    if (prev > N * 0.9 && n.idx < N * 0.1 && s.v > 0) {
      if (s.half) {
        const lap = s.time - (s.lapStart ?? 0);
        s.lastLap = lap; s.laps = (s.laps ?? 0) + 1;
        if (!s.bestLap || lap < s.bestLap) { s.bestLap = lap; s.ghost = s.rec ? s.rec.slice() : null; }
      }
      s.lapStart = s.time; s.half = false; s.rec = []; s.recAt = s.time;
    }
    s.idx = n.idx;
    // Record the lap at 10 Hz for the ghost car: [t, x, z, h] per sample.
    if (s.rec && s.time - (s.recAt ?? 0) >= 0.1 && s.rec.length < 4 * 3000) {
      s.recAt = s.time; s.rec.push(s.time - (s.lapStart ?? 0), s.x, s.z, s.h);
    }
  } else {
    s.offTrack = false;
    const r = Math.hypot(s.x, s.z);
    if (r > cfg.bounds) { s.x *= cfg.bounds / r; s.z *= cfg.bounds / r; s.v *= 0.4; }
  }
  return 0;
}

const UP = new THREE.Vector3(0, 1, 0);

export function DriveRig({ cfg, player, traffic, children }: {
  cfg: DriveConfig | null;
  player: React.MutableRefObject<PlayerState>;
  traffic: React.MutableRefObject<TrafficCar[]>;
  children: React.ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  const controls = useThree((s) => s.controls) as unknown as CameraControls | null;
  const invalidate = useThree((s) => s.invalidate);
  const sim = useRef<SimState>(newSim());
  const acc = useRef({ v: 0, lat: 0, lon: 0 });
  const startSoc = useRef(80);
  startSoc.current = cfg?.startSoc ?? 80;
  const camPos = useRef(new THREE.Vector3());
  const camTarget = useRef(new THREE.Vector3());
  const active = !!cfg?.active;
  const road = !!cfg?.road;

  useEffect(() => {
    const g = group.current;
    const startZ = active && road ? ROAD.playerLane : 0;
    sim.current = newSim(startZ, startSoc.current);
    acc.current = { v: 0, lat: 0, lon: 0 };
    player.current = { x: 0, z: startZ, h: 0, v: 0, active };
    if (g) { g.position.set(0, 0, startZ); g.rotation.set(0, 0, 0); }
    if (!active) {
      if (controls) controls.enabled = true;
      if (cfg) { cfg.live.current.steerDeg = 0; cfg.live.current.wheelSpin = 0; }
      invalidate();
      return;
    }
    if (controls) controls.enabled = false;
    camPos.current.set(-8, 2.8, startZ);
    camTarget.current.set(0, 0.9, startZ);
    invalidate();
    return () => { if (controls) controls.enabled = true; };
    // cfg identity changes every render; only the active/road flags matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, road, controls, invalidate]);

  useFrame((state, rawDt) => {
    if (!cfg?.active || !group.current) return;
    // Fixed sub-steps keep the simulation in real time even at low frame rates.
    const total = Math.min(0.25, rawDt), steps = Math.max(1, Math.ceil(total / 0.02)), dt = total / steps;
    const s = sim.current, cars = traffic.current;

    for (let i = 0; i < steps; i++) {
      const shift = stepDrive(s, cfg, cars, dt);
      if (shift) { camPos.current.x += shift; camTarget.current.x += shift; }
    }

    group.current.position.set(s.x, 0, s.z);
    group.current.rotation.set(0, s.h, 0);
    player.current = { x: s.x, z: s.z, h: s.h, v: s.v, active: true, lapTime: (s.time ?? 0) - (s.lapStart ?? 0) };
    cfg.live.current.steerDeg = s.steer;
    // Body roll (into the outside of the turn) and pitch (dive on braking, squat on throttle).
    const lonA = total > 0 ? (s.v - acc.current.v) / total : 0;
    const latA = s.v * s.v * Math.tan(s.steer * DEG) / cfg.wheelbase;
    acc.current.v = s.v;
    const k = Math.min(1, total * 5);
    acc.current.lat += (Math.max(-9, Math.min(9, latA)) - acc.current.lat) * k;
    acc.current.lon += (Math.max(-10, Math.min(6, lonA)) - acc.current.lon) * k;
    cfg.live.current.roll = -acc.current.lat * 0.0065;
    cfg.live.current.pitch = acc.current.lon * 0.0045;
    cfg.live.current.skid = s.skid ?? 0;
    cfg.live.current.kmh = Math.abs(s.v) * 3.6;
    cfg.live.current.soc = cfg.battery ? s.soc : undefined;
    cfg.live.current.gear = cfg.auto ? "D" : cfg.input.current.gear === "M" ? `M${cfg.input.current.manual}` : cfg.input.current.gear;
    if (cfg.ghost && s.ghost) { cfg.ghost.current = s.ghost; s.ghost = null; }
    cfg.live.current.wheelSpin = s.v / cfg.wheelR;

    // Cameras
    if (controls) {
      const pos = new THREE.Vector3(s.x, 0, s.z);
      const local = cfg.cams[cfg.cam];
      if (local) {
        const eye = new THREE.Vector3(...local.eye).applyAxisAngle(UP, s.h).add(pos);
        const look = new THREE.Vector3(...local.look).applyAxisAngle(UP, s.h).add(pos);
        void controls.setLookAt(eye.x, eye.y, eye.z, look.x, look.y, look.z, false);
      } else {
        const fwd = new THREE.Vector3(Math.cos(s.h), 0, -Math.sin(s.h));
        const want = pos.clone().add(new THREE.Vector3(0, 2.6, 0)).addScaledVector(fwd, -7.5);
        const k = cfg.reducedMotion ? 1 : 1 - Math.exp(-total * 4);
        camPos.current.lerp(want, k);
        camTarget.current.lerp(pos.clone().add(new THREE.Vector3(0, 0.9, 0)).addScaledVector(fwd, 2), k);
        void controls.setLookAt(camPos.current.x, camPos.current.y, camPos.current.z, camTarget.current.x, camTarget.current.y, camTarget.current.z, false);
      }
    }

    const now = state.clock.elapsedTime;
    if (cfg.onTelemetry && now - s.last > 0.12) {
      s.last = now;
      const lane = cfg.road ? (s.z < -3.5 ? 1 : s.z < 0 ? 2 : s.z < 3.5 ? 3 : 4) : 0;
      const laneZ = ROAD.lanes.reduce((b, l) => (Math.abs(l - s.z) < Math.abs(b - s.z) ? l : b), ROAD.lanes[0] as number);
      // Parking sensor: free distance behind the rear bumper (traffic, kerbs / barriers / bounds).
      const back = new THREE.Vector2(-Math.cos(s.h), Math.sin(s.h)), rear = new THREE.Vector2(s.x, s.z).addScaledVector(back, cfg.half);
      let rearGap = 9;
      for (const c of cars) {
        const rel = new THREE.Vector2(c.x - rear.x, c.z - rear.y), along = rel.dot(back), side = Math.abs(rel.x * back.y - rel.y * back.x);
        if (along > -1 && side < 1.6) rearGap = Math.min(rearGap, Math.max(0, along - c.half));
      }
      if (!cfg.road && !cfg.track) rearGap = Math.min(rearGap, Math.max(0, cfg.bounds - rear.length()));
      if (cfg.road && Math.abs(back.y) > 0.2) rearGap = Math.min(rearGap, Math.max(0, (ROAD.halfWidth - 0.95 - Math.abs(s.z)) / Math.abs(back.y)));
      const gin = cfg.auto ? "D" : cfg.input.current.gear;
      cfg.onTelemetry({ kmh: Math.round(Math.abs(s.v) * 3.6), gear: gin === "M" ? `M${cfg.input.current.manual}` : gin, steerDeg: Math.round(s.steer), auto: cfg.auto, lane, distanceM: Math.round(s.dist),
        lap: (s.laps ?? 0) + 1, lapTime: Math.round(((s.time ?? 0) - (s.lapStart ?? 0)) * 10) / 10, lastLap: s.lastLap, bestLap: s.bestLap, offTrack: s.offTrack, skid: Math.round((s.skid ?? 0) * 10) / 10,
        x: s.x, z: s.z, h: s.h, clock: state.clock.elapsedTime, laneOffset: cfg.road ? s.z - laneZ : 0, rearGap: Math.round(rearGap * 10) / 10,
        soc: s.soc !== undefined && cfg.battery ? Math.round(s.soc * 10) / 10 : undefined, charging: s.charging, rangeKm: cfg.battery && s.soc !== undefined ? Math.round((s.soc / 100) * cfg.battery.capacity / Math.min(0.35, Math.max(0.12, s.kwhKm ?? 0.16))) : undefined,
        traffic: cfg.road ? cars.filter((c) => Math.abs(c.x - s.x) < 140).map((c) => [Math.round(c.x), c.z] as [number, number]) : [], bumps: s.bumps ?? 0 });
    }
    state.invalidate();
  });

  return <group ref={group}>{children}</group>;
}
