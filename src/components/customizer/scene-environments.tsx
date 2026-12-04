"use client";

/**
 * Phase 17 environments: the studio sets plus a city street, an underground garage, a
 * desert road and a showroom. Outdoor scenes follow a time-of-day value (sun height,
 * colour and sky gradient; lit windows and lamps at night). An optional wet surface turns
 * the ground into a glossy reflector. All geometry is procedural and built in.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import type { StudioEnv } from "@/components/customizer/options";
import type { QualitySettings } from "@/lib/graphics-quality";
import { CHARGE_LANE, CHARGERS, JUNCTIONS, redProgress, ROAD, signalAt, SPEED_LIMIT_KMH } from "@/components/customizer/road";
import type { PlayerState } from "@/components/customizer/traffic";
import { TRACK, TRACK_PATH } from "@/components/customizer/track";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: string, b: string, t: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(t)).getHexString();

export type EnvLook = {
  bg: string; skyTop: string; horizon: string; floor: string;
  ambient: number; key: number; keyColor: string; keyHeight: number; mix: number;
  fog: [number, number]; platter: boolean; dome: boolean; night: number; sunElev: number;
};

/** Sun elevation (−1…1) for an hour of the day; sunrise 6:00, noon 12:00, sunset 18:00. */
export const sunElevation = (hour: number) => Math.sin(((hour - 6) / 12) * Math.PI);

/** Look for an environment, darkened and greyed under rain clouds when `rain` is on. */
export function envLook(env: StudioEnv, hour: number, rain = false): EnvLook {
  const e = baseLook(env, hour);
  if (!rain) return e;
  const grey = (c: string, t: number) => mix(c, "#6E747A", t);
  return { ...e, bg: grey(e.bg, 0.6), skyTop: grey(e.skyTop, 0.7), horizon: grey(e.horizon, 0.6), key: e.key * 0.45, ambient: e.ambient * 0.85 + 0.05, keyColor: mix(e.keyColor, "#C9D3DC", 0.6), fog: [e.fog[0] * 0.5, e.fog[1] * 0.55] };
}

function baseLook(env: StudioEnv, hour: number): EnvLook {
  const base = { platter: true, dome: false, night: 0, sunElev: 0.7, fog: [13, 30] as [number, number] };
  switch (env) {
    case "Studio": return { ...base, bg: "#E9E8E4", skyTop: "#E9E8E4", horizon: "#E9E8E4", floor: "#DCDBD6", ambient: 0.35, key: 1.6, keyColor: "#FFFFFF", keyHeight: 8, mix: 0.7 };
    case "Showroom": return { ...base, bg: "#F3F2EE", skyTop: "#F3F2EE", horizon: "#F3F2EE", floor: "#EEEDE9", ambient: 0.45, key: 1.3, keyColor: "#FFF8EE", keyHeight: 9, mix: 1.6, fog: [16, 34] };
    case "Dusk": return { ...base, bg: "#3A404C", skyTop: "#3A404C", horizon: "#3A404C", floor: "#3A3E45", ambient: 0.18, key: 1.2, keyColor: "#FFB070", keyHeight: 4.2, mix: 1.4, night: 0.4 };
    case "Night": return { ...base, bg: "#0C0F12", skyTop: "#0C0F12", horizon: "#0C0F12", floor: "#15181B", ambient: 0.05, key: 0.22, keyColor: "#9DB4D6", keyHeight: 6, mix: 1.8, night: 1 };
    case "Garage": return { ...base, platter: false, bg: "#1C1E1F", skyTop: "#1C1E1F", horizon: "#1C1E1F", floor: "#77797A", ambient: 0.22, key: 0.9, keyColor: "#EAF2F7", keyHeight: 3.1, mix: 1.2, fog: [10, 26], night: 0.6 };
    default: {
      // Outdoor: City or Desert, driven by the sun.
      const e = sunElevation(hour);
      const day = clamp01(e * 3);
      const golden = e > 0 ? 1 - clamp01(e * 2.4) : 0;
      const night = clamp01(-e * 4 + 0.15);
      const desert = env === "Desert", track = env === "Track";
      const dayTop = desert ? "#6F9CCF" : "#7AA4CF", dayHorizon = desert ? "#EED9B2" : "#D9E4EC";
      const skyTop = mix(mix("#060A12", "#3B4D6E", clamp01(e * 4 + 0.6)), dayTop, day);
      const horizon = mix(mix("#121A28", "#F09A5A", golden > 0 ? 1 : clamp01(e * 6 + 1)), mix(dayHorizon, "#F3A866", golden * 0.85), day);
      return {
        platter: false, dome: true, night, sunElev: e,
        bg: horizon, skyTop, horizon,
        floor: desert ? mix("#5E5242", "#CDB48A", 0.25 + day * 0.75) : track ? mix("#1E2A18", "#5E7D45", 0.25 + day * 0.75) : mix("#1B1D1F", "#4A4D50", 0.3 + day * 0.7),
        ambient: lerp(0.06, 0.42, day),
        key: e > 0 ? lerp(0.35, 2.0, day) : 0.18,
        keyColor: e > 0 ? mix("#FFFFFF", "#FF9F5A", golden) : "#9DB4D6",
        keyHeight: e > 0 ? 1.2 + 9 * e : 7,
        mix: desert ? 0.4 : 1.4,
        fog: desert ? [22, 75] : track ? [60, 260] : [30, 150],
      };
    }
  }
}

