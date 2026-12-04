"use client";

/**
 * Real-time WebGL studio for the KVL concept range and imported models (Phases 9–18).
 *
 * Renders the original procedural car model in a lit studio with three environments,
 * an optional reflective floor, and a camera rig that both obeys the hardware console
 * (knobs / preset keys) and reports manual orbiting back to it. Rendering is on demand:
 * frames are drawn only while something changes or animates.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import type { RenderQuality, StudioEnv } from "@/components/customizer/options";
import { QUALITY_SETTINGS } from "@/lib/graphics-quality";
import { envLook, SceneLighting, SceneSet } from "@/components/customizer/scene-environments";
import { CinematicRig, FpsMeter, type CinematicCue } from "@/components/customizer/cinematic";
import { DriveRig, type DriveConfig } from "@/components/customizer/drive-rig";
import { ChallengeMarks, GhostCar, SkidMarks } from "@/components/customizer/race-effects";
import type { ChallengeId } from "@/components/customizer/challenges";
import { CarModel, type CarModelProps } from "@/components/customizer/car-model";
import { Traffic, type PlayerState, type TrafficCar } from "@/components/customizer/traffic";
import { camLocal, type CabinCam } from "@/components/customizer/cabin-cams";
import { ImportedModel, type ImportedSubject, type ImportStatus } from "@/components/customizer/imported-model";
import { BODY_SPECS } from "@/components/customizer/body-specs";
import { VIEW_PRESETS, type CameraCommand, type CameraReading } from "@/components/customizer/camera-presets";

export type { CameraCommand, CameraReading } from "@/components/customizer/camera-presets";
export type { ImportedSubject, ImportStatus } from "@/components/customizer/imported-model";
export type { CinematicCue } from "@/components/customizer/cinematic";
export type { DriveConfig, DriveInput, DriveLive, DriveTelemetry, Gear } from "@/components/customizer/drive-rig";

export type { PackageName } from "@/components/customizer/options";

export type CarSceneProps = {
  car: Omit<CarModelProps, "reducedMotion">;
  env: StudioEnv;
  turntable: boolean;
  reflections: boolean;
  /** Exposure compensation in EV stops. */
  exposure: number;
  /** Key-light direction around the car, degrees. */
  keyLightDeg: number;
  camera: CameraCommand;
  onUserCamera?: (r: CameraReading) => void;
  reducedMotion: boolean;
  /** A user-imported model to show instead of the KVL body, or null. */
  imported?: ImportedSubject | null;
  onImportStatus?: (s: ImportStatus) => void;
  /** Filled with a function that renders the current view and returns it as a PNG data URL. */
  captureRef?: React.MutableRefObject<(() => string | null) | null>;
  /** Receives the WebGL canvas (for video recording). */
  canvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  /** Phase 16: effective render quality. */
  quality?: RenderQuality;
  /** Phase 17: hour of day for outdoor scenes, and a wet ground. */
  hour?: number;
  wet?: boolean;
  /** Phase 18: cinematic camera cue and its end callback. */
  cinematic?: CinematicCue | null;
  onCinematicDone?: () => void;
  onFps?: (fps: number) => void;
  /** Phase 21: receives the KVL car object (for .glb/.usdz export and AR). */
  modelRef?: React.MutableRefObject<THREE.Object3D | null>;
  /** Phase 22: test drive configuration (null when not driving). */
  drive?: DriveConfig | null;
  /** Phase 26: which in-car camera the CABIN view uses. */
  cabinCam?: CabinCam;
  /** Phase 28: rain (drops, grey sky, wet road, wipers). */
  rain?: boolean;
  /** Phase 33: active challenge (props in the scene). */
  challenge?: ChallengeId | null;
};


/** Lens per test-drive camera: wide inside the car, natural outside. */
const DRIVE_FOV: Record<string, number> = { chase: 45, driver: 72, passenger: 72, rear: 72, dash: 70, hood: 60, wheel: 60, top: 45, reverse: 100 };

const toRad = THREE.MathUtils.degToRad;
const toDeg = THREE.MathUtils.radToDeg;
const wrap180 = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

function orbitPosition(r: CameraReading, ORBIT_TARGET: THREE.Vector3) {
  const polar = toRad(90 - r.elevation), az = toRad(r.azimuth);
  return new THREE.Vector3(
    ORBIT_TARGET.x + r.distance * Math.sin(polar) * Math.sin(az),
    ORBIT_TARGET.y + r.distance * Math.cos(polar),
    ORBIT_TARGET.z + r.distance * Math.sin(polar) * Math.cos(az),
  );
}

