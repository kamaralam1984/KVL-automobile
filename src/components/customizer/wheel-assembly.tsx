"use client";

/**
 * Detailed wheel corner: lathe-turned tyre with tread grooves, rim barrel and lip, three
 * original face designs, brake disc, caliper and lug nuts. The steer group turns about
 * the vertical axis; the spin group rolls about the axle. Disc and caliper do not spin
 * with the rim (the disc does in reality, but it is rotationally symmetric here).
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { RimFinish, Wheel } from "@/components/customizer/options";
/** Design radius of the tyre profile below; other sizes are scaled from it. */
const R = 0.355;

function tyreGeometry() {
  const w = 0.125;
  const prof: [number, number][] = [
    [0.252, -w + 0.01], [0.272, -w + 0.002], [0.305, -w], [0.33, -w + 0.006], [0.345, -w + 0.018], [R - 0.002, -0.09], [R, -0.065],
    [R - 0.006, -0.06], [R - 0.006, -0.048], [R, -0.043], [R, -0.012], [R - 0.006, -0.008], [R - 0.006, 0.008], [R, 0.012],
    [R, 0.043], [R - 0.006, 0.048], [R - 0.006, 0.06], [R, 0.065], [R - 0.002, 0.09], [0.345, w - 0.018], [0.33, w - 0.006], [0.305, w], [0.272, w - 0.002], [0.252, w - 0.01],
  ];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 96);
  g.rotateX(Math.PI / 2);
  return g;
}

/** One spoke lying along +X from hub to rim, extruded towards +Z and tilted for dish. */
function spoke(r0: number, r1: number, w0: number, w1: number, depth: number, dish: number) {
  const s = new THREE.Shape();
  s.moveTo(r0, -w0 / 2);
  s.lineTo(r1, -w1 / 2);
  s.lineTo(r1, w1 / 2);
  s.lineTo(r0, w0 / 2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -depth / 2);
  g.rotateY(dish);
  return g;
}

function faceGeometry(style: Wheel) {
  const parts: THREE.BufferGeometry[] = [];
  if (style === "Aero") {
    // Turbine disc: a solid face with five curved slots.
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.236, 0, Math.PI * 2, false);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const h = new THREE.Path();
      h.absarc(0, 0, 0.205, a, a + 0.62, false);
      h.absarc(0, 0, 0.115, a + 0.5, a - 0.05, true);
      h.closePath();
      s.holes.push(h);
    }
    s.holes.push(new THREE.Path().absarc(0, 0, 0.055, 0, Math.PI * 2, true));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, curveSegments: 28 });
    parts.push(g);
  } else if (style === "Sport") {
    // Five split (Y) spokes — ten slim arms.
    for (let i = 0; i < 5; i++) {
      for (const off of [-0.17, 0.17]) {
        const g = spoke(0.06, 0.238, 0.034, 0.022, 0.03, 0.12);
        g.rotateZ((i / 5) * Math.PI * 2 + off);
        parts.push(g);
      }
    }
  } else {
    // Classic: five broad polished spokes.
    for (let i = 0; i < 5; i++) {
      const g = spoke(0.06, 0.238, 0.07, 0.05, 0.04, 0.16);
      g.rotateZ((i / 5) * Math.PI * 2);
      parts.push(g);
    }
  }
  const merged = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false);
  parts.forEach((p) => p.dispose());
  if (!merged) return new THREE.BufferGeometry();
  // Weld duplicate corners (bevelled extrusions are emitted unindexed): ~6× fewer vertices.
  const welded = mergeVertices(merged, 1e-5);
  merged.dispose();
  return welded;
}

