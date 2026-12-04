"use client";

/**
 * Phase 28 race effects: tyre skid marks laid on the ground while the tyres slide, and a
 * translucent "ghost" car replaying the best lap on the circuit.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { BodySpec } from "@/components/customizer/body-specs";
import type { DriveLive } from "@/components/customizer/drive-rig";
import { lightBody, type PlayerState } from "@/components/customizer/traffic";
import { PARKING_BAY, SLALOM_CONES, SLALOM_FINISH, type ChallengeId } from "@/components/customizer/challenges";

const MAX = 1400;

export function SkidMarks({ player, live, spec, active }: {
  player: React.MutableRefObject<PlayerState>; live: React.MutableRefObject<DriveLive> | null; spec: BodySpec; active: boolean;
}) {
  const mesh = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.2, 0.45).rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ color: "#0B0C0D", transparent: true, opacity: 0.55, depthWrite: false });
    const im = new THREE.InstancedMesh(g, m, MAX);
    im.count = 0; im.frustumCulled = false; im.renderOrder = 1;
    return im;
  }, []);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); }, [mesh]);
  const next = useRef(0), last = useRef<THREE.Vector2 | null>(null), filled = useRef(0);
  const o = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => { if (!active) { mesh.count = 0; next.current = 0; filled.current = 0; last.current = null; } }, [active, mesh]);

  useFrame(() => {
    if (!active || !live) return;
    const p = player.current, skid = live.current.skid ?? 0;
    if (skid < 0.25) { last.current = null; return; }
    const here = new THREE.Vector2(p.x, p.z);
    if (last.current && here.distanceTo(last.current) < 0.3) return;
    last.current = here;
    for (const side of [1, -1]) {
      const lx = spec.axleR, lz = side * spec.trackZ;
      const c = Math.cos(p.h), sn = Math.sin(p.h);
      o.position.set(p.x + lx * c + lz * sn, 0.008, p.z - lx * sn + lz * c);
      o.rotation.set(0, p.h + Math.PI / 2, 0);
      o.updateMatrix();
      mesh.setMatrixAt(next.current, o.matrix);
      next.current = (next.current + 1) % MAX;
      filled.current = Math.min(MAX, filled.current + 1);
    }
    mesh.count = filled.current;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

export function GhostCar({ ghost, player, model, active }: {
  ghost: React.MutableRefObject<number[] | null>; player: React.MutableRefObject<PlayerState>; model: BodySpec["id"]; active: boolean;
}) {
  const geo = useMemo(() => lightBody(model), [model]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#9CC6F0", emissive: "#4C86C6", emissiveIntensity: 0.35, transparent: true, opacity: 0.32, depthWrite: false }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = ref.current, g = ghost.current;
    if (!m) return;
    const t = player.current.lapTime ?? 0;
    if (!active || !g || g.length < 8 || t > g[g.length - 4]) { m.visible = false; return; }
    // Binary search the recording for time t and interpolate.
    let lo = 0, hi = g.length / 4 - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (g[mid * 4] <= t) lo = mid; else hi = mid; }
    const a = lo * 4, b = hi * 4, f = Math.min(1, Math.max(0, (t - g[a]) / Math.max(1e-3, g[b] - g[a])));
    let dh = g[b + 3] - g[a + 3]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    m.position.set(g[a + 1] + (g[b + 1] - g[a + 1]) * f, 0, g[a + 2] + (g[b + 2] - g[a + 2]) * f);
    m.rotation.set(0, g[a + 3] + dh * f, 0);
    m.visible = true;
  });
  return <mesh ref={ref} geometry={geo} material={mat} visible={false} />;
}

/** Phase 33 challenge props: the lit parking bay, slalom cones and finish gantry. */
export function ChallengeMarks({ id }: { id: ChallengeId | null }) {
  if (id === "parking") {
    const b = PARKING_BAY;
    return (
      <group position={[b.x, 0, b.z]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}><planeGeometry args={[b.w, b.l]} /><meshBasicMaterial color="#E2B850" transparent opacity={0.22} depthWrite={false} /></mesh>
        {[[0, b.l / 2, b.w, 0.08], [0, -b.l / 2, b.w, 0.08], [b.w / 2, 0, 0.08, b.l], [-b.w / 2, 0, 0.08, b.l]].map(([x, z, w, l], i) => (
          <mesh key={i} position={[x, -0.025, z]}><boxGeometry args={[w, 0.01, l]} /><meshBasicMaterial color="#F2CF6B" toneMapped={false} /></mesh>
        ))}
      </group>
    );
  }
  if (id === "slalom") {
    return (
      <group>
        {SLALOM_CONES.map((c, i) => (
          <group key={i} position={[c.x, 0, c.z]}>
            <mesh position={[0, 0.36, 0]}><coneGeometry args={[0.26, 0.72, 18]} /><meshStandardMaterial color="#F07A1A" roughness={0.6} /></mesh>
            <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.15, 0.17, 0.08, 18]} /><meshStandardMaterial color="#F4F4F0" /></mesh>
          </group>
        ))}
        <group position={[SLALOM_FINISH, 0, 0]}>
          {[-1, 1].map((s) => <mesh key={s} position={[0, 2, s * 4.2]}><boxGeometry args={[0.25, 4, 0.25]} /><meshStandardMaterial color="#2B2F33" /></mesh>)}
          <mesh position={[0, 4.1, 0]}><boxGeometry args={[0.3, 0.6, 8.6]} /><meshStandardMaterial color="#20252A" emissive="#E2B850" emissiveIntensity={0.3} /></mesh>
        </group>
      </group>
    );
  }
  return null;
}