/* ------------------------------------------------------------------ lighting */

export function SceneLighting({ env, hour, keyLightDeg, q, follow, rain = false }: { env: StudioEnv; hour: number; keyLightDeg: number; q: QualitySettings; follow?: React.MutableRefObject<PlayerState>; rain?: boolean }) {
  const e = envLook(env, hour, rain);
  const a = THREE.MathUtils.degToRad(keyLightDeg);
  const outdoor = e.dome;
  const sunDir = new THREE.Vector3(Math.cos(a), Math.max(0.12, e.keyHeight / 8), Math.sin(a)).normalize();
  // The key light (and its shadow camera) rides along with a driving car.
  const rig = useRef<THREE.Group>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const p = follow?.current;
    if (rig.current) rig.current.position.set(p?.active ? p.x : 0, 0, p?.active ? p.z : 0);
  });
  return (
    <>
      <ambientLight intensity={e.ambient} />
      <group ref={rig}>
      <primitive object={target} />
      <directionalLight
        key={q.shadowMap} target={target}
        position={[Math.cos(a) * 6, e.keyHeight, Math.sin(a) * 6]} intensity={e.key} color={e.keyColor} castShadow
        shadow-mapSize={[q.shadowMap, q.shadowMap]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-7.5} shadow-camera-right={7.5} shadow-camera-top={7.5} shadow-camera-bottom={-7.5} shadow-camera-far={40}
      />
      </group>
      {/* Reflection map built from light panels — no network download. */}
      <Environment key={`${env}-${outdoor ? Math.round(hour * 2) : 0}-${q.envRes}`} resolution={q.envRes}>
        {env === "Studio" && <>
          <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
          <Lightformer form="rect" intensity={1.6} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
          <Lightformer form="rect" intensity={1.6} position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
          <Lightformer form="ring" color="#FFE7C2" intensity={1.2} position={[0, 3, -8]} scale={4} />
          <Lightformer form="rect" color="#C9D3DA" intensity={0.8} position={[0, 1, 8]} scale={[12, 2, 1]} />
        </>}
        {env === "Showroom" && <>
          {[-4, 0, 4].map((x) => <Lightformer key={x} form="ring" intensity={2.4} position={[x, 6, 0]} rotation-x={Math.PI / 2} scale={2.2} />)}
          <Lightformer form="rect" intensity={1.4} position={[0, 2.5, -9]} scale={[20, 4, 1]} />
          <Lightformer form="rect" intensity={1.1} position={[9, 2, 0]} rotation-y={-Math.PI / 2} scale={[14, 3, 1]} />
          <Lightformer form="rect" intensity={1.1} position={[-9, 2, 0]} rotation-y={Math.PI / 2} scale={[14, 3, 1]} />
        </>}
        {env === "Dusk" && <>
          <Lightformer form="rect" color="#FF9A55" intensity={2.4} position={[0, 0.8, -9]} scale={[22, 1.6, 1]} />
          <Lightformer form="rect" color="#6E86B8" intensity={0.9} position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[12, 6, 1]} />
          <Lightformer form="rect" color="#FFC08A" intensity={0.8} position={[8, 1.5, 3]} rotation-y={-Math.PI / 2} scale={[8, 1, 1]} />
        </>}
        {env === "Night" && <>
          {[-6, -2, 2, 6].map((x) => <Lightformer key={x} form="rect" color="#D8E4F2" intensity={1.4} position={[x, 5, 0]} rotation-x={Math.PI / 2} scale={[0.6, 6, 1]} />)}
          <Lightformer form="rect" color="#4E6A8C" intensity={0.5} position={[0, 1.5, 9]} scale={[14, 1, 1]} />
        </>}
        {env === "Garage" && <>
          {[-3, 0, 3].map((z) => <Lightformer key={z} form="rect" color="#EAF4FA" intensity={2.2} position={[0, 3.1, z]} rotation-x={Math.PI / 2} scale={[9, 0.25, 1]} />)}
          <Lightformer form="rect" color="#5A5F63" intensity={0.4} position={[0, 1.2, -10]} scale={[20, 2.4, 1]} />
        </>}
        {outdoor && <>
          <Lightformer form="rect" color={e.skyTop} intensity={0.4 + 1.4 * clamp01(e.sunElev * 3)} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[40, 40, 1]} />
          <Lightformer form="ring" color={e.horizon} intensity={0.8} position={[0, 1.2, 0]} scale={[30, 3, 1]} />
          {e.sunElev > 0 && <Lightformer form="circle" color={e.keyColor} intensity={4} position={sunDir.clone().multiplyScalar(20).toArray()} scale={3} />}
          {e.night > 0.3 && [-10, 10].map((x) => <Lightformer key={x} form="rect" color="#FFC98A" intensity={1.2 * e.night} position={[x, 4, -12]} scale={[6, 5, 1]} />)}
        </>}
      </Environment>
    </>
  );
}

