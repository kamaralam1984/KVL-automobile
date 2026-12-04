"use client";

/**
 * Phase 26 city traffic: a dozen lighter KVL bodies (sedan, hatch, SUV, van, pickup) in
 * assorted colours driving both carriageways. Each keeps its lane, follows the car ahead
 * (including the player) at a safe gap, and wraps around the repeating street so traffic
 * never runs out. Purely visual; it shares positions so the player car can bump into it.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createBodyKit } from "@/components/customizer/car-geometry";
import { BODY_SPECS, type BodyStyleId } from "@/components/customizer/body-specs";
import { laneDir, nextStopLine, ROAD, signalAt } from "@/components/customizer/road";

export type TrafficCar = { x: number; z: number; v: number; dir: 1 | -1; half: number; target: number; lane: number };
export type PlayerState = { x: number; z: number; h: number; v: number; active: boolean; lapTime?: number };

const TYPES: BodyStyleId[] = ["sedan", "hatch", "suv", "van", "pickup", "sedan", "hatch", "suv"];
const COLORS = ["#E9E8E1", "#25292B", "#62696D", "#263C52", "#873F3D", "#B8B5A9", "#40584C", "#C9C2B2", "#5A6B7A", "#7A2E2A", "#D7D5CF", "#2F3437"];

/** Light (low-detail) bodies are built once per style and shared by every car of that style. */
const bodyCache = new Map<BodyStyleId, THREE.BufferGeometry>();
export function lightBody(id: BodyStyleId) {
  let g = bodyCache.get(id);
  if (!g) {
    const built = createBodyKit(BODY_SPECS[id]).buildBody(0.3);
    g = built.body;
    // Fold the doors into the body (traffic doors never open). Door groups use material
    // slots 0 (paint) and 1 (glass), the same slots as the body.
    const parts = [built.body, ...built.doors.map((d) => d.geometry)];
    const total = parts.reduce((n, x) => n + (x.index?.count ?? 0), 0);
    const merged = new Uint32Array(total);
    const groups: { start: number; count: number; mat: number }[] = [];
    let at = 0;
    for (const x of parts) {
      merged.set(x.index!.array as ArrayLike<number>, at);
      x.groups.forEach((gr) => groups.push({ start: at + gr.start, count: gr.count, mat: gr.materialIndex ?? 0 }));
      at += x.index!.count;
    }
    g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(built.body.attributes)) g.setAttribute(name, attr);
    g.setIndex(new THREE.BufferAttribute(merged, 1));
    groups.forEach((gr) => g!.addGroup(gr.start, gr.count, gr.mat));
    g.computeBoundingSphere();
    built.doors.forEach((d) => d.geometry.dispose());
    built.body.dispose();
    built.cabin.dispose();
    bodyCache.set(id, g);
  }
  return g;
}

