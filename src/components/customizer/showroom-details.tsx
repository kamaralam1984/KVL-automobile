"use client";

/**
 * Phase 12 showroom details that make the KVL bodies read as real cars: number plates,
 * parked wipers, the high-level brake light and a soft occlusion shadow under the body.
 * Plates carry fictional KVL studio text, clearly not a real registration.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import type { BodyKit } from "@/components/customizer/car-geometry";
import { stripGeometry } from "@/components/customizer/car-geometry";

type V3 = [number, number, number];

function upright(normal: V3) {
  const n = new THREE.Vector3(...normal).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const up = n.clone().cross(right).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n));
}

function plateTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 1040; c.height = 220;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#F4F3EE"; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#16191B"; g.lineWidth = 10; g.strokeRect(14, 14, c.width - 28, c.height - 28);
    g.fillStyle = "#16191B";
    g.font = "800 132px Manrope, 'DM Sans', Arial, sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, c.width / 2 + 10, c.height / 2 + 6);
    g.font = "600 22px 'DM Mono', monospace";
    g.fillStyle = "#6B7075";
    g.fillText("STUDIO", 70, c.height - 34);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A 520 × 110 mm plate with a black frame, facing along `normal`. */
export function NumberPlate({ text, position, normal }: { text: string; position: V3; normal: V3 }) {
  const tex = useMemo(() => plateTexture(text), [text]);
  useEffect(() => () => tex.dispose(), [tex]);
  const q = useMemo(() => upright(normal), [normal]);
  return (
    <group position={position} quaternion={q}>
      <RoundedBox args={[0.54, 0.13, 0.012]} radius={0.006} position={[0, 0, -0.004]}>
        <meshStandardMaterial color="#121415" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0, 0.0035]}>
        <planeGeometry args={[0.52, 0.11]} />
        <meshPhysicalMaterial map={tex} roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.2} />
      </mesh>
    </group>
  );
}

/** Two wiper blades parked along the base of the windscreen. */
export function Wipers({ kit, material, active = false }: { kit: BodyKit; material: THREE.Material; active?: boolean }) {
  // Each blade is built relative to its pivot so it can sweep across the screen.
  const blades = useMemo(() => {
    const x0 = kit.spec.cowlX - 0.05;
    const blade = (zFrom: number, zTo: number) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10, z = zFrom + (zTo - zFrom) * t, x = x0 - 0.035 * t;
        pts.push(new THREE.Vector3(x, kit.topY(x, z) + 0.012, z));
      }
      const pivot = pts[0].clone();
      const g = stripGeometry(pts.map((p) => p.clone().sub(pivot)), 0.007, 24);
      return { g, pivot };
    };
    const reach = Math.min(0.62, kit.halfWidthAt(x0, kit.beltAt(x0) + 0.02) * 0.68);
    // Glass normal at the screen base (up and forward), the sweep axis.
    const slope = (kit.topY(x0 + 0.05, 0) - kit.topY(x0 - 0.05, 0)) / 0.1;
    const axis = new THREE.Vector3(-slope, 1, 0).normalize();
    return { list: [blade(-0.08, reach), blade(-reach - 0.06, -0.14)], axis };
  }, [kit]);
  useEffect(() => () => blades.list.forEach((b) => b.g.dispose()), [blades]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const q = useMemo(() => new THREE.Quaternion(), []);
  useFrame((state) => {
    const a = active ? -1.45 * 0.5 * (1 - Math.cos(state.clock.elapsedTime * 2.4)) : 0;
    q.setFromAxisAngle(blades.axis, a);
    refs.current.forEach((g) => { if (g) g.quaternion.copy(q); });
    if (active) state.invalidate();
  });
  return <>{blades.list.map((b, i) => (
    <group key={i} position={b.pivot} ref={(g) => { refs.current[i] = g; }}>
      <mesh geometry={b.g} material={material} castShadow />
    </group>
  ))}</>;
}

/** Centre high-mounted stop lamp at the top of the rear screen. */
export function ThirdBrakeLight({ kit, on }: { kit: BodyKit; on: boolean }) {
  const geo = useMemo(() => {
    const x = kit.spec.backlightTopX - 0.035;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const z = -0.24 + (0.48 * k) / 8;
      pts.push(new THREE.Vector3(x, kit.topY(x, z) + 0.006, z));
    }
    return stripGeometry(pts, 0.007, 16);
  }, [kit]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color="#3A0705" emissive="#FF2A1E" emissiveIntensity={on ? 3.2 : 0.06} toneMapped={!on} />
    </mesh>
  );
}

/** Soft dark footprint under the body (cheap ambient occlusion). */
export function BodyShadow({ length, width }: { length: number; width: number }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    if (g) {
      g.translate(128, 64); g.scale(1, 0.5);
      const r = g.createRadialGradient(0, 0, 20, 0, 0, 128);
      r.addColorStop(0, "rgba(0,0,0,0.9)"); r.addColorStop(0.55, "rgba(0,0,0,0.55)"); r.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = r; g.fillRect(-128, -128, 256, 256);
    }
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} renderOrder={1}>
      <planeGeometry args={[length * 1.08, width * 1.25]} />
      <meshBasicMaterial map={tex} transparent opacity={0.6} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
