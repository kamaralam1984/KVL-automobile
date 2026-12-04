"use client";

/**
 * KVL-E GT concept model (Phase 9): lofted body with panel gaps, opening doors, glass,
 * interior, full-width LED signatures, grille, diffuser, mirrors and detailed wheels.
 * Pure rendering — every input arrives as a prop.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { Finish, PackageName, RimFinish, Trim, Wheel } from "@/components/customizer/options";
import { WheelAssembly } from "@/components/customizer/wheel-assembly";
import { KvlBadge, LedLettering } from "@/components/customizer/kvl-badge";
import { BodyShadow, NumberPlate, ThirdBrakeLight, Wipers } from "@/components/customizer/showroom-details";
import { DashScreens } from "@/components/customizer/dash-screens";
import { createBodyKit, flakeNormalMap, stripGeometry, type BodyKit } from "@/components/customizer/car-geometry";
import { BODY_SPECS, DOOR_LETTERING, type BodySpec, type BodyStyleId } from "@/components/customizer/body-specs";

export type { Finish } from "@/components/customizer/options";

export type CarModelProps = {
  /** Which original KVL body style to build. */
  model: BodyStyleId;
  paintHex: string;
  finish: Finish;
  wheel: Wheel;
  /** Rim finish (Phase 14). */
  rim?: RimFinish;
  /** Glass tint, 10–90 %. */
  tint?: number;
  /** Cabin ambient LED colour, or null for off. */
  ambient?: string | null;
  trim: Trim;
  packageName: PackageName;
  /** Target door opening, degrees (0 closed). */
  doorDeg: number;
  headlights: boolean;
  /** Brake lamps lit (tail bar bright + high-level stop lamp). */
  braking?: boolean;
  hazards: boolean;
  /** Turn indicator (Phase 26), or null. */
  indicator?: "left" | "right" | null;
  /** Front-wheel steering angle, degrees; positive = right. */
  steerDeg: number;
  rolling: boolean;
  /** Suspension offset in millimetres (negative = lower). */
  rideMm: number;
  reducedMotion: boolean;
  /** Test drive: live steering and wheel spin (bypasses the props above while driving). */
  live?: React.MutableRefObject<{ steerDeg: number; wheelSpin: number; roll?: number; pitch?: number }> | null;
  /** Wipers sweeping (rain). */
  wipe?: boolean;
};

const TRIM: Record<Trim, { seat: string; dash: string; carpet: string }> = {
  Charcoal: { seat: "#2E3336", dash: "#24282A", carpet: "#1D2022" },
  Ivory: { seat: "#D8D0BE", dash: "#3A3E40", carpet: "#4A4640" },
  Saddle: { seat: "#8A5E40", dash: "#2B2724", carpet: "#3A2E26" },
};

function useMaterials(paintHex: string, finish: Finish, roofGlass: boolean, trimCarpet: string) {
  const flakes = useMemo(() => flakeNormalMap(), []);
  const paint = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({ color: paintHex, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.15 });
    if (finish === "Solid") { m.metalness = 0.02; m.roughness = 0.38; }
    if (finish === "Metallic") { m.metalness = 0.62; m.roughness = 0.3; m.normalMap = flakes; m.normalScale.set(0.14, 0.14); }
    if (finish === "Satin") {
      m.metalness = 0.38; m.roughness = 0.42; m.clearcoat = 0.3; m.clearcoatRoughness = 0.45; m.normalMap = flakes; m.normalScale.set(0.06, 0.06);
    }
    if (finish === "Matte") { m.metalness = 0.12; m.roughness = 0.68; m.clearcoat = 0; m.envMapIntensity = 0.7; }
    if (finish === "Pearl") {
      m.metalness = 0.4; m.roughness = 0.26; m.normalMap = flakes; m.normalScale.set(0.1, 0.1);
      m.iridescence = 0.55; m.iridescenceIOR = 1.5; m.iridescenceThicknessRange = [180, 520];
      m.sheen = 0.35; m.sheenColor = new THREE.Color("#FFE6DA");
    }
    return m;
  }, [paintHex, finish, flakes]);
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: "#0B1115", metalness: 0, roughness: 0.04, transparent: true, opacity: 0.64, clearcoat: 1, clearcoatRoughness: 0.02,
    envMapIntensity: 1.8, depthWrite: false,
  }), []);
  const glossBlack = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#0D0F10", metalness: 0.1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }), []);
  const satinBlack = useMemo(() => new THREE.MeshStandardMaterial({ color: "#16191A", metalness: 0.05, roughness: 0.62 }), []);
  const cabin = useMemo(() => new THREE.MeshStandardMaterial({ color: trimCarpet, roughness: 0.9, side: THREE.BackSide }), [trimCarpet]);
  const headliner = useMemo(() => new THREE.MeshStandardMaterial({ color: "#A9A59C", roughness: 0.95, side: THREE.BackSide }), []);
  const cabinSlots = useMemo(() => [cabin, headliner], [cabin, headliner]);
  const hidden = useMemo(() => new THREE.MeshBasicMaterial({ visible: false }), []);
  const doorInner = useMemo(() => new THREE.MeshStandardMaterial({ color: trimCarpet, roughness: 0.85, side: THREE.BackSide }), [trimCarpet]);

  useEffect(() => () => paint.dispose(), [paint]);
  useEffect(() => () => { cabin.dispose(); doorInner.dispose(); }, [cabin, doorInner]);
  useEffect(() => () => headliner.dispose(), [headliner]);
  useEffect(() => () => { glass.dispose(); glossBlack.dispose(); satinBlack.dispose(); flakes.dispose(); hidden.dispose(); }, [glass, glossBlack, satinBlack, flakes, hidden]);

  const bodySlots = useMemo(() => [paint, glass, glossBlack, satinBlack, roofGlass ? glass : paint], [paint, glass, glossBlack, satinBlack, roofGlass]);
  // Inside faces of the shell: opaque everywhere except glass, so nothing shows through the body from within.
  const shellInner = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1A1C1D", roughness: 0.95, side: THREE.BackSide }), []);
  useEffect(() => () => shellInner.dispose(), [shellInner]);
  const bodyInnerSlots = useMemo(() => [shellInner, hidden, shellInner, shellInner, roofGlass ? hidden : shellInner], [shellInner, hidden, roofGlass]);
  const doorSlots = useMemo(() => [paint, glass], [paint, glass]);
  const doorInnerSlots = useMemo(() => [doorInner, hidden], [doorInner, hidden]);
  return { paint, glass, glossBlack, satinBlack, cabinSlots, doorInnerSlots, bodySlots, bodyInnerSlots, doorSlots };
}