function CameraRig({ cmd, reducedMotion, onUserCamera, targetY, eye, lookAt }: { cmd: CameraCommand; reducedMotion: boolean; onUserCamera?: (r: CameraReading) => void; targetY: number; eye: [number, number, number] | null; lookAt: [number, number, number] | null }) {
  const ref = useRef<CameraControls>(null);
  const report = useRef(onUserCamera);
  report.current = onUserCamera;

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const smooth = !reducedMotion;
    c.smoothTime = reducedMotion ? 0 : 0.35;
    const ORBIT_TARGET = new THREE.Vector3(0, targetY, 0);
    if (cmd.view === "Cabin" && eye) {
      const CABIN_EYE = new THREE.Vector3(...eye);
      c.minDistance = 0.04; c.maxDistance = 0.04; c.minPolarAngle = 0.15; c.maxPolarAngle = Math.PI - 0.15;
      const dir = lookAt ? new THREE.Vector3(...lookAt).sub(CABIN_EYE).normalize() : new THREE.Vector3(1, -0.15, 0).normalize();
      const look = CABIN_EYE.clone().addScaledVector(dir, 0.04);
      void c.setLookAt(CABIN_EYE.x, CABIN_EYE.y, CABIN_EYE.z, look.x, look.y, look.z, smooth);
      return;
    }
    c.minDistance = 3.6; c.maxDistance = 12; c.minPolarAngle = 0.02; c.maxPolarAngle = Math.PI / 2 - 0.035;
    const reading = cmd.view === "Cabin" ? VIEW_PRESETS.Side : cmd.view ? VIEW_PRESETS[cmd.view] : cmd;
    const p = orbitPosition(reading, ORBIT_TARGET);
    void c.setLookAt(p.x, p.y, p.z, ORBIT_TARGET.x, ORBIT_TARGET.y, ORBIT_TARGET.z, smooth);
    // cmd.seq is the trigger; the other fields are read with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd, reducedMotion, targetY, eye?.join(","), lookAt?.join(",")]);

  // Manual orbiting (drag / wheel / touch) is reported back so the knobs follow.
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let raf = 0;
    const send = () => {
      raf = 0;
      report.current?.({ azimuth: Math.round(wrap180(toDeg(c.azimuthAngle))), elevation: Math.round(90 - toDeg(c.polarAngle)), distance: Math.round(c.distance * 10) / 10 });
    };
    const onControl = () => { if (!raf) raf = requestAnimationFrame(send); };
    c.addEventListener("control", onControl);
    return () => { c.removeEventListener("control", onControl); if (raf) cancelAnimationFrame(raf); };
  }, []);

  return <CameraControls ref={ref} truckSpeed={0} dollySpeed={0.6} makeDefault />;
}

function Exposure({ ev }: { ev: number }) {
  const { gl, invalidate } = useThree();
  useEffect(() => { gl.toneMappingExposure = 1.05 * Math.pow(2, ev); invalidate(); }, [gl, ev, invalidate]);
  return null;
}

function Turntable({ spinning, platter, children }: { spinning: boolean; platter: boolean; children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    if (spinning && group.current) { group.current.rotation.y += dt * 0.25; state.invalidate(); }
  });
  return (
    <group ref={group}>
      {platter && <>
        <mesh position={[0, -0.02, 0]} receiveShadow>
          <cylinderGeometry args={[3.3, 3.35, 0.04, 128]} />
          <meshStandardMaterial color="#C9CBCC" metalness={0.8} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.0015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.1, 3.16, 128]} />
          <meshStandardMaterial color="#4F5458" metalness={0.6} roughness={0.4} />
        </mesh>
      </>}
      {children}
    </group>
  );
}

