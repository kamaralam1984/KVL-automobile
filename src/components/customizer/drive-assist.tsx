"use client";

/**
 * Phase 32 driver-assist HUD pieces: a mini-map (city street with traffic and signal
 * states, or the whole race circuit), parking-sensor bars while reversing, and lane-
 * departure / over-speed warnings. Display aids for the simulation only.
 */
import { useMemo } from "react";
import type { DriveTelemetry } from "@/components/customizer/car-scene";
import { JUNCTIONS, ROAD, signalAt, SPEED_LIMIT_KMH } from "@/components/customizer/road";
import { TRACK_PATH } from "@/components/customizer/track";

const SIG = { green: "#2BE36A", yellow: "#FFB21E", red: "#FF3B2E" } as const;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function MiniMap({ t, mode }: { t: DriveTelemetry; mode: "city" | "track" | "free" }) {
  const W = 150, H = 110;
  const trackPath = useMemo(() => {
    const P = TRACK_PATH.pts;
    const xs = P.map((p) => p.x), zs = P.map((p) => p.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const s = Math.min((W - 16) / (maxX - minX), (H - 16) / (maxZ - minZ));
    const map = (x: number, z: number) => [r1(8 + (x - minX) * s), r1(8 + (z - minZ) * s)] as const;
    return { d: "M" + P.map((p) => map(p.x, p.z).join(" ")).join(" L") + " Z", map };
  }, []);
  if (mode === "free" || t.x === undefined || t.z === undefined) return null;

  if (mode === "track") {
    const [cx, cz] = trackPath.map(t.x, t.z);
    return (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="rounded-xl bg-black/55" role="img" aria-label="Track map with your position">
        <path d={trackPath.d} fill="none" stroke="#9A9EA2" strokeWidth="5" strokeLinejoin="round" />
        <path d={trackPath.d} fill="none" stroke="#3A3E42" strokeWidth="3" strokeLinejoin="round" />
        <circle cx={trackPath.map(0, 0)[0]} cy={trackPath.map(0, 0)[1]} r="3" fill="#F2F2F2" />
        <circle cx={cx} cy={cz} r="4.5" fill="#E2B850" stroke="#20252A" strokeWidth="1.5" />
      </svg>
    );
  }

  // City: ±120 m around the car, road along X, north-up = −Z (car's left).
  const span = 120, sx = W / (2 * span), sz = (H - 20) / (2 * ROAD.halfWidth + 6);
  const X = (x: number) => r1(W / 2 + (x - t.x!) * sx), Z = (z: number) => r1(H / 2 + z * sz);
  const near = [-1, 0, 1].flatMap((k) => JUNCTIONS.map((jx, j) => ({ j, x: jx + k * ROAD.PERIOD + Math.round((t.x! - jx) / ROAD.PERIOD) * ROAD.PERIOD })))
    .filter((n) => Math.abs(n.x - t.x!) < span);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="rounded-xl bg-black/55" role="img" aria-label="Street map with traffic and signals">
      <rect x="0" y={Z(-ROAD.halfWidth)} width={W} height={r1(2 * ROAD.halfWidth * sz)} fill="#3A3E42" />
      <line x1="0" x2={W} y1={Z(0)} y2={Z(0)} stroke="#E0C25A" strokeWidth="1" />
      {[-3.5, 3.5].map((z) => <line key={z} x1="0" x2={W} y1={Z(z)} y2={Z(z)} stroke="#AAB0B5" strokeWidth="0.6" strokeDasharray="3 3" />)}
      {near.map((n, i) => (
        <g key={i}>
          <rect x={X(n.x) - 3} y="0" width="6" height={H} fill="#2E3236" opacity="0.8" />
          <circle cx={X(n.x) - 4} cy={Z(-ROAD.halfWidth) - 3} r="2.6" fill={SIG[signalAt(n.j, t.clock ?? 0)]} />
        </g>
      ))}
      {(t.traffic ?? []).map(([x, z], i) => <rect key={i} x={X(x) - 2.6} y={Z(z) - 1.4} width="5.2" height="2.8" rx="1" fill="#C9CCCE" />)}
      <g transform={`translate(${X(t.x)} ${Z(t.z)}) rotate(${r1((-(t.h ?? 0) * 180) / Math.PI)})`}>
        <path d="M5 0 L-4 -3 L-2.5 0 L-4 3 Z" fill="#E2B850" stroke="#20252A" strokeWidth="0.8" />
      </g>
      <text x="6" y={H - 5} fontSize="8" fill="#F1DEAE" fontFamily="DM Mono, monospace">LIMIT {SPEED_LIMIT_KMH}</text>
    </svg>
  );
}

/** Parking-sensor bars while reversing: closer obstacles light more bars, red under 0.6 m. */
export function ParkSensor({ gap }: { gap: number }) {
  const n = gap >= 2.5 ? 0 : gap >= 1.6 ? 1 : gap >= 1.0 ? 2 : gap >= 0.6 ? 3 : 4;
  return (
    <div className="pointer-events-none rounded-xl bg-black/55 px-3 py-2 text-center text-white" aria-live="polite">
      <div className="font-mono text-[9px] tracking-[.14em] text-white/80">PARK SENSOR</div>
      <div className="mt-1 flex items-end justify-center gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => <span key={i} className="w-4 rounded-sm" style={{ height: 6 + i * 4, background: i < n ? (n >= 4 ? "#FF3B2E" : n >= 3 ? "#FFB21E" : "#2BE36A") : "rgba(255,255,255,.18)" }} />)}
      </div>
      <div className="mt-1 font-mono text-[11px]">{gap >= 9 ? "CLEAR" : `${gap.toFixed(1)} m`}</div>
    </div>
  );
}

export type Warning = { id: string; text: string };

/** Lane departure (without indicating, above 30 km/h) and over-speed in the city. */
export function assistWarnings(t: DriveTelemetry, opts: { city: boolean; indicating: boolean }): Warning[] {
  const w: Warning[] = [];
  if (opts.city && !opts.indicating && t.kmh > 30 && Math.abs(t.laneOffset ?? 0) > 1.25) w.push({ id: "lane", text: "LANE DEPARTURE" });
  if (opts.city && t.kmh > SPEED_LIMIT_KMH + 3) w.push({ id: "speed", text: `OVER ${SPEED_LIMIT_KMH} KM/H` });
  return w;
}