/** Eases a value toward a target each frame and keeps rendering until it settles. */
function useEased(target: number, rate: number, instant: boolean) {
  const v = useRef(target);
  useFrame((state, dt) => {
    if (instant) {
      if (v.current !== target) { v.current = target; state.invalidate(); }
      return;
    }
    const d = target - v.current;
    if (Math.abs(d) > 1e-4) {
      v.current += d * Math.min(1, dt * rate);
      state.invalidate();
    } else v.current = target;
  });
  return v;
}

const UP: [number, number, number] = [0, 1, 0];

function Door({ kit, x0, geometry, hinge, side, slots, inner, angleRef, lettering, bright }: {
  kit: BodyKit; x0: number; geometry: THREE.BufferGeometry; hinge: THREE.Vector3; side: 1 | -1; slots: THREE.Material[]; inner: THREE.Material[];
  angleRef: React.MutableRefObject<number>; lettering?: string; bright?: boolean;
}) {
  const pivot = useRef<THREE.Group>(null);
  useFrame(() => { if (pivot.current) pivot.current.rotation.y = THREE.MathUtils.degToRad(angleRef.current) * side; });
  const hx = x0 + 0.34;
  const handleY = kit.beltAt(hx) - 0.085;
  const hz = (kit.halfWidthAt(hx, handleY) + 0.003) * side;
  // Door lettering: centred on the lower door skin, following its tumblehome.
  const text = useMemo(() => {
    if (!lettering) return null;
    const x1 = hinge.x + 0.015, lx = (x0 + x1) / 2 + 0.04;
    const sec = kit.sectionAt(lx), ly = sec.yb + 0.45 * (sec.yc - sec.yb), d = 0.03;
    const dz = kit.halfWidthAt(lx, ly + d) - kit.halfWidthAt(lx, ly - d);
    const n = new THREE.Vector3(0, -dz, 2 * d).normalize().multiply(new THREE.Vector3(1, 1, side));
    const p = new THREE.Vector3(lx, ly, kit.halfWidthAt(lx, ly) * side).addScaledVector(n, 0.005);
    return { p: p.toArray() as [number, number, number], n: n.toArray() as [number, number, number] };
  }, [lettering, kit, x0, hinge, side]);
  return (
    <group position={hinge}>
      <group ref={pivot}>
        <group position={[-hinge.x, -hinge.y, -hinge.z]}>
          <mesh geometry={geometry} material={slots} castShadow receiveShadow />
          <mesh geometry={geometry} material={inner} />
          {lettering && text && <LedLettering text={lettering} h={0.075} position={text.p} normal={text.n} upHint={UP} bright={bright} spill={false} />}
          {/* Flush handle */}
          <mesh position={[hx, handleY, hz]} rotation={[0, 0, 0]}>
            <boxGeometry args={[0.24, 0.022, 0.006]} />
            <meshStandardMaterial color="#C4C8CA" metalness={1} roughness={0.18} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Interior({ trim, steerDeg, spec, kit, ambient, live }: { trim: Trim; steerDeg: number; spec: BodySpec; kit: BodyKit; ambient: string | null; live: React.MutableRefObject<{ steerDeg: number; wheelSpin: number }> | null }) {
  const t = TRIM[trim];
  const { seatY, frontX, rows, dashX, bulkheadX, parcelShelf } = spec.interior;
  const dy = seatY - 0.36;
  const seat = (x: number, z: number, key: string, rear = false) => (
    <group key={key} position={[x, seatY, z]}>
      <RoundedBox args={[0.5, 0.12, 0.5]} radius={0.04} position={[0, 0.06, 0]}><meshStandardMaterial color={t.seat} roughness={0.72} /></RoundedBox>
      <RoundedBox args={[0.12, rear ? 0.5 : 0.62, 0.48]} radius={0.04} position={[-0.25, rear ? 0.32 : 0.38, 0]} rotation={[0, 0, rear ? 0.32 : 0.22]}><meshStandardMaterial color={t.seat} roughness={0.72} /></RoundedBox>
      {!rear && <RoundedBox args={[0.1, 0.16, 0.26]} radius={0.04} position={[-0.38, 0.78, 0]} rotation={[0, 0, 0.2]}><meshStandardMaterial color={t.seat} roughness={0.72} /></RoundedBox>}
      {/* Contrast stitching down the backrest and across the cushion */}
      {[-0.09, 0.09].map((zz) => (
        <mesh key={zz} position={[-0.185, rear ? 0.32 : 0.38, zz]} rotation={[0, 0, rear ? 0.32 : 0.22]}><boxGeometry args={[0.004, rear ? 0.42 : 0.52, 0.006]} /><meshStandardMaterial color="#B8955C" roughness={0.6} /></mesh>
      ))}
      <mesh position={[0.05, 0.121, 0]}><boxGeometry args={[0.36, 0.004, 0.006]} /><meshStandardMaterial color="#B8955C" roughness={0.6} /></mesh>
    </group>
  );
  // Partition widths follow the body so they never poke through the shell.
  const across = (x: number, y: number) => Math.max(0.6, 2 * kit.halfWidthAt(x, y) * 0.88);
  const fwX = dashX + 0.18, bhTop = kit.beltAt(bulkheadX) + 0.02, bhBottom = seatY - 0.06;
  const wheelRef = useRef<THREE.Group>(null);
  useFrame(() => { if (live && wheelRef.current) wheelRef.current.rotation.x = THREE.MathUtils.degToRad(live.current.steerDeg * 14); });
  return (
    <group>
      {/* Firewall, rear bulkhead and (on three-box bodies) a parcel shelf close the cabin off. */}
      <mesh position={[fwX, 0.55 + dy, 0]}><boxGeometry args={[0.03, 0.55, across(fwX, 0.55 + dy)]} /><meshStandardMaterial color={t.carpet} roughness={0.9} /></mesh>
      <mesh position={[bulkheadX, (bhTop + bhBottom) / 2, 0]}><boxGeometry args={[0.03, bhTop - bhBottom, across(bulkheadX, (bhTop + bhBottom) / 2)]} /><meshStandardMaterial color={t.carpet} roughness={0.9} /></mesh>
      {parcelShelf && <mesh position={[bulkheadX - 0.16, kit.beltAt(bulkheadX - 0.16) + 0.02, 0]} rotation={[0, 0, 0.12]}><boxGeometry args={[0.36, 0.02, across(bulkheadX - 0.16, kit.beltAt(bulkheadX - 0.16))]} /><meshStandardMaterial color={t.carpet} roughness={0.9} /></mesh>}
      {seat(frontX, 0.38, "fr")}{seat(frontX, -0.38, "fl")}
      {rows.map((rx, i) => (
        <group key={`row${i}`}>{seat(rx, 0.36, `r${i}r`, true)}{seat(rx, -0.36, `r${i}l`, true)}</group>
      ))}
      {/* Dashboard, floating display and centre console */}
      <RoundedBox args={[0.34, 0.12, across(dashX, 0.8 + dy) - 0.06]} radius={0.05} position={[dashX, 0.8 + dy, 0]}><meshStandardMaterial color={t.dash} roughness={0.6} /></RoundedBox>
      <mesh position={[dashX - 0.16, 0.92 + dy, 0.02]} rotation={[0, 0, 0.25]}>
        <boxGeometry args={[0.015, 0.13, 0.5]} />
        <meshStandardMaterial color="#0A0D10" roughness={0.15} />
      </mesh>
      <DashScreens live={live} centre={{ position: [dashX - 0.16, 0.92 + dy, 0.02], tilt: 0.25, size: [0.48, 0.12] }} cluster={{ position: [dashX - 0.12, 0.93 + dy, 0.38], tilt: 0.2, size: [0.28, 0.085] }} />
      <RoundedBox args={[0.9, 0.16, 0.22]} radius={0.04} position={[frontX + 0.15, 0.48 + dy, 0]}><meshStandardMaterial color={t.dash} roughness={0.55} /></RoundedBox>
      {/* Cabin furniture: cluster, vents, trim strip, gear selector, cup holders, pedals,
          mirror with a hanging charm, sun visors and floor mats. */}
      <mesh position={[dashX - 0.12, 0.93 + dy, 0.38]} rotation={[0, 0, 0.2]}>
        <boxGeometry args={[0.012, 0.09, 0.3]} />
        <meshStandardMaterial color="#07090B" roughness={0.2} />
      </mesh>
      {[0.6, 0.16, -0.16, -0.6].map((z) => (
        <group key={`v${z}`} position={[dashX - 0.173, 0.8 + dy, z]}>
          <mesh><boxGeometry args={[0.012, 0.06, 0.16]} /><meshStandardMaterial color="#C9CCCD" metalness={1} roughness={0.25} /></mesh>
          {[-0.016, 0, 0.016].map((y) => <mesh key={y} position={[-0.004, y, 0]}><boxGeometry args={[0.008, 0.006, 0.14]} /><meshStandardMaterial color="#141618" roughness={0.6} /></mesh>)}
        </group>
      ))}
      <mesh position={[dashX - 0.174, 0.745 + dy, 0]}>
        <boxGeometry args={[0.008, 0.028, across(dashX, 0.75 + dy) - 0.3]} />
        <meshStandardMaterial color={trim === "Charcoal" ? "#9FA4A7" : trim === "Ivory" ? "#8A6A48" : "#5C3F2A"} metalness={trim === "Charcoal" ? 0.9 : 0.05} roughness={trim === "Charcoal" ? 0.3 : 0.45} />
      </mesh>
      <group position={[frontX + 0.42, 0.57 + dy, 0]}>
        <mesh><cylinderGeometry args={[0.035, 0.045, 0.03, 20]} /><meshStandardMaterial color="#1A1C1E" roughness={0.5} /></mesh>
        <mesh position={[0, 0.045, 0]}><cylinderGeometry args={[0.012, 0.012, 0.06, 12]} /><meshStandardMaterial color="#2A2D30" metalness={0.5} roughness={0.4} /></mesh>
        <mesh position={[0, 0.09, 0]}><sphereGeometry args={[0.026, 20, 14]} /><meshStandardMaterial color="#D9DCDD" metalness={1} roughness={0.15} /></mesh>
      </group>
      {[-0.05, 0.05].map((z) => (
        <mesh key={`cup${z}`} position={[frontX + 0.18, 0.562 + dy, z]}><cylinderGeometry args={[0.034, 0.034, 0.006, 20]} /><meshStandardMaterial color="#0C0D0E" roughness={0.8} /></mesh>
      ))}
      {[[0.3, 0.05, 0.07], [0.44, 0.06, 0.05]].map(([z, w, h]) => (
        <mesh key={`ped${z}`} position={[frontX + 0.66, seatY - 0.08, z]} rotation={[0, 0, 0.6]}><boxGeometry args={[0.012, h + 0.05, w]} /><meshStandardMaterial color="#3A3D40" metalness={0.6} roughness={0.4} /></mesh>
      ))}
      {(() => {
        const hx = spec.headerX - 0.09, top = kit.roofAt(hx) - 0.06;
        return (
          <group>
            <mesh position={[hx, top + 0.03, 0]}><cylinderGeometry args={[0.008, 0.008, 0.06, 8]} /><meshStandardMaterial color="#1A1C1E" /></mesh>
            <RoundedBox args={[0.03, 0.065, 0.24]} radius={0.012} position={[hx, top - 0.02, 0]}><meshStandardMaterial color="#141618" roughness={0.4} /></RoundedBox>
            <mesh position={[hx - 0.0155, top - 0.02, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.22, 0.05]} /><meshStandardMaterial color="#9AA2A6" metalness={1} roughness={0.04} /></mesh>
            <mesh position={[hx, top - 0.115, 0.02]}><cylinderGeometry args={[0.0015, 0.0015, 0.13, 4]} /><meshStandardMaterial color="#C9A75A" /></mesh>
            <mesh position={[hx, top - 0.19, 0.02]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.022, 0.006, 10, 24]} /><meshStandardMaterial color="#E2B850" metalness={1} roughness={0.2} emissive="#7A5410" emissiveIntensity={0.3} /></mesh>
            {[0.38, -0.38].map((z) => (
              <mesh key={`vis${z}`} position={[hx - 0.07, kit.roofAt(hx - 0.07) - 0.035, z]} rotation={[0, 0, -0.25]}><boxGeometry args={[0.2, 0.012, 0.32]} /><meshStandardMaterial color="#A9A59C" roughness={0.9} /></mesh>
            ))}
          </group>
        );
      })()}
      {[frontX + 0.38, ...rows.map((r) => r + 0.38)].flatMap((mx, i) => [0.38, -0.38].map((z) => (
        <mesh key={`mat${i}${z}`} position={[mx, kit.floorY(mx) + 0.03, z]}><boxGeometry args={[0.46, 0.008, 0.42]} /><meshStandardMaterial color={i === 0 ? "#111314" : "#151718"} roughness={0.95} /></mesh>
      )))}
      {/* Ambient LED strips along the dash and door cards, with a soft cabin fill light. */}
      {ambient && <>
        <mesh position={[dashX - 0.17, 0.74 + dy, 0]}><boxGeometry args={[0.008, 0.008, across(dashX, 0.8 + dy) - 0.12]} /><meshBasicMaterial color={ambient} toneMapped={false} /></mesh>
        {[1, -1].map((sd) => (
          <mesh key={sd} position={[(frontX + dashX) / 2 - 0.1, 0.66 + dy, sd * (kit.halfWidthAt((frontX + dashX) / 2, 0.66 + dy) * 0.9 - 0.02)]}>
            <boxGeometry args={[0.7, 0.008, 0.008]} /><meshBasicMaterial color={ambient} toneMapped={false} />
          </mesh>
        ))}
        <pointLight position={[frontX + 0.2, seatY + 0.55, 0]} color={ambient} intensity={0.9} distance={2.6} decay={2} />
      </>}
      {/* Steering wheel (right-hand drive), turns with the front wheels at ~14:1 */}
      <group position={[frontX + 0.52, 0.86 + dy, 0.38]} rotation={[0, 0, 0.42]}>
        <group ref={wheelRef} rotation={[THREE.MathUtils.degToRad(steerDeg * 14), 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.17, 0.019, 14, 48]} />
            <meshStandardMaterial color="#1E2224" roughness={0.55} />
          </mesh>
          {/* Three spokes from the hub to the rim (left, right, bottom) */}
          {[Math.PI / 2, -Math.PI / 2, Math.PI].map((a) => (
            <group key={a} rotation={[a, 0, 0]}>
              <mesh position={[0, 0.085, 0]}>
                <boxGeometry args={[0.02, 0.17, 0.035]} />
                <meshStandardMaterial color="#2A2E31" metalness={0.4} roughness={0.4} />
              </mesh>
            </group>
          ))}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.045, 0.045, 0.03, 32]} />
            <meshStandardMaterial color="#1B1E20" roughness={0.5} />
          </mesh>
          {/* Gold KVL badge on the horn pad */}
          <KvlBadge h={0.014} position={[-0.016, 0, 0]} normal={[-1, 0, 0]} spill={false} />
        </group>
      </group>
    </group>
  );
}