/* ------------------------------------------------------------------ sky + sets */

function SkyDome({ top, horizon }: { top: string; horizon: string }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, horizon: { value: new THREE.Color(horizon) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 horizon; varying vec3 vP; void main(){ float t = clamp(vP.y * 1.6, 0.0, 1.0); gl_FragColor = vec4(mix(horizon, top, pow(t, 0.7)), 1.0); }",
  }), [top, horizon]);
  useEffect(() => () => mat.dispose(), [mat]);
  // The dome travels with the camera so the sky is never left behind on long drives.
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => { if (ref.current) ref.current.position.copy(state.camera.position); });
  return <mesh ref={ref} material={mat} renderOrder={-1} frustumCulled={false}><sphereGeometry args={[500, 32, 16]} /></mesh>;
}

function GroundMaterial({ color, reflect, wet, mixStrength, res }: { color: string; reflect: boolean; wet: boolean; mixStrength: number; res: number }) {
  if (reflect) {
    return (
      <MeshReflectorMaterial
        blur={wet ? [120, 40] : [400, 120]} resolution={res} mixBlur={1} mixStrength={wet ? 3.2 : mixStrength}
        roughness={wet ? 0.18 : 0.75} depthScale={1.1} minDepthThreshold={0.4} maxDepthThreshold={1.4}
        color={wet ? mix(color, "#000000", 0.35) : color} metalness={wet ? 0.6 : 0.4} mirror={0}
      />
    );
  }
  return <meshStandardMaterial color={wet ? mix(color, "#000000", 0.3) : color} roughness={wet ? 0.18 : 0.95} metalness={wet ? 0.35 : 0} />;
}

/** Deterministic pseudo-random numbers so sets look the same every load. */
function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function windowTexture() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#000"; g.fillRect(0, 0, 64, 128);
    const r = rng(7);
    for (let y = 6; y < 128; y += 12) for (let x = 5; x < 64; x += 12) {
      if (r() > 0.45) { g.fillStyle = r() > 0.5 ? "#FFD9A0" : "#FFF1D6"; g.fillRect(x, y, 6, 7); }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

type Inst = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry?: number; color?: string };

