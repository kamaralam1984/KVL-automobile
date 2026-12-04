"use client";

/**
 * KVL badge: extruded gold-metal letters on a gloss-black plate inside a gold bezel,
 * LED back-lit so the letters glow warm gold. A small warm point light spills
 * onto the surrounding paint. The letterforms are drawn here (no font download).
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Glyph = { w: number; polys: [number, number][][] };

/** Letter outlines in a 1-unit-tall box; x grows to the right. */
const GLYPHS: Record<string, Glyph> = {
  // K: stem, upper arm, lower leg
  K: { w: 0.86, polys: [
    [[0, 0], [0.22, 0], [0.22, 1], [0, 1]],
    [[0.16, 0.38], [0.62, 1], [0.88, 1], [0.34, 0.3]],
    [[0.18, 0.58], [0.34, 0.66], [0.88, 0], [0.62, 0]],
  ] },
  V: { w: 0.86, polys: [[[0, 1], [0.24, 1], [0.43, 0.3], [0.62, 1], [0.86, 1], [0.55, 0], [0.31, 0]]] },
  L: { w: 0.66, polys: [[[0, 0], [0.66, 0], [0.66, 0.2], [0.22, 0.2], [0.22, 1], [0, 1]]] },
  Y: { w: 0.86, polys: [[[0, 1], [0.25, 1], [0.43, 0.62], [0.61, 1], [0.86, 1], [0.54, 0.42], [0.54, 0], [0.32, 0], [0.32, 0.42]]] },
  U: { w: 0.8, polys: [[[0, 1], [0.22, 1], [0.22, 0.22], [0.58, 0.22], [0.58, 1], [0.8, 1], [0.8, 0], [0, 0]]] },
  S: { w: 0.78, polys: [
    [[0, 0.8], [0.78, 0.8], [0.78, 1], [0, 1]],
    [[0, 0.42], [0.22, 0.42], [0.22, 0.9], [0, 0.9]],
    [[0, 0.4], [0.78, 0.4], [0.78, 0.6], [0, 0.6]],
    [[0.56, 0.1], [0.78, 0.1], [0.78, 0.58], [0.56, 0.58]],
    [[0, 0], [0.78, 0], [0.78, 0.2], [0, 0.2]],
  ] },
  F: { w: 0.7, polys: [
    [[0, 0], [0.22, 0], [0.22, 1], [0, 1]],
    [[0.1, 0.8], [0.7, 0.8], [0.7, 1], [0.1, 1]],
    [[0.1, 0.42], [0.56, 0.42], [0.56, 0.6], [0.1, 0.6]],
  ] },
};
const GAP = 0.16;

const wordWidth = (text: string) => [...text].reduce((s, c) => s + (GLYPHS[c]?.w ?? 0.5), 0) + GAP * (text.length - 1);

/** Extruded, bevelled letters `h` metres tall, centred on the origin and facing +Z. */
function wordGeometry(text: string, h: number) {
  const parts: THREE.BufferGeometry[] = [];
  let cx = -wordWidth(text) / 2;
  for (const ch of text) {
    const glyph = GLYPHS[ch];
    if (glyph) for (const poly of glyph.polys) {
      const s = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2((cx + x) * h, (y - 0.5) * h)));
      const g = new THREE.ExtrudeGeometry(s, { depth: h * 0.16, bevelEnabled: true, bevelThickness: h * 0.06, bevelSize: h * 0.035, bevelSegments: 2 });
      parts.push(g.index ? g.toNonIndexed() : g);
      if (g.index) g.dispose();
    }
    cx += (glyph?.w ?? 0.5) + GAP;
  }
  const merged = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

const WORD_W = wordWidth("KVL");