export function Traffic({ player, out, reducedMotion }: {
  player: React.MutableRefObject<PlayerState>;
  out: React.MutableRefObject<TrafficCar[]>;
  reducedMotion: boolean;
}) {
  const cars = useMemo(() => {
    const list: (TrafficCar & { type: BodyStyleId; color: string })[] = [];
    const lanes = ROAD.lanes;
    for (let i = 0; i < 12; i++) {
      const z = lanes[i % 4], dir = laneDir(z) as 1 | -1, type = TYPES[i % TYPES.length];
      const cruise = (z === -5.25 || z === 5.25 ? 9 : 12.5) + (i % 3) * 1.6;
      list.push({ x: -260 + ((i * 47) % 520) + (i % 4) * 11, z: Math.abs(z) < 3.5 && !player.current.active ? Math.sign(z) * 5.25 : z, lane: z, v: cruise, dir, half: BODY_SPECS[type].half, target: cruise, type, color: COLORS[i % COLORS.length] });
    }
    return list;
    // Built once; the parked-car lane choice only matters for the first frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  out.current = cars;

  const shared = useMemo(() => ({
    glass: new THREE.MeshPhysicalMaterial({ color: "#0B1115", roughness: 0.05, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.86 }),
    black: new THREE.MeshStandardMaterial({ color: "#0F1112", roughness: 0.3 }),
    satin: new THREE.MeshStandardMaterial({ color: "#16191A", roughness: 0.62 }),
    tyre: new THREE.MeshStandardMaterial({ color: "#151718", roughness: 0.9 }),
    hub: new THREE.MeshStandardMaterial({ color: "#A9AEB1", metalness: 0.9, roughness: 0.3 }),
    head: new THREE.MeshStandardMaterial({ color: "#FFFFFF", emissive: "#FFF4E2", emissiveIntensity: 1.6, toneMapped: false }),
    tail: new THREE.MeshStandardMaterial({ color: "#5A0D09", emissive: "#FF3B2E", emissiveIntensity: 1.5, toneMapped: false }),
    wheel: new THREE.CylinderGeometry(1, 1, 0.24, 24).rotateX(Math.PI / 2),
    disc: new THREE.CylinderGeometry(0.62, 0.62, 0.25, 16).rotateX(Math.PI / 2),
  }), []);
  const paints = useMemo(() => cars.map((c) => new THREE.MeshPhysicalMaterial({ color: c.color, metalness: 0.5, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 })), [cars]);
  const slots = useMemo(() => paints.map((p) => [p, shared.glass, shared.black, shared.satin, p]), [paints, shared]);
  useEffect(() => () => {
    paints.forEach((p) => p.dispose());
    Object.values(shared).forEach((x) => x.dispose());
  }, [paints, shared]);

  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((state, rawDt) => {
    const dt = Math.min(0.1, rawDt);
    const p = player.current;
    for (const c of cars) {
      // While the showroom car stands parked in the middle of the street, inner-lane
      // traffic uses the outer lanes; during a drive everyone keeps their own lane.
      const wantZ = !p.active && Math.abs(c.lane) < 3.5 ? Math.sign(c.lane) * 5.25 : c.lane;
      if (c.z !== wantZ) c.z += Math.sign(wantZ - c.z) * Math.min(Math.abs(wantZ - c.z), 1.2 * dt);
      // Gap to the nearest vehicle ahead in this lane (traffic and the player).
      let gap = Infinity, leadV = c.target;
      for (const o of cars) {
        if (o === c || Math.abs(o.z - c.z) > 1.2) continue;
        const d = (o.x - c.x) * c.dir - o.half - c.half;
        if (d > -0.5 && d < gap) { gap = d; leadV = Math.max(0, o.v); }
      }
      if (p.active && Math.abs(p.z - c.z) < 1.6) {
        const d = (p.x - c.x) * c.dir - 2.4 - c.half;
        if (d > -0.5 && d < gap) { gap = d; leadV = Math.max(0, p.v * c.dir); }
      }
      // Traffic lights: stop at the line on red (and on yellow when there is room to).
      const sl = nextStopLine(c.x, c.dir);
      if (sl.dist < 45) {
        const sig = signalAt(sl.j, state.clock.elapsedTime);
        if (sig === "red" || (sig === "yellow" && sl.dist > 10)) {
          const d = sl.dist - c.half + 5.5;
          if (d < gap) { gap = d; leadV = 0; }
        }
      }
      const want = gap < 26 ? Math.min(c.target, leadV + Math.max(0, gap - 7) * 0.35) : c.target;
      const a = want > c.v ? 2.2 : -6.5;
      c.v = Math.max(0, c.v + Math.sign(want - c.v) * Math.min(Math.abs(want - c.v), Math.abs(a) * dt));
      if (!reducedMotion) c.x += c.dir * c.v * dt;
      // Keep traffic within half a road period of the player (seamless: the street repeats).
      const rel = c.x - p.x, H = ROAD.PERIOD / 2;
      if (rel > H) c.x -= ROAD.PERIOD; else if (rel < -H) c.x += ROAD.PERIOD;
    }
    cars.forEach((c, i) => {
      const g = refs.current[i];
      if (g) {
        g.position.set(c.x, 0, c.z); g.rotation.y = c.dir > 0 ? 0 : Math.PI;
        // Level of detail: cars beyond the fog are not drawn at all.
        g.visible = Math.abs(c.x - p.x) < 150;
      }
    });
    if (!reducedMotion) state.invalidate();
  });

  return (
    <group>
      {cars.map((c, i) => {
        const s = BODY_SPECS[c.type];
        return (
          <group key={i} ref={(g) => { refs.current[i] = g; }}>
            <mesh geometry={lightBody(c.type)} material={slots[i]} castShadow receiveShadow />
            {[[s.axleF, s.trackZ], [s.axleF, -s.trackZ], [s.axleR, s.trackZ], [s.axleR, -s.trackZ]].map(([x, z]) => (
              <group key={`${x}${z}`} position={[x, s.wheelR, z]} scale={[s.wheelR, s.wheelR, 1]}>
                <mesh geometry={shared.wheel} material={shared.tyre} />
                <mesh geometry={shared.disc} material={shared.hub} position={[0, 0, Math.sign(z) * 0.01]} />
              </group>
            ))}
            {[1, -1].map((sd) => (
              <mesh key={`h${sd}`} position={[s.half - 0.12, s.lamps.headPodY, sd * 0.62]} material={shared.head}><boxGeometry args={[0.1, 0.05, 0.34]} /></mesh>
            ))}
            <mesh position={[-s.half + 0.1, s.lamps.tailBarY, 0]} material={shared.tail}><boxGeometry args={[0.08, 0.05, 1.5]} /></mesh>
          </group>
        );
      })}
    </group>
  );
}
