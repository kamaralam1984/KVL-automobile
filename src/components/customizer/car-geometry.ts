/**
 * Procedural lofted bodies for the KVL concept range (Phases 9 and 11).
 *
 * The shell is LOFTED: at every station along the car a superellipse cross-section is
 * generated from smooth side-view and plan-view profiles (sill, shoulder/beltline, roof,
 * half-width). Lower body is boxy with a rounded sill, the greenhouse is rounder and
 * set inboard of the shoulder (tumblehome). Nose and tail close with rounded faces.
 *
 * Triangles are then classified into paint / glass / gloss-black / satin-black / roof
 * and two opening doors, with real panel gaps. Everything is original, procedural
 * geometry — not a scan or copy of any production car.
 *
 * Axes: +X forward, +Y up, +Z = vehicle right-hand side. Units: metres.
 */
import * as THREE from "three";
import type { BodySpec } from "@/components/customizer/body-specs";

export type Dim = { half: number; axleF: number; axleR: number; wheelR: number; trackZ: number; archR: number; archY: number };

const GAP_X = 0.004;

/* ---------------------------------------------------------------- profiles */

/** Monotone cubic (Fritsch–Carlson) interpolation through [x, y] control points. */
function monotone(points: [number, number][]) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const n = xs.length;
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export type Section = { yb: number; yc: number; yt: number; zh: number; pl: number; pu: number; k: number };

const smoothstep = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Point on the section at angle φ (−π/2 bottom centre … 0 shoulder … +π/2 roof centre), +Z side. */
function sectionPoint(s: Section, phi: number): [number, number] {
  const c = Math.max(0, Math.cos(phi)), sn = Math.sin(phi);
  if (phi <= 0) {
    const f = Math.pow(-sn, 2 / s.pl);
    // Gentle concave scallop through the doors catches a highlight line.
    const scallop = 1 - 0.016 * Math.exp(-Math.pow((f - 0.42) / 0.16, 2));
    const z = s.zh * Math.pow(c, 2 / s.pl) * scallop;
    const y = s.yc - (s.yc - s.yb) * f;
    return [z, y];
  }
  const tf = Math.pow(sn, 2 / s.pu);
  const z = s.zh * Math.pow(c, 2 / s.pu) * (1 - s.k * smoothstep(0, 0.3, tf));
  return [z, s.yc + (s.yt - s.yc) * tf];
}

/* ---------------------------------------------------------------- the shell */

/** Material slots of the body mesh, in group order. */
export const SLOT = { paint: 0, glass: 1, glossBlack: 2, satinBlack: 3, roof: 4 } as const;
type Slot = (typeof SLOT)[keyof typeof SLOT];

export type BodyGeometry = {
  body: THREE.BufferGeometry;
  /** Doors share the body's vertex buffers; groups are paint (0) and glass (1). */
  doors: { side: 1 | -1; index: number; x0: number; geometry: THREE.BufferGeometry; hinge: THREE.Vector3 }[];
  /** Cabin tub (group 0) and headliner (group 1), meant to be rendered with side = BackSide. */
  cabin: THREE.BufferGeometry;
  dispose: () => void;
};

const PHI_SILL = -0.7, PHI_TOP = 0.98, PHI_SKIRT = -0.79, PHI_GAP = 0.008;

/* ---------------------------------------------------------------- surface-hugging parts */

/** Thin tube that follows a list of points (light bars, trims). */
export function stripGeometry(points: THREE.Vector3[], radius: number, segments = 96) {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  return new THREE.TubeGeometry(curve, segments, radius, 10, false);
}

/** Fine random normal map for metallic flake under the clear coat. */
export function flakeNormalMap(size = 256) {
  const data = new Uint8Array(size * size * 4);
  let seed = 1337;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < size * size; i++) {
    const nx = (rand() - 0.5) * 0.5, ny = (rand() - 0.5) * 0.5;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    data[i * 4] = (nx * 0.5 + 0.5) * 255;
    data[i * 4 + 1] = (ny * 0.5 + 0.5) * 255;
    data[i * 4 + 2] = nz * 255;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}


/* ---------------------------------------------------------------- body kit */

/**
 * Everything that depends on a body style: profiles, section queries, the lofted shell
 * and surface-hugging parts. Pure functions of the spec — no React state.
 */