/** One instanced mesh for many boxes/shapes (a single draw call). */
function Instances({ items, geometry, material }: { items: Inst[]; geometry: THREE.BufferGeometry; material: THREE.Material }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geometry, material, items.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(it.x, it.y, it.z); o.rotation.set(0, it.ry ?? 0, 0); o.scale.set(it.sx, it.sy, it.sz); o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (it.color) m.setColorAt(i, c.set(it.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }, [items, geometry, material]);
  useEffect(() => () => { mesh.dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}

/** Repeats a layout built for one road period at −P, 0 and +P so wraps are seamless. */
const tile = (one: Inst[]) => [-ROAD.PERIOD, 0, ROAD.PERIOD].flatMap((o) => one.map((it) => ({ ...it, x: it.x + o })));

function CitySet({ night, follow }: { night: number; follow?: React.MutableRefObject<PlayerState> }) {
  const P = ROAD.PERIOD, H = P / 2;
  const tex = useMemo(windowTexture, []);
  const geo = useMemo(() => ({
    box: new THREE.BoxGeometry(1, 1, 1),
    plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    pole: new THREE.CylinderGeometry(0.06, 0.08, 1, 10),
    trunk: new THREE.CylinderGeometry(0.12, 0.16, 1, 8),
    canopy: new THREE.IcosahedronGeometry(1, 1),
  }), []);
  const mat = useMemo(() => ({
    building: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, emissive: "#ffffff", emissiveMap: tex }),
    paintWhite: new THREE.MeshStandardMaterial({ color: "#E4E3DC", roughness: 0.6 }),
    paintYellow: new THREE.MeshStandardMaterial({ color: "#E0C25A", roughness: 0.6 }),
    kerb: new THREE.MeshStandardMaterial({ color: "#A3A5A4", roughness: 0.9 }),
    walk: new THREE.MeshStandardMaterial({ color: "#8E908F", roughness: 0.95 }),
    pole: new THREE.MeshStandardMaterial({ color: "#3B3F42", metalness: 0.6, roughness: 0.4 }),
    lamp: new THREE.MeshStandardMaterial({ color: "#2A2D30", emissive: "#FFD9A0", emissiveIntensity: 0 }),
    trunk: new THREE.MeshStandardMaterial({ color: "#5B4632", roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: "#4E6B45", roughness: 0.95, flatShading: true }),
    asphalt: new THREE.MeshStandardMaterial({ color: "#45484B", roughness: 0.9 }),
  }), [tex]);
  useEffect(() => () => { Object.values(geo).forEach((g) => g.dispose()); Object.values(mat).forEach((m) => m.dispose()); tex.dispose(); }, [geo, mat, tex]);
  useEffect(() => {
    mat.building.emissiveIntensity = night * 1.4;
    mat.lamp.emissiveIntensity = night * 2.6;
    mat.lamp.toneMapped = night < 0.3;
  }, [night, mat]);

  const layout = useMemo(() => {
    const r = rng(42);
    const buildings: Inst[] = [], dashes: Inst[] = [], poles: Inst[] = [], heads: Inst[] = [], trunks: Inst[] = [], canopies: Inst[] = [], zebra: Inst[] = [];
    const palette = ["#6C7074", "#7F8386", "#5B5F62", "#8A8D8F", "#9A8F84", "#6F7A82"];
    for (const side of [-1, 1]) {
      for (let x = -H; x < H;) {
        // Leave the junctions open for the cross streets.
        const jn = JUNCTIONS.find((j) => x > j - 11 && x < j + 11);
        if (jn !== undefined) { x = jn + 11; continue; }
        const w = Math.min(9 + r() * 14, Math.max(4, (JUNCTIONS.find((j) => j - 11 > x) ?? H) - 11 - x + 11)), d = 9 + r() * 10, h = 8 + r() * 34;
        buildings.push({ x: x + w / 2, y: h / 2, z: side * (ROAD.buildingFront + d / 2), sx: w - 1.2, sy: h, sz: d, color: palette[Math.floor(r() * palette.length)] });
        x += w;
      }
      for (let x = -H; x < H; x += 30) {
        if (JUNCTIONS.some((j) => Math.abs(x - j) < 9)) continue;
        poles.push({ x, y: 2.4, z: side * 7.8, sx: 1, sy: 4.8, sz: 1 });
        heads.push({ x, y: 4.8, z: side * 7.3, sx: 0.5, sy: 0.1, sz: 1.0 });
      }
      for (let x = -H + 15; x < H; x += 30) {
        if (JUNCTIONS.some((j) => Math.abs(x - j) < 9)) continue;
        const s = 1.6 + r() * 0.6;
        trunks.push({ x, y: 1.3, z: side * 9.6, sx: 1, sy: 2.6, sz: 1 });
        canopies.push({ x, y: 3.4, z: side * 9.6, sx: s, sy: s * 1.1, sz: s });
      }
    }
    for (let x = -H; x < H; x += 9) for (const z of [-3.5, 3.5]) dashes.push({ x, y: -0.034, z, sx: 3, sy: 1, sz: 0.13 });
    for (let x = -H + 75; x < H; x += 150) for (let z = -6.3; z <= 6.31; z += 1.05) zebra.push({ x, y: -0.033, z, sx: 4, sy: 1, sz: 0.55 });
    // Kerbs and pavements in blocks between junctions; cross streets at each junction.
    const kerbs: Inst[] = [], walks: Inst[] = [], cross: Inst[] = [];
    const edges = [...JUNCTIONS, JUNCTIONS[0] + ROAD.PERIOD];
    for (let i = 0; i < JUNCTIONS.length; i++) {
      const a = edges[i] + 7, b = edges[i + 1] - 7, cx = (a + b) / 2, len = b - a;
      for (const side of [-1, 1]) {
        kerbs.push({ x: cx, y: 0.04, z: side * ROAD.kerb, sx: len, sy: 0.16, sz: 0.3 });
        walks.push({ x: cx, y: 0.02, z: side * (ROAD.sidewalk[0] + ROAD.sidewalk[1]) / 2, sx: len, sy: 0.12, sz: ROAD.sidewalk[1] - ROAD.sidewalk[0] });
      }
      cross.push({ x: JUNCTIONS[i], y: -0.036, z: 0, sx: 13, sy: 1, sz: 90 });
    }
    return { buildings: tile(buildings), dashes: tile(dashes), poles: tile(poles), heads: tile(heads), trunks: tile(trunks), canopies: tile(canopies), zebra: tile(zebra), kerbs: tile(kerbs), walks: tile(walks), cross: tile(cross) };
  }, [H]);

  const L = ROAD.PERIOD * 3;
  return (
    <group>
      <Instances items={layout.buildings} geometry={geo.box} material={mat.building} />
      <Instances items={layout.dashes} geometry={geo.plane} material={mat.paintWhite} />
      <Instances items={layout.zebra} geometry={geo.plane} material={mat.paintWhite} />
      <Instances items={layout.poles} geometry={geo.pole} material={mat.pole} />
      <Instances items={layout.heads} geometry={geo.box} material={mat.lamp} />
      <Instances items={layout.trunks} geometry={geo.trunk} material={mat.trunk} />
      <Instances items={layout.canopies} geometry={geo.canopy} material={mat.leaf} />
      <Instances items={layout.kerbs} geometry={geo.box} material={mat.kerb} />
      <Instances items={layout.walks} geometry={geo.box} material={mat.walk} />
      <Instances items={layout.cross} geometry={geo.plane} material={mat.asphalt} />
      <CityLife night={night} follow={follow} />
      {/* Continuous lines, kerbs and pavements along the whole repeated street */}
      {[-0.12, 0.12].map((z) => <mesh key={z} position={[0, -0.034, z]} material={mat.paintYellow}><boxGeometry args={[L, 0.002, 0.1]} /></mesh>)}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, -0.034, s * 6.85]} material={mat.paintWhite}><boxGeometry args={[L, 0.002, 0.12]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** Ribbon following the circuit centre line between lateral offsets a..b (metres, + = right). */
function ribbon(a: number, b: number, y: number, colorAt?: (i: number) => [number, number, number]) {
  const P = TRACK_PATH.pts, N = P.length, pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const p = P[i % N], rx = -p.tz, rz = p.tx; // right-hand normal
    pos.push(p.x + rx * a, y, p.z + rz * a, p.x + rx * b, y, p.z + rz * b);
    if (colorAt) { const c = colorAt(i); col.push(...c, ...c); }
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } // upward-facing
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (colorAt) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Vertical barrier wall following the circuit at a lateral offset. */
function wall(off: number, h: number) {
  const P = TRACK_PATH.pts, N = P.length, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const p = P[i % N], x = p.x - p.tz * off, z = p.z + p.tx * off;
    pos.push(x, 0, z, x, h, z);
    if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function TrackSet() {
  const W = TRACK.halfWidth, K = TRACK.kerb;
  const geo = useMemo(() => {
    const red: [number, number, number] = [0.72, 0.12, 0.1], white: [number, number, number] = [0.93, 0.93, 0.9];
    const stripe = (i: number) => (Math.floor(i / 2) % 2 ? red : white);
    return {
      asphalt: ribbon(-W, W, -0.03),
      lineL: ribbon(-W + 0.35, -W + 0.5, -0.026), lineR: ribbon(W - 0.5, W - 0.35, -0.026),
      kerbL: ribbon(-W - K, -W, -0.022, stripe), kerbR: ribbon(W, W + K, -0.022, stripe),
      runoff: ribbon(-W - K - 4, -W - K, -0.034), runoffR: ribbon(W + K, W + K + 4, -0.034),
      wallL: wall(-TRACK.wall - 0.6, 0.9), wallR: wall(TRACK.wall + 0.6, 0.9),
    };
  }, [W, K]);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);
  const checker = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 128; c.height = 16;
    const g = c.getContext("2d");
    if (g) for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? "#111" : "#F2F2F2"; g.fillRect(x * 8, y * 8, 8, 8); }
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => checker.dispose(), [checker]);
  const stands = useMemo(() => Array.from({ length: 6 }, (_, i) => i), []);
  return (
    <group>
      <mesh geometry={geo.runoff} receiveShadow><meshStandardMaterial color="#8E8B83" roughness={0.95} /></mesh>
      <mesh geometry={geo.runoffR} receiveShadow><meshStandardMaterial color="#8E8B83" roughness={0.95} /></mesh>
      <mesh geometry={geo.asphalt} receiveShadow><meshStandardMaterial color="#3A3C3F" roughness={0.85} /></mesh>
      <mesh geometry={geo.lineL}><meshStandardMaterial color="#ECEBE5" roughness={0.6} /></mesh>
      <mesh geometry={geo.lineR}><meshStandardMaterial color="#ECEBE5" roughness={0.6} /></mesh>
      <mesh geometry={geo.kerbL} receiveShadow><meshStandardMaterial vertexColors roughness={0.6} /></mesh>
      <mesh geometry={geo.kerbR} receiveShadow><meshStandardMaterial vertexColors roughness={0.6} /></mesh>
      <mesh geometry={geo.wallL}><meshStandardMaterial color="#D9DADB" roughness={0.6} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={geo.wallR}><meshStandardMaterial color="#D9DADB" roughness={0.6} side={THREE.DoubleSide} /></mesh>
      {/* Start / finish line and gantry */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, -0.024, 0]}><planeGeometry args={[2 * W, 1.6]} /><meshStandardMaterial map={checker} roughness={0.6} /></mesh>
      {[-1, 1].map((sd) => <mesh key={sd} position={[-1, 3, sd * (W + 1.5)]}><boxGeometry args={[0.4, 6, 0.4]} /><meshStandardMaterial color="#2B2F33" metalness={0.5} roughness={0.4} /></mesh>)}
      <mesh position={[-1, 6, 0]}><boxGeometry args={[0.6, 0.9, 2 * W + 3.4]} /><meshStandardMaterial color="#20252A" emissive="#E2B850" emissiveIntensity={0.15} /></mesh>
      {/* Grandstands along the main straight */}
      {stands.map((i) => (
        <group key={i} position={[-40 + i * 22, 0, -26]}>
          {[0, 1, 2, 3].map((r) => <mesh key={r} position={[0, 0.6 + r * 0.9, -r * 1.6]} receiveShadow><boxGeometry args={[18, 1.2, 1.6]} /><meshStandardMaterial color={r % 2 ? "#8A8F94" : "#A2A7AB"} roughness={0.8} /></mesh>)}
          <mesh position={[0, 5.4, -4.2]}><boxGeometry args={[19, 0.3, 8]} /><meshStandardMaterial color="#C9A75A" metalness={0.6} roughness={0.35} /></mesh>
        </group>
      ))}
      {/* Cones at the hairpin apexes */}
      {[[188, 70], [182, 92], [-128, 60], [-126, 44], [104, 126]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.35, z]}><coneGeometry args={[0.25, 0.7, 16]} /><meshStandardMaterial color="#F07A1A" roughness={0.6} /></mesh>
      ))}
    </group>
  );
}