/** Driver's eye point for the cabin camera (right-hand drive). */
/** Fictional studio plates, one per body style. */
const PLATE: Record<BodyStyleId, string> = { coupe: "KVL GT 01", sedan: "KVL SD 02", hatch: "KVL HB 03", suv: "KVL SV 04", pickup: "KVL PU 05", van: "KVL VN 06" };

export function cabinEye(spec: BodySpec): [number, number, number] {
  return [spec.interior.frontX - 0.2, spec.interior.seatY + 0.77, 0.38];
}

export function CarModel(props: CarModelProps) {
  const { live = null, wipe = false, indicator = null, model, paintHex, finish, wheel, rim = "Silver", tint = 55, ambient = null, trim, packageName, doorDeg, headlights, braking = false, hazards, steerDeg, rolling, rideMm, reducedMotion } = props;
  const spec = BODY_SPECS[model];
  const kit = useMemo(() => createBodyKit(spec), [spec]);
  const { DIM, acrossEnd, endPatch, endX, halfWidthAt, beltAt, roofAt, archFlare } = kit;
  const L = spec.lamps;
  const built = useMemo(() => kit.buildBody(), [kit]);
  useEffect(() => () => built.dispose(), [built]);
  const t = TRIM[trim];
  const mats = useMaterials(paintHex, finish, packageName === "Luxury", t.carpet);
  // Glass tint: darker glass hides more of the cabin, as on a real car.
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => { mats.glass.opacity = 0.22 + (tint / 100) * 0.68; mats.glass.needsUpdate = true; invalidate(); }, [mats.glass, tint, invalidate]);

  const doorAngle = useEased(doorDeg, 4, reducedMotion);
  const ride = useEased(rideMm / 1000, 6, reducedMotion);
  const bodyRef = useRef<THREE.Group>(null);
  useFrame(() => {
    const b = bodyRef.current;
    if (!b) return;
    b.position.y = ride.current;
    // Test drive: body roll about the length axis and pitch about the width axis.
    b.rotation.x = live?.current.roll ?? 0;
    b.rotation.z = live?.current.pitch ?? 0;
  });

  // Signature lighting geometry, built once along the real surface.
  const parts = useMemo(() => {
    const frontBar = stripGeometry(acrossEnd(L.frontBarY, 0.84, 1, 0.006), 0.009);
    const tailBar = stripGeometry(acrossEnd(L.tailBarY, 0.86, -1, 0.006), 0.012);
    const headPods = [1, -1].map((side) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 16; k++) {
        const z = side * (0.5 + (0.3 * k) / 16), y = L.headPodY + 0.012 * (k / 16);
        pts.push(new THREE.Vector3(endX(y, z, 1) + 0.002, y, z));
      }
      return stripGeometry(pts, 0.022, 32);
    });
    const tailLens = endPatch(L.tailLens[0], L.tailLens[1], -0.86, 0.86, -1, 0.004, 6, 48);
    // Lower intake: a trapezoid, wider at the bottom.
    const intake = endPatch(L.intake[0], L.intake[1], (v) => -(0.7 - 0.16 * v), (v) => 0.7 - 0.16 * v, 1, 0.003, 8, 40);
    const flares = [DIM.axleF, DIM.axleR].flatMap((ax) => ([1, -1] as const).map((side) => archFlare(ax, side)));
    const diffuser = endPatch(L.diffuser[0], L.diffuser[1], -0.7, 0.7, -1, 0.003, 6, 40);
    // Ducktail lip standing proud of the deck edge.
    const spoiler = L.spoilerY === null ? null : stripGeometry(acrossEnd(L.spoilerY, 0.72, -1, 0.03, 24), 0.022, 48);
    // Bright belt trim along the base of the side glass.
    const chrome = [1, -1].map((side) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 24; k++) {
        const x = L.chrome[0] + ((L.chrome[1] - L.chrome[0]) * k) / 24;
        const y = beltAt(x) + 0.03;
        pts.push(new THREE.Vector3(x, y, (halfWidthAt(x, y) + 0.002) * side));
      }
      return stripGeometry(pts, 0.006, 48);
    });
    return { frontBar, tailBar, headPods, tailLens, intake, diffuser, spoiler, chrome, flares };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit]);
  useEffect(() => () => {
    const { headPods, chrome, flares, ...rest } = parts;
    [...headPods, ...chrome, ...flares].forEach((g) => g.dispose());
    Object.values(rest).forEach((g) => g?.dispose());
  }, [parts]);

  const meshTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = "#0E1011"; g.fillRect(0, 0, 64, 64);
      g.strokeStyle = "#3A3F42"; g.lineWidth = 3;
      for (let i = -64; i < 128; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  useEffect(() => () => meshTexture.dispose(), [meshTexture]);

  // Hazard / indicator blink and headlight intensity.
  // Each amber lamp knows its side (+1 right, −1 left): hazards flash both, indicators one.
  const amberMats = useRef<{ m: THREE.MeshStandardMaterial; side: 1 | -1 }[]>([]);
  const blinking = hazards || indicator !== null;
  useFrame((state) => {
    const on = blinking && Math.floor(state.clock.elapsedTime * 2.6) % 2 === 0;
    amberMats.current.forEach(({ m, side }) => {
      const lit = on && (hazards || (indicator === "right" && side === 1) || (indicator === "left" && side === -1));
      m.emissiveIntensity = lit ? 3.2 : 0.05;
    });
    if (blinking) state.invalidate();
  });
  useEffect(() => { if (!blinking) amberMats.current.forEach(({ m }) => { m.emissiveIntensity = 0.05; }); }, [blinking]);
  const addAmber = (side: 1 | -1) => (m: THREE.MeshStandardMaterial | null) => { if (m && !amberMats.current.some((a) => a.m === m)) amberMats.current.push({ m, side }); };

  const caliper = packageName === "Performance" ? "#C3322A" : packageName === "Luxury" ? "#8C7650" : "#5F6467";
  const steer = THREE.MathUtils.degToRad(-steerDeg);
  const spin = rolling && !reducedMotion ? 3.2 : 0;
  const mirrorX = L.mirrorX, mirrorY = beltAt(mirrorX) + 0.075;
  const mirrorBase = halfWidthAt(mirrorX, beltAt(mirrorX) + 0.03);
  const mirrorZ = mirrorBase + 0.13;
  const finY = roofAt(L.finX);

  // Gold LED-lit KVL badges, seated on the nose and tail along the real surface slope.
  const badges = useMemo(() => {
    const seat = (y: number, dir: 1 | -1) => {
      const d = 0.03, dx = endX(y + d, 0, dir) - endX(y - d, 0, dir);
      const n = new THREE.Vector3(dir * 2 * d, -dir * dx, 0).normalize();
      // Sit proud of the curved surface across the badge width.
      const x = dir === 1 ? Math.max(endX(y, 0, dir), endX(y + 0.045, 0, dir), endX(y - 0.045, 0, dir)) : Math.min(endX(y, 0, dir), endX(y + 0.045, 0, dir), endX(y - 0.045, 0, dir));
      return { p: [x + dir * 0.008, y, 0] as [number, number, number], n: n.toArray() as [number, number, number] };
    };
    // Number plates: front on the intake, rear between the tail badge and the diffuser.
    const rearPlateY = Math.min((L.diffuser[1] + L.badgeRearY - 0.06) / 2, L.badgeRearY - 0.125);
    const plateSeat = (y: number, dir: 1 | -1) => {
      const b = seat(y, dir);
      const x = dir === 1 ? Math.max(endX(y, 0.26, 1), endX(y, 0, 1)) : Math.min(endX(y, 0.26, -1), endX(y, 0, -1));
      return { p: [x + dir * 0.012, y, 0] as [number, number, number], n: b.n };
    };
    return {
      front: seat(L.badgeFrontY, 1), rear: seat(L.badgeRearY, -1),
      plateFront: plateSeat((L.intake[0] + L.intake[1]) / 2, 1), plateRear: plateSeat(rearPlateY, -1),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit]);

  const lamp = headlights ? 4 : 1.2;
  const leftTarget = useMemo(() => new THREE.Object3D(), []);
  const rightTarget = useMemo(() => new THREE.Object3D(), []);

  return (
    <group>
      <group ref={bodyRef}>
        <mesh geometry={built.body} material={mats.bodySlots} castShadow receiveShadow />
        <mesh geometry={built.body} material={mats.bodyInnerSlots} />
        <mesh geometry={built.cabin} material={mats.cabinSlots} />
        {built.doors.map((d) => (
          <Door key={`${d.side}:${d.index}`} kit={kit} x0={d.x0} geometry={d.geometry} hinge={d.hinge} side={d.side} slots={mats.doorSlots} inner={mats.doorInnerSlots} angleRef={doorAngle} lettering={d.index === 0 ? DOOR_LETTERING : undefined} bright={headlights} />
        ))}
        <Interior trim={trim} steerDeg={steerDeg} spec={spec} kit={kit} ambient={ambient} live={live} />

        {/* Wheel-arch liners (the satin cladding band is part of the body shell) */}
        {[DIM.axleF, DIM.axleR].flatMap((ax) => [1, -1].map((s) => {
          const theta0 = Math.asin(Math.max(-0.95, (kit.archBottom(ax) - 0.01 - DIM.archY) / DIM.archR));
          return (
            <group key={`${ax}${s}`} position={[ax, DIM.archY, 0]}>
              <mesh position={[0, 0, s * (DIM.trackZ - 0.06)]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[DIM.archR + 0.005, DIM.archR + 0.005, 0.38, 40, 1, true, Math.PI / 2 + theta0, Math.PI - 2 * theta0]} />
                <meshStandardMaterial color="#121415" roughness={0.95} side={THREE.DoubleSide} />
              </mesh>
            </group>
          );
        }))}

        {parts.flares.map((g, i) => <mesh key={`fl${i}`} geometry={g} material={mats.satinBlack} />)}

        {/* Front: LED light bar, slim lamp lenses, emblem, lower intake mesh */}
        <mesh geometry={parts.frontBar}>
          <meshStandardMaterial color="#FFFFFF" emissive="#FFF4E2" emissiveIntensity={lamp} toneMapped={false} />
        </mesh>
        {parts.headPods.map((g, i) => (
          <mesh key={i} geometry={g}><meshPhysicalMaterial color="#0C0F11" metalness={0.3} roughness={0.08} clearcoat={1} /></mesh>
        ))}
        {[1, -1].flatMap((s) => [0.6, 0.68, 0.76].map((zz) => {
          const z = zz * s, y = L.headPodY + 0.005;
          return (
            <mesh key={`${s}${zz}`} position={[endX(y, z, 1) + 0.018, y, z]} rotation={[0, 0, -Math.PI / 2]}>
              <cylinderGeometry args={[0.013, 0.015, 0.012, 20]} />
              <meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={headlights ? 3 : 0.25} toneMapped={!headlights} />
            </mesh>
          );
        }))}
        <KvlBadge h={0.05} position={badges.front.p} normal={badges.front.n} bright={headlights} />
        <mesh geometry={parts.intake}>
          <meshStandardMaterial map={meshTexture} roughness={0.7} metalness={0.2} />
        </mesh>

        {/* Rear: full-width tail light, lens, diffuser */}
        <mesh geometry={parts.tailLens}><meshPhysicalMaterial color="#2A0806" roughness={0.08} clearcoat={1} transparent opacity={0.92} /></mesh>
        <mesh geometry={parts.tailBar}>
          <meshStandardMaterial color="#5A0D09" emissive="#FF3B2E" emissiveIntensity={braking ? 4.4 : headlights ? 2.6 : 1.4} toneMapped={false} />
        </mesh>
        <mesh geometry={parts.diffuser} material={mats.satinBlack} />
        <KvlBadge h={0.05} position={badges.rear.p} normal={badges.rear.n} bright={headlights} />
        <NumberPlate text={PLATE[model]} position={badges.plateRear.p} normal={badges.plateRear.n} />
        <NumberPlate text={PLATE[model]} position={badges.plateFront.p} normal={badges.plateFront.n} />
        <ThirdBrakeLight kit={kit} on={braking} />
        <Wipers kit={kit} material={mats.glossBlack} active={wipe} />
        {[1, -1].map((s) => {
          const z = 0.8 * s, y = L.tailBarY;
          return (
            <mesh key={`ri${s}`} position={[endX(y, z, -1) - 0.012, y, z]}>
              <boxGeometry args={[0.014, 0.035, 0.14]} />
              <meshStandardMaterial ref={addAmber(s as 1 | -1)} color="#6B3A06" emissive="#FFA51F" emissiveIntensity={0.05} toneMapped={false} />
            </mesh>
          );
        })}

        {/* Front corner indicators */}
        {[1, -1].map((s) => {
          const y = L.headPodY - 0.035, z = 0.78 * s;
          return (
            <mesh key={`fi${s}`} position={[endX(y, z, 1) - 0.004, y, z]}>
              <boxGeometry args={[0.02, 0.022, 0.12]} />
              <meshStandardMaterial ref={addAmber(s as 1 | -1)} color="#6B3A06" emissive="#FFA51F" emissiveIntensity={0.05} toneMapped={false} />
            </mesh>
          );
        })}

        {/* Mirrors with indicator strips */}
        {[1, -1].map((s) => (
          <group key={`m${s}`} position={[mirrorX, mirrorY, mirrorZ * s]}>
            {/* Painted housing on a slim gloss-black arm, mirror glass facing rearward */}
            <RoundedBox args={[0.12, 0.085, 0.19]} radius={0.035} smoothness={4} material={mats.paint} rotation={[0, 0, -0.06]} castShadow />
            <mesh material={mats.glossBlack} position={[0.02, -0.035, -0.1 * s]}><boxGeometry args={[0.07, 0.02, 0.09]} /></mesh>
            <mesh position={[-0.0615, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[0.16, 0.066]} />
              <meshStandardMaterial color="#8E979C" metalness={1} roughness={0.03} />
            </mesh>
            <mesh position={[0.02, -0.026, 0.05 * s]}>
              <boxGeometry args={[0.1, 0.007, 0.03]} />
              <meshStandardMaterial ref={addAmber(s as 1 | -1)} color="#6B3A06" emissive="#FFA51F" emissiveIntensity={0.05} toneMapped={false} />
            </mesh>
          </group>
        ))}

        {/* Shark-fin antenna */}
        <mesh position={[L.finX, finY + 0.03, 0]} scale={[0.09, 0.05, 0.025]} material={mats.glossBlack}><sphereGeometry args={[1, 24, 12]} /></mesh>

        {/* Performance: ducktail spoiler. Luxury: chrome window surround. */}
        {packageName === "Performance" && parts.spoiler && L.spoilerY !== null && <mesh geometry={parts.spoiler} material={mats.glossBlack} scale={[1, 0.6, 1]} position={[0, L.spoilerY * 0.4 + 0.02, 0]} castShadow />}
        {/* Window belt seal: bright chrome on Luxury, black rubber otherwise. */}
        {parts.chrome.map((g, i) => (packageName === "Luxury"
          ? <mesh key={`chrome${i}`} geometry={g}><meshStandardMaterial color="#F2F3F3" metalness={1} roughness={0.06} /></mesh>
          : <mesh key={`seal${i}`} geometry={g} material={mats.glossBlack} />
        ))}

        {/* Headlight beams, only when lit */}
        {headlights && [1, -1].map((s) => (
          <group key={`beam${s}`}>
            <primitive object={s > 0 ? rightTarget : leftTarget} position={[DIM.half + 7, 0, 0.7 * s]} />
            <spotLight position={[DIM.half - 0.08, L.headPodY, 0.66 * s]} target={s > 0 ? rightTarget : leftTarget} angle={0.45} penumbra={0.55} intensity={70} distance={20} decay={1.2} color="#FFF3E0" />
          </group>
        ))}
      </group>

      <BodyShadow length={2 * DIM.half} width={2 * DIM.trackZ + 0.3} />
      {[[DIM.axleF, DIM.trackZ], [DIM.axleF, -DIM.trackZ], [DIM.axleR, DIM.trackZ], [DIM.axleR, -DIM.trackZ]].map(([x, z]) => (
        <WheelAssembly key={`${x}${z}`} x={x} z={z} radius={DIM.wheelR} style={wheel} rim={rim} paint={paintHex} caliper={caliper} steer={x > 0 ? steer : 0} spin={spin} live={live} front={x > 0} />
      ))}
    </group>
  );
}