function roundedRect<P extends THREE.Path>(w: number, h: number, r: number, path: P): P {
  const x = -w / 2, y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

/** Geometry for a badge whose letters are `h` metres tall, facing +Z. */
function badgeGeometry(h: number) {
  const letters = wordGeometry("KVL", h);

  const pw = (WORD_W + 0.9) * h, ph = 1.9 * h, rad = ph * 0.48;
  const plate = new THREE.ExtrudeGeometry(roundedRect(pw, ph, rad, new THREE.Shape()), { depth: h * 0.12, bevelEnabled: false, curveSegments: 12 });
  plate.translate(0, 0, -h * 0.12);

  const bezelShape = roundedRect(pw + h * 0.34, ph + h * 0.34, rad + h * 0.17, new THREE.Shape());
  bezelShape.holes.push(roundedRect(pw, ph, rad, new THREE.Path()));
  const bezel = new THREE.ExtrudeGeometry(bezelShape, { depth: h * 0.1, bevelEnabled: true, bevelThickness: h * 0.05, bevelSize: h * 0.04, bevelSegments: 3, curveSegments: 12 });
  bezel.translate(0, 0, -h * 0.12);

  // Back-light halo: a soft emissive panel just in front of the plate face.
  const halo = new THREE.ShapeGeometry(roundedRect(pw * 0.94, ph * 0.8, rad * 0.8, new THREE.Shape()), 12);
  halo.translate(0, 0, 0.0004);
  return { letters, plate, bezel, halo, width: pw + h * 0.34, height: ph + h * 0.34 };
}

export type KvlBadgeProps = {
  /** Letter height in metres. */
  h: number;
  position: [number, number, number];
  /** Outward surface normal the badge faces. */
  normal: [number, number, number];
  /** Brighter glow (e.g. with the headlights on). */
  bright?: boolean;
  /** Warm light spill onto the surrounding paint. */
  spill?: boolean;
};

export function KvlBadge({ h, position, normal, bright = false, spill = true }: KvlBadgeProps) {
  const geo = useMemo(() => badgeGeometry(h), [h]);
  useEffect(() => () => { geo.letters.dispose(); geo.plate.dispose(); geo.bezel.dispose(); geo.halo.dispose(); }, [geo]);
  const quat = useMemo(() => {
    const n = new THREE.Vector3(...normal).normalize();
    // Keep the letters upright: build the frame from the normal and world up.
    const right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
    const up = n.clone().cross(right).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n));
  }, [normal]);

  return (
    <group position={position} quaternion={quat}>
      <mesh geometry={geo.plate}>
        <meshPhysicalMaterial color="#08090A" metalness={0.2} roughness={0.1} clearcoat={1} clearcoatRoughness={0.03} />
      </mesh>
      <mesh geometry={geo.halo}>
        <meshBasicMaterial color={bright ? "#8A5414" : "#5A360C"} toneMapped={false} />
      </mesh>
      <mesh geometry={geo.bezel} castShadow>
        <meshPhysicalMaterial color="#D9A93E" metalness={1} roughness={0.16} clearcoat={0.6} clearcoatRoughness={0.08} emissive="#8A5A14" emissiveIntensity={bright ? 0.5 : 0.18} envMapIntensity={1.5} />
      </mesh>
      <mesh geometry={geo.letters}>
        {/* LED-lit gold letters: metal body, warm LED glow that is not tone-mapped down. */}
        <meshPhysicalMaterial color="#F0C255" metalness={0.85} roughness={0.14} clearcoat={0.8} clearcoatRoughness={0.05} emissive="#FFB43C" emissiveIntensity={bright ? 1.25 : 0.85} toneMapped={false} envMapIntensity={1.4} />
      </mesh>
      {spill && <pointLight position={[0, 0, h * 1.2]} color="#FFC266" intensity={bright ? 0.22 : 0.1} distance={h * 5} decay={2} />}
    </group>
  );
}

/** Upright frame whose +Z is the surface normal and +Y follows `upHint` along the surface. */
function surfaceQuaternion(normal: [number, number, number], upHint: [number, number, number]) {
  const n = new THREE.Vector3(...normal).normalize();
  const u = new THREE.Vector3(...upHint);
  u.sub(n.clone().multiplyScalar(u.dot(n))).normalize();
  const right = u.clone().cross(n).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, u, n));
}

/**
 * Free-standing LED lettering (no plate): gold-metal letters with a warm LED glow, laid on
 * a surface such as a door. `upHint` sets which way the tops of the letters point.
 */
export function LedLettering({ text, h, position, normal, upHint, bright = false, spill = true }: {
  text: string; h: number; position: [number, number, number]; normal: [number, number, number]; upHint: [number, number, number]; bright?: boolean; spill?: boolean;
}) {
  const geo = useMemo(() => wordGeometry(text.toUpperCase(), h), [text, h]);
  useEffect(() => () => geo.dispose(), [geo]);
  const quat = useMemo(() => surfaceQuaternion(normal, upHint), [normal, upHint]);
  return (
    <group position={position} quaternion={quat}>
      <mesh geometry={geo}>
        <meshPhysicalMaterial color="#F0C255" metalness={0.85} roughness={0.14} clearcoat={0.8} clearcoatRoughness={0.05} emissive="#FFB43C" emissiveIntensity={bright ? 1.25 : 0.85} toneMapped={false} envMapIntensity={1.4} />
      </mesh>
      {spill && <pointLight position={[0, 0, h * 1.5]} color="#FFC266" intensity={bright ? 0.35 : 0.15} distance={h * 6} decay={2} />}
    </group>
  );
}