function caliperGeometry() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.222, 0.35, 1.25, false);
  s.absarc(0, 0, 0.148, 1.25, 0.35, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 24 });
  g.translate(0, 0, -0.035);
  return g;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function shared(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

export type WheelProps = {
  x: number;
  z: number;
  /** Tyre outer radius, metres. */
  radius: number;
  style: Wheel;
  rim?: RimFinish;
  paint: string;
  caliper: string;
  /** Steering angle in radians (front wheels only). */
  steer: number;
  /** Rolling speed in rad/s. 0 = still. */
  spin: number;
  /** Test drive: live steering (front wheels) and spin, read every frame. */
  live?: React.MutableRefObject<{ steerDeg: number; wheelSpin: number }> | null;
  front?: boolean;
};

export function WheelAssembly({ x, z, radius, style, rim = "Silver", paint, caliper, steer, spin, live = null, front = false }: WheelProps) {
  const out = z > 0 ? 1 : -1;
  // Geometry is shared by all four wheels (and every car): built once, kept for the session.
  const tyre = shared("tyre", tyreGeometry);
  const face = shared(`face-${style}`, () => faceGeometry(style));
  const cal = shared("caliper", caliperGeometry);

  const spinRef = useRef<THREE.Group>(null);
  const steerRef = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    if (live) {
      if (steerRef.current) steerRef.current.rotation.y = front ? -live.current.steerDeg * (Math.PI / 180) : 0;
      if (spinRef.current) spinRef.current.rotation.z -= live.current.wheelSpin * dt;
      return;
    }
    if (spin !== 0 && spinRef.current) {
      spinRef.current.rotation.z -= spin * dt;
      state.invalidate();
    }
  });

  const silver = style === "Classic" ? "#DADDDD" : style === "Sport" ? "#3A3F43" : "#B4B9BC";
  const faceColor = rim === "Black" ? "#1C1F21" : rim === "Bronze" ? "#8E6C3E" : silver;
  const faceRough = rim === "Black" ? 0.34 : rim === "Bronze" ? 0.22 : style === "Classic" ? 0.12 : style === "Sport" ? 0.38 : 0.26;

  return (
    <group ref={steerRef} position={[x, radius, z]} rotation={[0, steer, 0]} scale={radius / R}>
      {/* Brake disc, hat and caliper (inside the rim). */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -out * 0.015]} castShadow>
        <cylinderGeometry args={[0.19, 0.19, 0.026, 64]} />
        <meshStandardMaterial color="#8E9295" metalness={0.85} roughness={0.32} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, out * 0.002]}>
        <cylinderGeometry args={[0.095, 0.095, 0.03, 40]} />
        <meshStandardMaterial color="#55595C" metalness={0.7} roughness={0.45} />
      </mesh>
      <mesh geometry={cal} position={[0, 0, -out * 0.012]}>
        <meshPhysicalMaterial color={caliper} roughness={0.32} metalness={0.15} clearcoat={0.8} />
      </mesh>

      <group ref={spinRef}>
        <mesh geometry={tyre} castShadow receiveShadow>
          <meshStandardMaterial color="#17191A" roughness={0.9} metalness={0} />
        </mesh>
        {/* Rim barrel and polished outer lip */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.22, 64, 1, true]} />
          <meshStandardMaterial color="#4A4E51" metalness={0.85} roughness={0.38} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0, out * 0.1]}>
          <torusGeometry args={[0.243, 0.009, 12, 96]} />
          <meshStandardMaterial color="#D9DCDD" metalness={1} roughness={0.14} />
        </mesh>
        {/* Spokes / disc face */}
        <mesh geometry={face} position={[0, 0, out * 0.07]} rotation={[0, out > 0 ? 0 : Math.PI, 0]} castShadow>
          <meshPhysicalMaterial color={faceColor} metalness={0.92} roughness={faceRough} clearcoat={0.5} clearcoatRoughness={0.2} />
        </mesh>
        {/* Hub, lug nuts and painted centre cap */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, out * 0.085]}>
          <cylinderGeometry args={[0.068, 0.072, 0.03, 40]} />
          <meshStandardMaterial color="#3B3F42" metalness={0.8} roughness={0.35} />
        </mesh>
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2 + 0.3;
          return (
            <mesh key={i} rotation={[Math.PI / 2, 0, 0]} position={[Math.cos(a) * 0.05, Math.sin(a) * 0.05, out * 0.103]}>
              <cylinderGeometry args={[0.009, 0.009, 0.014, 6]} />
              <meshStandardMaterial color="#C9CCCD" metalness={1} roughness={0.2} />
            </mesh>
          );
        })}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, out * 0.108]}>
          <cylinderGeometry args={[0.03, 0.03, 0.008, 32]} />
          <meshPhysicalMaterial color={paint} metalness={0.5} roughness={0.25} clearcoat={1} />
        </mesh>
      </group>
    </group>
  );
}