/** Falling rain streaks in a box that travels with the camera. */
const RAIN_COUNT = 2600, RAIN_BOX = [36, 18, 36] as const;

function Rain() {
  const { geo, speeds } = useMemo(() => {
    const pos = new Float32Array(RAIN_COUNT * 6), sp = new Float32Array(RAIN_COUNT), r = rng(5);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const x = (r() - 0.5) * RAIN_BOX[0], y = r() * RAIN_BOX[1], z = (r() - 0.5) * RAIN_BOX[2];
      pos.set([x, y, z, x + 0.03, y - 0.45, z], i * 6);
      sp[i] = 14 + r() * 6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo: g, speeds: sp };
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const ref = useRef<THREE.LineSegments>(null);
  useFrame((state, dt) => {
    const a = geo.getAttribute("position") as THREE.BufferAttribute, arr = a.array as Float32Array;
    const d = Math.min(0.05, dt);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const o = i * 6, fall = speeds[i] * d;
      arr[o + 1] -= fall; arr[o + 4] -= fall;
      if (arr[o + 4] < 0) { arr[o + 1] += RAIN_BOX[1]; arr[o + 4] += RAIN_BOX[1]; }
    }
    a.needsUpdate = true;
    if (ref.current) { const c = state.camera.position; ref.current.position.set(c.x, 0, c.z); }
    state.invalidate();
  });
  return (
    <lineSegments ref={ref} geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#C8D2DA" transparent opacity={0.45} />
    </lineSegments>
  );
}