export default function CarScene(props: CarSceneProps) {
  const { car, env, turntable, reflections, exposure, keyLightDeg, camera, onUserCamera, reducedMotion, imported, onImportStatus, captureRef, canvasRef } = props;
  const { quality = "High", hour = 12, wet = false, cinematic = null, onCinematicDone, onFps, modelRef, drive = null, cabinCam = "driver", rain = false, challenge = null } = props;
  const ghost = useRef<number[] | null>(null);
  const driveCfg = drive ? { ...drive, ghost, wet: drive.wet || rain || wet } : null;
  const player = useRef<PlayerState>({ x: 0, z: 0, h: 0, v: 0, active: false });
  const traffic = useRef<TrafficCar[]>([]);
  const q = QUALITY_SETTINGS[quality];
  const look = envLook(env, hour);
  const spec = BODY_SPECS[car.model];
  const cabinView = camLocal(spec, cabinCam);
  const cabin = camera.view === "Cabin" && !imported;
  const targetY = imported ? 0.7 : spec.targetY;
  const initial = useMemo(() => orbitPosition(VIEW_PRESETS.Side, new THREE.Vector3(0, 0.62, 0)), []);
  // Contact shadows are baked once per pose change (and again once a door swing has
  // settled) instead of every frame — rolling wheels and hazards do not move them.
  const [shadowKey, setShadowKey] = useState(0);
  useEffect(() => {
    setShadowKey((k) => k + 1);
    const t = window.setTimeout(() => setShadowKey((k) => k + 1), reducedMotion ? 0 : 1400);
    return () => window.clearTimeout(t);
  }, [car.doorDeg, car.steerDeg, car.rideMm, car.packageName, car.wheel, car.model, imported?.id, imported?.yawDeg, imported?.lengthM, reducedMotion]);
  return (
    <Canvas
      shadows
      dpr={q.dpr}
      frameloop="demand"
      camera={{ fov: cabin ? 72 : 32, position: initial.toArray() as [number, number, number], near: 0.02, far: 600 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
    >
      <Exposure ev={exposure} />
      {captureRef && <CaptureBridge target={captureRef} canvasRef={canvasRef} />}
      {onFps && <FpsMeter onFps={onFps} />}
      <FovRig fov={cabin ? 72 : drive?.active ? DRIVE_FOV[drive.cam] : 32} />
      <SceneLighting env={env} hour={hour} keyLightDeg={keyLightDeg} q={q} follow={player} rain={rain} />
      {env === "City" && <Traffic player={player} out={traffic} reducedMotion={reducedMotion} />}
      <SceneSet env={env} hour={hour} wet={wet} reflections={reflections} q={q} rain={rain} follow={player} />

      <ChallengeMarks id={challenge} />
      {!imported && <SkidMarks player={player} live={drive?.live ?? null} spec={spec} active={!!drive?.active} />}
      {!imported && env === "Track" && <GhostCar ghost={ghost} player={player} model={car.model} active={!!drive?.active} />}
      <DriveRig cfg={driveCfg} player={player} traffic={traffic}>
      <Turntable spinning={turntable && !reducedMotion && !cabin && !cinematic && !drive?.active} platter={look.platter && !drive?.active}>
        {imported
          ? <ImportedModel key={imported.id} subject={imported} rideMm={car.rideMm} reducedMotion={reducedMotion} onStatus={onImportStatus} />
          : <group ref={(g) => { if (modelRef) modelRef.current = g; }}><CarModel key={car.model} {...car} reducedMotion={reducedMotion} live={drive?.active ? drive.live : null} wipe={rain} /></group>}
        <ContactShadows key={`${shadowKey}-${q.contactRes}`} position={[0, 0.004, 0]} opacity={env === "Studio" || env === "Showroom" ? 0.6 : 0.8} scale={8.5} blur={2.4} far={2} resolution={q.contactRes} frames={1} />
      </Turntable>
      </DriveRig>

      <CinematicRig cue={cinematic} targetY={targetY} onDone={onCinematicDone} />
      <CameraRig cmd={camera} reducedMotion={reducedMotion} onUserCamera={onUserCamera} targetY={targetY} eye={imported ? null : cabinView?.eye ?? null} lookAt={imported ? null : cabinView?.look ?? null} />
    </Canvas>
  );
}

/** Photo mode: render a fresh frame and read it back in the same task (no preserved buffer needed). */
function CaptureBridge({ target, canvasRef }: { target: React.MutableRefObject<(() => string | null) | null>; canvasRef?: React.MutableRefObject<HTMLCanvasElement | null> }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (canvasRef) canvasRef.current = gl.domElement;
    target.current = () => {
      try { gl.render(scene, camera); return gl.domElement.toDataURL("image/png"); } catch { return null; }
    };
    return () => { target.current = null; if (canvasRef) canvasRef.current = null; };
  }, [gl, scene, camera, target, canvasRef]);
  return null;
}

/** Wider lens inside the cabin, a longer "product" lens outside. */
function FovRig({ fov }: { fov: number }) {
  const { camera, invalidate } = useThree();
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) { camera.fov = fov; camera.updateProjectionMatrix(); invalidate(); }
  }, [camera, fov, invalidate]);
  return null;
}
