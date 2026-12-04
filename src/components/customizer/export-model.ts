/**
 * Phase 21 model export: turns the live KVL car into a clean, self-contained copy and
 * writes it as binary glTF (.glb) or USDZ (for iPhone AR Quick Look).
 *
 * The live model uses multi-material meshes, back-face interior shells and hidden
 * helper materials. Exporters (USDZ in particular) cannot represent those, so the copy
 * splits material groups into separate meshes, drops back-side/hidden parts and lights,
 * and converts unlit materials to emissive standard materials.
 */
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { USDZExporter } from "three/examples/jsm/exporters/USDZExporter.js";
import { SimplifyModifier } from "three/examples/jsm/modifiers/SimplifyModifier.js";

function exportable(m: THREE.Material | undefined): m is THREE.Material {
  return !!m && m.visible && m.side !== THREE.BackSide;
}

function toStandard(m: THREE.Material): THREE.MeshStandardMaterial {
  if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return m as THREE.MeshStandardMaterial;
  const basic = m as THREE.MeshBasicMaterial;
  const color = basic.color ? basic.color.clone() : new THREE.Color("#ffffff");
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1, roughness: 0.4, map: basic.map ?? null, transparent: basic.transparent, opacity: basic.opacity });
}

/** Builds an export-safe copy of `root` (shares geometry buffers; owns nothing heavy). */
export function prepareExport(root: THREE.Object3D, opts: { simplify?: boolean } = {}) {
  root.updateMatrixWorld(true);
  const out = new THREE.Group();
  out.name = "KVL concept model";
  const rootInv = root.matrixWorld.clone().invert();
  const created: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const leanCache = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  const simpleCache = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  const simplifier = opts.simplify ? new SimplifyModifier() : null;
  /** Halves dense meshes (body panels, wheels) for download/AR; small parts stay exact. */
  const lighten = (g: THREE.BufferGeometry) => {
    if (!simplifier) return g;
    const n = g.getAttribute("position").count;
    if (n < 2000) return g;
    let out = simpleCache.get(g);
    if (!out) {
      try { out = simplifier.modify(g, Math.floor(n * 0.6)); out.computeVertexNormals(); geos.push(out); }
      catch { out = g; }
      simpleCache.set(g, out);
    }
    return out;
  };
  const std = (m: THREE.Material) => { const s = toStandard(m); if (s !== m) created.push(s); return s; };

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;
    let hidden = false;
    for (let p: THREE.Object3D | null = mesh; p && p !== root; p = p.parent) if (!p.visible) hidden = true;
    if (hidden) return;
    const matrix = rootInv.clone().multiply(mesh.matrixWorld);
    const place = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mat = std(material);
      // Untextured parts do not need texture coordinates: drop them to shrink the file.
      const textured = !!((mat as THREE.MeshStandardMaterial).map || (mat as THREE.MeshStandardMaterial).normalMap || (mat as THREE.MeshStandardMaterial).emissiveMap);
      if (!textured && geometry.getAttribute("uv")) {
        let lean = leanCache.get(geometry);
        if (!lean) {
          lean = new THREE.BufferGeometry();
          for (const [name, attr] of Object.entries(geometry.attributes)) if (name !== "uv") lean.setAttribute(name, attr);
          lean.setIndex(geometry.index);
          leanCache.set(geometry, lean);
          geos.push(lean);
        }
        geometry = lean; // shared by every mesh using the same source (e.g. four wheels)
      }
      geometry = lighten(geometry);
      const m = new THREE.Mesh(geometry, mat);
      matrix.decompose(m.position, m.quaternion, m.scale);
      m.name = mesh.name || "part";
      out.add(m);
    };
    const g = mesh.geometry;
    if (Array.isArray(mesh.material)) {
      const mats = mesh.material;
      if (!g.index || g.groups.length === 0) { if (exportable(mats[0])) place(g, mats[0]); return; }
      for (const grp of g.groups) {
        const mat = mats[grp.materialIndex ?? 0];
        if (!exportable(mat) || grp.count === 0) continue;
        // Compact: keep only the vertices this material group uses.
        const src = g.index.array;
        const remap = new Map<number, number>();
        const idx = new Uint32Array(grp.count);
        for (let k = 0; k < grp.count; k++) {
          const old = src[grp.start + k];
          let n = remap.get(old);
          if (n === undefined) { n = remap.size; remap.set(old, n); }
          idx[k] = n;
        }
        const sub = new THREE.BufferGeometry();
        for (const [name, attr] of Object.entries(g.attributes)) {
          const a = attr as THREE.BufferAttribute, size = a.itemSize;
          const arr = new Float32Array(remap.size * size);
          remap.forEach((n, old) => { for (let c = 0; c < size; c++) arr[n * size + c] = a.array[old * size + c]; });
          sub.setAttribute(name, new THREE.BufferAttribute(arr, size, a.normalized));
        }
        sub.setIndex(new THREE.BufferAttribute(remap.size > 65535 ? idx : new Uint16Array(idx), 1));
        geos.push(sub);
        place(sub, mat);
      }
    } else if (exportable(mesh.material)) {
      place(g, mesh.material);
    }
  });

  return { object: out, dispose: () => { created.forEach((m) => m.dispose()); geos.forEach((x) => x.dispose()); } };
}

export async function exportGlb(root: THREE.Object3D): Promise<Blob> {
  const { object, dispose } = prepareExport(root, { simplify: true });
  try {
    const result = await new GLTFExporter().parseAsync(object, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
    return new Blob([result as ArrayBuffer], { type: "model/gltf-binary" });
  } finally { dispose(); }
}

export async function exportUsdz(root: THREE.Object3D): Promise<Blob> {
  const { object, dispose } = prepareExport(root, { simplify: true });
  try {
    // USDZ has no double-sided flag; front faces are what AR shows anyway.
    // Clone rather than mutate: these materials are shared with the live scene.
    const clones: THREE.Material[] = [];
    object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const m = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (mesh.isMesh && m && m.side === THREE.DoubleSide) { const c = m.clone(); c.side = THREE.FrontSide; clones.push(c); mesh.material = c; }
    });
    try {
    const scene = new THREE.Scene();
    scene.add(object);
      const data = await new USDZExporter().parseAsync(scene, { quickLookCompatible: true, maxTextureSize: 1024 });
      return new Blob([new Uint8Array(data)], { type: "model/vnd.usdz+zip" });
    } finally { clones.forEach((c) => c.dispose()); }
  } finally { dispose(); }
}