/** Signals, pedestrians, speed-limit signs and (at night) real street-lamp light near the car. */
function CityLife({ night, follow }: { night: number; follow?: React.MutableRefObject<PlayerState> }) {
  const P = ROAD.PERIOD;
  const tiles = useMemo(() => [-1, 0, 1].flatMap((k) => JUNCTIONS.map((jx, j) => ({ j, x: jx + k * P }))), [P]);
  const lampMats = useMemo(() => JUNCTIONS.map(() => ({
    red: new THREE.MeshStandardMaterial({ color: "#3A0A08", emissive: "#FF2A1E", toneMapped: false }),
    yellow: new THREE.MeshStandardMaterial({ color: "#3A2A08", emissive: "#FFB21E", toneMapped: false }),
    green: new THREE.MeshStandardMaterial({ color: "#0A2A12", emissive: "#2BE36A", toneMapped: false }),
  })), []);
  const sign = useMemo(() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#C8261E"; g.lineWidth = 14; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#111111"; g.font = "800 52px Manrope, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(SPEED_LIMIT_KMH), 64, 68);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  useEffect(() => () => { sign.dispose(); lampMats.forEach((m) => Object.values(m).forEach((x) => x.dispose())); }, [sign, lampMats]);
  const walkers = useRef<(THREE.Group | null)[]>([]);
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const SHIRTS = ["#2F5D8C", "#8C2F3A", "#E0B040", "#3F7A4E", "#6B4E8C", "#D9D5CC"];

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    lampMats.forEach((m, j) => {
      const s = signalAt(j, t);
      m.red.emissiveIntensity = s === "red" ? 3 : 0.06;
      m.yellow.emissiveIntensity = s === "yellow" ? 3 : 0.06;
      m.green.emissiveIntensity = s === "green" ? 3 : 0.06;
    });
    const px = follow?.current.active ? follow.current.x : 0;
    tiles.forEach((tl, ti) => {
      const prog = redProgress(tl.j, t);
      for (let w = 0; w < 3; w++) {
        const g = walkers.current[ti * 3 + w];
        if (!g) continue;
        const show = prog >= 0 && Math.abs(tl.x - px) < 160;
        g.visible = show;
        if (!show) continue;
        const dir = w % 2 ? -1 : 1, f = Math.min(1, prog * (1.05 + w * 0.12));
        g.position.set(tl.x - 1.2 + w * 1.1, Math.abs(Math.sin(t * 7 + w)) * 0.04, dir * (-9 + 18 * f));
        g.rotation.y = dir > 0 ? 0 : Math.PI;
      }
    });
    // At night, light the road with the six lamp heads nearest the car (real point lights).
    if (night > 0.3) {
      const base = Math.round(px / 30) * 30;
      lights.current.forEach((l, i) => {
        if (!l) return;
        const x = base + (Math.floor(i / 2) - 1) * 30, z = i % 2 ? 7.3 : -7.3;
        l.position.set(x, 4.6, z);
      });
    }
  });

  return (
    <group>
      {tiles.map((tl, ti) => (
        <group key={ti}>
          {([[1, -7.6], [-1, 7.6]] as const).map(([dir, z]) => (
            <group key={dir} position={[tl.x - dir * 6, 0, z]}>
              <mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.07, 0.09, 4.4, 10]} /><meshStandardMaterial color="#2B2F33" metalness={0.5} roughness={0.4} /></mesh>
              <mesh position={[0, 4.15, -Math.sign(z) * 1.2]}><boxGeometry args={[0.1, 0.1, 2.4]} /><meshStandardMaterial color="#2B2F33" metalness={0.5} roughness={0.4} /></mesh>
              <group position={[-dir * 0.2, 3.9, -Math.sign(z) * 2.3]}>
                <mesh><boxGeometry args={[0.28, 0.95, 0.32]} /><meshStandardMaterial color="#121416" roughness={0.5} /></mesh>
                {(["red", "yellow", "green"] as const).map((c, k) => (
                  <mesh key={c} position={[-dir * 0.15, 0.3 - k * 0.3, 0]} material={lampMats[tl.j][c]}><sphereGeometry args={[0.1, 14, 10]} /></mesh>
                ))}
              </group>
            </group>
          ))}
          {([[1, -7.9], [-1, 7.9]] as const).map(([dir, z]) => (
            <group key={`s${dir}`} position={[tl.x + dir * 18, 0, z]}>
              <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.04, 0.04, 2.4, 8]} /><meshStandardMaterial color="#8E9297" metalness={0.6} roughness={0.4} /></mesh>
              <mesh position={[-dir * 0.03, 2.45, 0]} rotation={[0, dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}><circleGeometry args={[0.36, 32]} /><meshStandardMaterial map={sign} roughness={0.5} /></mesh>
            </group>
          ))}
          {[0, 1, 2].map((w) => (
            <group key={`w${w}`} ref={(g) => { walkers.current[ti * 3 + w] = g; }} visible={false}>
              <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.13, 0.12, 0.9, 10]} /><meshStandardMaterial color="#2B2E33" roughness={0.8} /></mesh>
              <mesh position={[0, 1.18, 0]}><cylinderGeometry args={[0.2, 0.17, 0.6, 12]} /><meshStandardMaterial color={SHIRTS[(ti + w) % SHIRTS.length]} roughness={0.8} /></mesh>
              <mesh position={[0, 1.62, 0]}><sphereGeometry args={[0.13, 14, 10]} /><meshStandardMaterial color="#B88A64" roughness={0.7} /></mesh>
            </group>
          ))}
        </group>
      ))}
      {/* EV charging bays with kiosks (Phase 34) */}
      {[-1, 0, 1].flatMap((k) => CHARGERS.map((cx) => cx + k * P)).map((x) => (
        <group key={`ch${x}`} position={[x, 0, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.032, CHARGE_LANE]}><planeGeometry args={[9, 3]} /><meshStandardMaterial color="#2F7A52" roughness={0.7} /></mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.031, CHARGE_LANE]}><ringGeometry args={[0.55, 0.7, 24]} /><meshBasicMaterial color="#E9F5EC" /></mesh>
          <group position={[0, 0, -8.3]}>
            <mesh position={[0, 0.9, 0]}><boxGeometry args={[0.6, 1.8, 0.45]} /><meshStandardMaterial color="#E7E8E6" metalness={0.3} roughness={0.4} /></mesh>
            <mesh position={[0, 1.35, 0.23]}><planeGeometry args={[0.42, 0.3]} /><meshBasicMaterial color="#2BE36A" toneMapped={false} /></mesh>
            <mesh position={[0, 1.85, 0]}><boxGeometry args={[0.7, 0.12, 0.55]} /><meshStandardMaterial color="#2F7A52" /></mesh>
          </group>
        </group>
      ))}
      {night > 0.3 && Array.from({ length: 6 }, (_, i) => (
        <pointLight key={i} ref={(l) => { lights.current[i] = l; }} color="#FFD9A0" intensity={18 * night} distance={16} decay={1.6} />
      ))}
    </group>
  );
}