export function createBodyKit(spec: BodySpec) {
  const DIM: Dim = { half: spec.half, axleF: spec.axleF, axleR: spec.axleR, wheelR: spec.wheelR, trackZ: spec.trackZ, archR: spec.archR, archY: spec.archY };
  const DOORS = spec.doors;
  const COWL_X = spec.cowlX, BACKLIGHT_X = spec.backlightX, HEADER_X = spec.headerX, BACKLIGHT_TOP_X = spec.backlightTopX, QUARTER_END_X = spec.quarterEndX;
  const roofY = monotone(spec.roof), beltY = monotone(spec.belt), floorY = monotone(spec.floor), halfW = monotone(spec.halfW);
  const upperP = monotone(spec.upperP), inset = monotone(spec.inset);
  /** Lowest point of each wheel-arch opening (just above the sill). */
  const archBottom = (ax: number) => floorY(ax) + 0.035;

  /** Cross-section parameters at station x, including the rounded nose/tail closure. */
  function sectionAt(x: number): Section {
    let yb = floorY(x), yc = beltY(x), yt = roofY(x), zh = halfW(x);
    const front = x > spec.noseStart, rear = x < spec.tailStart;
    if (front || rear) {
      const xe = front ? spec.noseStart : spec.tailStart;
      const u = Math.min(1, Math.abs(x - xe) / (DIM.half - Math.abs(xe)));
      const eH = Math.pow(Math.max(0, 1 - Math.pow(u, 3)), 1 / 3);
      const eV = Math.pow(Math.max(0, 1 - Math.pow(u, 3.6)), 1 / 3.6);
      const yEnd = front ? spec.noseY : spec.tailY;
      yb = yEnd + (yb - yEnd) * eV;
      yc = yEnd + (yc - yEnd) * eV;
      yt = yEnd + (yt - yEnd) * eV;
      zh *= eH;
    }
    return { yb, yc, yt, zh, pl: spec.lowerP, pu: upperP(x), k: inset(x) };
  }

  /** Half-width of the body at (x, y); 0 outside the section. */
  function halfWidthAt(x: number, y: number) {
    const s = sectionAt(x);
    if (y < s.yb || y > s.yt) return 0;
    if (y <= s.yc) {
      const t = (s.yc - y) / Math.max(1e-6, s.yc - s.yb);
      return s.zh * Math.pow(Math.max(0, 1 - Math.pow(t, s.pl)), 1 / s.pl);
    }
    const t = (y - s.yc) / Math.max(1e-6, s.yt - s.yc);
    return s.zh * Math.pow(Math.max(0, 1 - Math.pow(t, s.pu)), 1 / s.pu) * (1 - s.k * smoothstep(0, 0.3, t));
  }

  /** X of the nose (dir = 1) or tail (dir = −1) surface at height y and lateral offset z. */
  function endX(y: number, z: number, dir: 1 | -1) {
    let lo = dir === 1 ? DIM.half * 0.6 : -DIM.half, hi = dir === 1 ? DIM.half : -DIM.half * 0.6;
    const az = Math.abs(z);
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      const inside = halfWidthAt(mid, y) >= az;
      if (dir === 1) { if (inside) lo = mid; else hi = mid; } else { if (inside) hi = mid; else lo = mid; }
    }
    return dir === 1 ? lo : hi;
  }

  const beltAt = (x: number) => sectionAt(x).yc;
  const roofAt = (x: number) => sectionAt(x).yt;

  function stationList(N = 210) {
    const xs: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
      xs.push(-DIM.half + 2 * DIM.half * (0.55 * t + 0.45 * eased));
    }
    for (const [x0, x1] of DOORS) for (const e of [x0, x1]) xs.push(e - GAP_X, e + GAP_X);
    for (const d of spec.dense ?? []) xs.push(d);
    xs.push(COWL_X - 0.006, COWL_X + 0.006);
    xs.sort((a, b) => a - b);
    return xs.filter((x, i) => i === 0 || x - xs[i - 1] > 1e-4);
  }

  function phiList(lower = 44, upper = 60) {
    const out: number[] = [];
    for (let j = 0; j <= lower; j++) out.push(-Math.PI / 2 + (Math.PI / 2) * (j / lower));
    for (let j = 1; j <= upper; j++) out.push((Math.PI / 2) * (j / upper));
    for (const p of [PHI_SILL, PHI_TOP]) out.push(p - PHI_GAP, p + PHI_GAP);
    out.sort((a, b) => a - b);
    return out.filter((p, i) => i === 0 || p - out[i - 1] > 1e-4);
  }

  /** `detail` < 1 builds a lighter shell (traffic cars); 1 is the full showroom model. */
  function buildBody(detail = 1): BodyGeometry {
    const xs = stationList(Math.max(40, Math.round(210 * detail)));
    const phis = phiList(Math.max(10, Math.round(44 * detail)), Math.max(12, Math.round(60 * detail)));
    const S = phis.length - 1; // half-ring has S+1 points: bottom centre … top centre
    const ring = 2 * S; // full ring (bottom and top centre shared)
    const ringPhi = (r: number) => (r <= S ? phis[r] : phis[2 * S - r]);
    const ringSide = (r: number) => (r <= S ? 1 : -1);

    const pos = new Float32Array(xs.length * ring * 3);
    const uv = new Float32Array(xs.length * ring * 2);
    xs.forEach((x, i) => {
      const s = sectionAt(x);
      for (let r = 0; r < ring; r++) {
        const [z, y] = sectionPoint(s, ringPhi(r));
        const o = (i * ring + r) * 3;
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z * ringSide(r);
        uv[(i * ring + r) * 2] = x * 3;
        uv[(i * ring + r) * 2 + 1] = ((ringPhi(r) + Math.PI / 2) / Math.PI) * 4.5 * ringSide(r);
      }
    });

    // Wheel arches: snap side vertices that fall inside an arch onto the arch circle, so
    // the opening edge is a smooth curve instead of a staircase of whole triangles.
    const insideArch = new Uint8Array(xs.length * ring);
    for (let k = 0; k < xs.length * ring; k++) {
      const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
      if (Math.abs(z) < 0.45 || y > DIM.archY + DIM.archR + 0.02) continue;
      for (const ax of [DIM.axleF, DIM.axleR]) {
        const dx = x - ax, dy = y - DIM.archY, d = Math.hypot(dx, dy);
        if (d < DIM.archR && d > 1e-6) {
          insideArch[k] = 1;
          const nx = ax + (dx / d) * DIM.archR, ny = DIM.archY + (dy / d) * DIM.archR;
          const w = halfWidthAt(nx, ny);
          pos[k * 3] = nx; pos[k * 3 + 1] = ny; pos[k * 3 + 2] = Math.sign(z) * (w > 0 ? w : Math.abs(z));
        }
      }
    }

    // All quads first, to get smooth normals across every panel and seam.
    const all: number[] = [];
    const quads: { a: number; b: number; c: number; d: number; i: number; r: number }[] = [];
    for (let i = 0; i < xs.length - 1; i++) {
      for (let r = 0; r < ring; r++) {
        const r2 = (r + 1) % ring;
        const a = i * ring + r, b = (i + 1) * ring + r, c = (i + 1) * ring + r2, d = i * ring + r2;
        // Winding chosen so normals face outward on the +Z side and the -Z side alike.
        all.push(a, b, d, b, c, d);
        quads.push({ a, b, c, d, i, r });
      }
    }
    const position = new THREE.BufferAttribute(pos, 3);
    const uvAttr = new THREE.BufferAttribute(uv, 2);
    const full = new THREE.BufferGeometry();
    full.setAttribute("position", position);
    full.setIndex(all);
    full.computeVertexNormals();
    const normal = full.getAttribute("normal") as THREE.BufferAttribute;
    for (let k = 0; k < normal.count; k++) {
      if (!Number.isFinite(normal.getX(k)) || !Number.isFinite(normal.getY(k)) || !Number.isFinite(normal.getZ(k)) ) normal.setXYZ(k, 0, 1, 0);
    }
    full.dispose();

    const slots: number[][] = [[], [], [], [], []];
    const doorTris = new Map<string, number[][]>();
    for (const side of [1, -1]) DOORS.forEach((_, i) => doorTris.set(`${side}:${i}`, [[], []]));
    const cabinIdx: number[] = [];
    const headlinerIdx: number[] = [];
    const p = new THREE.Vector3(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const v = (k: number) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);

    for (const q of quads) {
      const xc = (xs[q.i] + xs[q.i + 1]) / 2;
      const r2 = (q.r + 1) % ring;
      const phiC = (ringPhi(q.r) + ringPhi(r2)) / 2;
      const side = ringSide(q.r) === ringSide(r2) ? ringSide(q.r) : 0;
      const A = v(q.a), B = v(q.b), C = v(q.c), D = v(q.d);
      p.copy(A).add(B).add(C).add(D).multiplyScalar(0.25);
      e1.subVectors(C, A); e2.subVectors(B, D);
      n.crossVectors(e2, e1).normalize();
      if (!Number.isFinite(n.x)) n.set(0, 1, 0);
      const tris = [q.a, q.b, q.d, q.b, q.c, q.d];

      // Wheel arches: drop quads whose corners all fell inside an arch (now collapsed on its edge).
      if (insideArch[q.a] && insideArch[q.b] && insideArch[q.c] && insideArch[q.d]) continue;

      const doorIdx = DOORS.findIndex(([x0, x1]) => xc > x0 + GAP_X && xc < x1 - GAP_X);
      const inDoorX = doorIdx >= 0;
      const inDoorPhi = phiC > PHI_SILL + PHI_GAP && phiC < PHI_TOP - PHI_GAP;
      const aboveBelt = phiC > 0.03;
      const inCabin = xc > BACKLIGHT_X && xc < COWL_X;

      // Cabin tub below the belt and headliner over the roof panel, for the interior.
      const headliner = phiC > PHI_TOP + PHI_GAP && xc < HEADER_X && xc > BACKLIGHT_TOP_X;
      if (inCabin && xc < 0.75 && phiC < 0 && phiC > -1.4) cabinIdx.push(...tris);
      if (headliner) headlinerIdx.push(...tris);

      if (side !== 0 && inDoorX && inDoorPhi) {
        doorTris.get(`${side}:${doorIdx}`)![aboveBelt ? 1 : 0].push(...tris);
        continue;
      }

      const doorGapX = DOORS.some(([x0, x1]) => Math.abs(xc - x0) < GAP_X || Math.abs(xc - x1) < GAP_X) && phiC > PHI_SILL - PHI_GAP && phiC < PHI_TOP + PHI_GAP;
      const doorGapPhi = (Math.abs(phiC - PHI_SILL) < PHI_GAP || Math.abs(phiC - PHI_TOP) < PHI_GAP) && DOORS.some(([x0, x1]) => xc > x0 - GAP_X && xc < x1 + GAP_X) && side !== 0;
      const cowl = Math.abs(xc - COWL_X) < 0.006 && phiC > 0;

      // Panel layout in (x, φ) parameter space gives crisp, straight panel edges.
      const roofZone = phiC > PHI_TOP + PHI_GAP;
      const pillarBand = phiC > PHI_TOP - 0.1 && phiC < PHI_TOP + 0.1;

      let slot: Slot = SLOT.paint;
      if (doorGapX || doorGapPhi || cowl) slot = SLOT.satinBlack;
      else if (phiC < PHI_SKIRT) slot = SLOT.satinBlack;
      else if (aboveBelt && inCabin) {
        if (roofZone) {
          if (xc > HEADER_X) slot = SLOT.glass; // windscreen
          else if (xc < BACKLIGHT_TOP_X) slot = SLOT.glass; // rear screen
          else slot = SLOT.roof;
        } else if (xc > HEADER_X && pillarBand) slot = SLOT.glossBlack; // A-pillar
        else if (xc < BACKLIGHT_TOP_X && pillarBand) slot = SLOT.paint; // C-pillar sail
        else if (xc < QUARTER_END_X) slot = SLOT.paint; // rear quarter
        else if (DOORS.some(([x0]) => xc < x0 - GAP_X && xc > x0 - 0.1)) slot = SLOT.glossBlack; // B / C pillars
        else slot = SLOT.glass; // side glass
      }
      slots[slot].push(...tris);
    }

    const withGroups = (lists: number[][]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", position);
      g.setAttribute("normal", normal);
      g.setAttribute("uv", uvAttr);
      const idx: number[] = [];
      lists.forEach((list, m) => { g.addGroup(idx.length, list.length, m); for (const k of list) idx.push(k); });
      g.setIndex(idx);
      g.computeBoundingSphere();
      return g;
    };

    const body = withGroups(slots);
    const doors = ([1, -1] as const).flatMap((side) => DOORS.map(([x0, x1], index) => {
      const s = sectionAt(x1);
      const hingeZ = halfWidthAt(x1, (s.yb + s.yc) / 2) * side * 0.97;
      return { side, index, x0, geometry: withGroups(doorTris.get(`${side}:${index}`)!), hinge: new THREE.Vector3(x1 - 0.015, 0, hingeZ) };
    }));

    // Interior shell: same surface pulled inward so it sits inside the body.
    const cabinPos = new Float32Array(pos.length);
    for (let k = 0; k < pos.length; k += 3) {
      cabinPos[k] = pos[k] * 0.985;
      cabinPos[k + 1] = pos[k + 1] * 0.985 + 0.012;
      cabinPos[k + 2] = pos[k + 2] * 0.94;
    }
    const cabin = new THREE.BufferGeometry();
    cabin.setAttribute("position", new THREE.BufferAttribute(cabinPos, 3));
    cabin.setAttribute("normal", normal);
    cabin.setIndex([...cabinIdx, ...headlinerIdx]);
    cabin.addGroup(0, cabinIdx.length, 0);
    cabin.addGroup(cabinIdx.length, headlinerIdx.length, 1);
    cabin.computeBoundingSphere();

    return {
      body, doors, cabin,
      dispose: () => { body.dispose(); cabin.dispose(); doors.forEach((d) => d.geometry.dispose()); },
    };
  }

  /** Points across the nose (dir 1) or tail (dir −1) at height y, pushed out by `offset`. */
  function acrossEnd(y: number, zMax: number, dir: 1 | -1, offset = 0.004, count = 40) {
    const pts: THREE.Vector3[] = [];
    // Never wrap past the corner onto the body side.
    zMax = Math.min(zMax, 0.96 * halfWidthAt(dir * (DIM.half - 0.16), y));
    for (let k = 0; k <= count; k++) {
      const z = -zMax + (2 * zMax * k) / count;
      pts.push(new THREE.Vector3(endX(y, z, dir) + offset * dir, y, z));
    }
    return pts;
  }

  /** A curved panel lying on the nose or tail, between heights y0..y1 and |z| ≤ zMax. */
  function endPatch(y0: number, y1: number, z0: number | ((v: number) => number), z1: number | ((v: number) => number), dir: 1 | -1, offset = 0.003, ny = 10, nz = 40) {
    const Z0 = typeof z0 === "number" ? () => z0 : z0, Z1 = typeof z1 === "number" ? () => z1 : z1;
    const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
    for (let a = 0; a <= ny; a++) {
      const y = y0 + ((y1 - y0) * a) / ny;
      for (let b = 0; b <= nz; b++) {
        const lim = 0.96 * halfWidthAt(dir * (DIM.half - 0.16), y);
        const za = Z0(a / ny), zb = Z1(a / ny);
        const z = Math.max(-lim, Math.min(lim, za + ((zb - za) * b) / nz));
        verts.push(endX(y, z, dir) + offset * dir, y, z);
        uvs.push(b / nz, a / ny);
      }
    }
    for (let a = 0; a < ny; a++) for (let b = 0; b < nz; b++) {
      const i0 = a * (nz + 1) + b, i1 = i0 + 1, i2 = i0 + nz + 1, i3 = i2 + 1;
      if (dir === 1) idx.push(i0, i2, i1, i1, i2, i3); else idx.push(i0, i1, i2, i1, i3, i2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /** Satin cladding flare that follows the body surface around a wheel arch. */
  function archFlare(axleX: number, side: 1 | -1, width = 0.04, segs = 64) {
    const theta0 = Math.asin(Math.max(-0.95, (archBottom(axleX) + 0.03 - DIM.archY) / DIM.archR));
    const verts: number[] = [], idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = theta0 + ((Math.PI - 2 * theta0) * i) / segs;
      for (const r of [DIM.archR - 0.004, DIM.archR + width]) {
        const x = axleX + Math.cos(t) * r, y = DIM.archY + Math.sin(t) * r;
        // Never sample below the sill, where the section narrows to nothing.
        const w = halfWidthAt(x, Math.max(y, sectionAt(x).yb + 0.06));
        verts.push(x, y, side * (w + 0.0025));
      }
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      if (side === 1) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /** Height of the upper surface (roof, glass, hood) at station x and lateral offset z. */
  function topY(x: number, z: number) {
    const s = sectionAt(x);
    if (Math.abs(z) >= halfWidthAt(x, s.yc)) return s.yc;
    let lo = s.yc, hi = s.yt;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2;
      if (halfWidthAt(x, mid) >= Math.abs(z)) lo = mid; else hi = mid;
    }
    return lo;
  }

  return { spec, DIM, sectionAt, halfWidthAt, endX, beltAt, roofAt, topY, floorY, archBottom, buildBody, acrossEnd, endPatch, archFlare };
}

export type BodyKit = ReturnType<typeof createBodyKit>;
