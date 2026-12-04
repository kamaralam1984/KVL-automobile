"use client";

/**
 * Renders a user-imported .glb from the local model library. The file is parsed in the
 * browser (Draco and Meshopt compression supported, decoders served from /draco), its
 * longest horizontal axis is turned to point forward, it is scaled to the chosen length,
 * centred and stood on the floor. Brand names and logos stay as they are in the file.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export type ImportedSubject = { id: string; file: Blob; yawDeg: number; lengthM: number };
export type ImportStatus = { state: "loading" | "ready" | "error"; message?: string };

function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    mats.forEach((mat) => {
      if (!mat) return;
      Object.values(mat).forEach((v) => { if (v instanceof THREE.Texture) v.dispose(); });
      mat.dispose();
    });
  });
}

export function ImportedModel({ subject, rideMm, reducedMotion, onStatus }: {
  subject: ImportedSubject; rideMm: number; reducedMotion: boolean; onStatus?: (s: ImportStatus) => void;
}) {
  const [scene, setScene] = useState<THREE.Object3D | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const status = useRef(onStatus);
  status.current = onStatus;

  useEffect(() => {
    let cancelled = false;
    let loaded: THREE.Object3D | null = null;
    const draco = new DRACOLoader().setDecoderPath("/draco/");
    const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
    status.current?.({ state: "loading" });
    setScene(null);
    subject.file.arrayBuffer()
      .then((buf) => loader.parseAsync(buf, ""))
      .then((gltf) => {
        if (cancelled) { disposeObject(gltf.scene); return; }
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
        });
        loaded = gltf.scene;
        setScene(gltf.scene);
        status.current?.({ state: "ready" });
        invalidate();
      })
      .catch((e: unknown) => {
        if (!cancelled) status.current?.({ state: "error", message: e instanceof Error ? e.message : "The model could not be read." });
      })
      .finally(() => draco.dispose());
    return () => { cancelled = true; if (loaded) disposeObject(loaded); };
  }, [subject.id, subject.file, invalidate]);

  // Fit: long axis forward (+X), user turn on top, scaled to length, centred, on the floor.
  const fit = useMemo(() => {
    if (!scene) return null;
    // Measure without re-parenting the rendered scene: mesh bounds in the scene's own frame.
    const measure = (yaw: number) => {
      scene.updateMatrixWorld(true);
      const toLocal = scene.parent ? scene.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
      const rot = new THREE.Matrix4().makeRotationY(yaw);
      const box = new THREE.Box3();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !m.geometry) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const mat = rot.clone().multiply(toLocal).multiply(m.matrixWorld);
        box.union(m.geometry.boundingBox!.clone().applyMatrix4(mat));
      });
      return box;
    };
    const rs = measure(0).getSize(new THREE.Vector3());
    const yaw = (rs.z > rs.x ? Math.PI / 2 : 0) + THREE.MathUtils.degToRad(subject.yawDeg);
    const box = measure(yaw);
    if (box.isEmpty()) return null;
    const size = box.getSize(new THREE.Vector3());
    const long = Math.max(size.x, size.z);
    const scale = long > 1e-6 ? subject.lengthM / long : 1;
    const center = box.getCenter(new THREE.Vector3());
    return {
      yaw, scale,
      offset: new THREE.Vector3(-center.x * scale, -box.min.y * scale, -center.z * scale),
      height: size.y * scale,
    };
  }, [scene, subject.yawDeg, subject.lengthM]);

  const lift = useRef<THREE.Group>(null);
  const target = rideMm / 1000;
  useFrame((state, dt) => {
    const g = lift.current;
    if (!g) return;
    const d = target - g.position.y;
    if (Math.abs(d) < 1e-4) return;
    g.position.y += reducedMotion ? d : d * Math.min(1, dt * 6);
    state.invalidate();
  });

  useEffect(() => { invalidate(); }, [fit, invalidate]);

  if (!scene || !fit) return null;
  return (
    <group ref={lift}>
      <group position={fit.offset} scale={fit.scale}>
        <group rotation={[0, fit.yaw, 0]}>
          <primitive object={scene} />
        </group>
      </group>
    </group>
  );
}