function GarageSet() {
  return (
    <group>
      {[-5.5, 5.5].flatMap((x) => [-4.5, 4.5].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 1.6, z]} receiveShadow><boxGeometry args={[0.55, 3.2, 0.55]} /><meshStandardMaterial color="#9C9D9B" roughness={0.9} /></mesh>
      )))}
      <mesh position={[0, 3.3, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#5C5E5E" roughness={0.95} /></mesh>
      {[-3, 0, 3].map((z) => (
        <mesh key={z} position={[0, 3.25, z]}><boxGeometry args={[6, 0.05, 0.16]} /><meshBasicMaterial color="#F2F8FB" toneMapped={false} /></mesh>
      ))}
      {[-3.2, -0.8, 1.6, 4.0].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, -0.036, -3.8]}><planeGeometry args={[0.1, 5]} /><meshStandardMaterial color="#E9E7DF" roughness={0.7} /></mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.036, 3.2]}><planeGeometry args={[30, 0.14]} /><meshStandardMaterial color="#D6B84A" roughness={0.7} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 14, 1.6, 0]}><boxGeometry args={[0.3, 3.2, 40]} /><meshStandardMaterial color="#6E706F" roughness={0.95} /></mesh>
      ))}
      <mesh position={[0, 1.6, -14]}><boxGeometry args={[30, 3.2, 0.3]} /><meshStandardMaterial color="#6E706F" roughness={0.95} /></mesh>
    </group>
  );
}

function DesertSet() {
  const dunes = useMemo(() => {
    const r = rng(11);
    return Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + r() * 0.4, rad = 26 + r() * 18;
      return { x: Math.cos(a) * rad, z: Math.sin(a) * rad, s: 7 + r() * 8, h: 0.18 + r() * 0.18 };
    });
  }, []);
  return (
    <group>
      {/* Desert road through the scene */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.034, 0]} receiveShadow><planeGeometry args={[120, 7]} /><meshStandardMaterial color="#3E3F40" roughness={0.9} /></mesh>
      {Array.from({ length: 20 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-38 + i * 4, -0.03, 0]}><planeGeometry args={[2, 0.12]} /><meshStandardMaterial color="#E8E2CF" roughness={0.6} /></mesh>
      ))}
      {dunes.map((d, i) => (
        <mesh key={i} position={[d.x, -d.s * 0.55, d.z]} scale={[d.s, d.s * d.h * 4, d.s]}><sphereGeometry args={[1, 24, 12]} /><meshStandardMaterial color="#C9AE82" roughness={1} /></mesh>
      ))}
      {[[-55, -30], [48, -42], [10, 60]].map(([x, z], i) => (
        <mesh key={`m${i}`} position={[x, 4, z]}><cylinderGeometry args={[6 + i * 2, 9 + i * 2, 8 + i * 3, 7]} /><meshStandardMaterial color="#B08560" roughness={1} /></mesh>
      ))}
    </group>
  );
}

function ShowroomSet() {
  return (
    <group>
      <mesh position={[0, 4, 0]}><cylinderGeometry args={[13, 13, 8, 64, 1, true, Math.PI * 0.15, Math.PI * 1.7]} /><meshStandardMaterial color="#ECEBE7" roughness={0.9} side={THREE.BackSide} /></mesh>
      {[-4, 0, 4].map((x) => (
        <mesh key={x} position={[x, 6.4, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.1, 0.04, 8, 48]} /><meshBasicMaterial color="#FFFDF6" toneMapped={false} /></mesh>
      ))}
    </group>
  );
}

/** Background, ground and set dressing for the chosen environment. */
export function SceneSet({ env, hour, wet: wetIn, reflections, q, rain = false, follow }: { env: StudioEnv; hour: number; wet: boolean; reflections: boolean; q: QualitySettings; rain?: boolean; follow?: React.MutableRefObject<PlayerState> }) {
  const e = envLook(env, hour, rain);
  const wet = wetIn || rain;
  const reflect = q.reflections && (reflections || wet) && env !== "Desert" && (env !== "Track" || wet);
  const disc = env === "Studio" || env === "Dusk" || env === "Night" || env === "Showroom";
  return (
    <>
      {e.dome ? <SkyDome top={e.skyTop} horizon={e.horizon} /> : <color attach="background" args={[e.bg]} />}
      {rain && <Rain />}
      <fog attach="fog" args={[e.horizon, e.fog[0], e.fog[1]]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.041, 0]} receiveShadow>
        {disc ? <circleGeometry args={[16, 96]} /> : env === "City" ? <planeGeometry args={[ROAD.PERIOD * 3, 320]} /> : env === "Track" ? <planeGeometry args={[700, 700]} /> : <planeGeometry args={[140, 140]} />}
        <GroundMaterial color={e.floor} reflect={reflect} wet={wet && env !== "Desert"} mixStrength={e.mix} res={q.reflectorRes} />
      </mesh>
      {env === "City" && <CitySet night={e.night} follow={follow} />}
      {env === "Garage" && <GarageSet />}
      {env === "Desert" && <DesertSet />}
      {env === "Showroom" && <ShowroomSet />}
      {env === "Track" && <TrackSet />}
    </>
  );
}
