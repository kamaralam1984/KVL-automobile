/**
 * Phase 28 race circuit (three-free math). A closed Catmull-Rom loop through control
 * points, resampled to equal spacing, with the start/finish line at the origin facing +X.
 * Helpers find the nearest centre-line sample, so physics can tell track from grass and
 * count laps.
 */

/** Control points (x, z) in metres; the loop starts at the origin heading +X. */
const CTRL: [number, number][] = [
  [0, 0], [70, 0], [140, 4], [182, 34], [188, 86], [158, 122], [104, 128], [72, 106], [40, 96],
  [8, 120], [-48, 132], [-104, 112], [-132, 66], [-120, 22], [-70, 0],
];

export const TRACK = { halfWidth: 6, kerb: 1.1, wall: 17, samples: 720 };

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function build() {
  // Dense sampling along the spline, then resample by arc length.
  const dense: [number, number][] = [];
  const n = CTRL.length;
  for (let i = 0; i < n; i++) {
    const a = CTRL[(i - 1 + n) % n], b = CTRL[i], c = CTRL[(i + 1) % n], d = CTRL[(i + 2) % n];
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      dense.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]);
    }
  }
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const p = dense[i - 1], q = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const length = cum[cum.length - 1];
  const N = TRACK.samples, pts: { x: number; z: number; tx: number; tz: number }[] = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = (i / N) * length;
    while (cum[j + 1] < s) j++;
    const f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    const p = dense[j], q = dense[(j + 1) % dense.length];
    pts.push({ x: p[0] + (q[0] - p[0]) * f, z: p[1] + (q[1] - p[1]) * f, tx: 0, tz: 0 });
  }
  pts.forEach((p, i) => {
    const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    p.tx = dx / l; p.tz = dz / l;
  });
  return { pts, length };
}

export const TRACK_PATH = build();

/** Nearest centre-line sample, searching around a hint index (fast) or everywhere. */
export function nearestOnTrack(x: number, z: number, hint = -1) {
  const { pts } = TRACK_PATH, N = pts.length;
  let best = 0, bd = Infinity;
  const scan = (i: number) => { const p = pts[(i + N) % N], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = (i + N) % N; } };
  if (hint < 0) for (let i = 0; i < N; i++) scan(i);
  else for (let i = hint - 40; i <= hint + 40; i++) scan(i);
  const p = pts[best];
  // Signed lateral offset: + to the right of the direction of travel.
  const side = (x - p.x) * -p.tz + (z - p.z) * p.tx;
  return { idx: best, dist: Math.sqrt(bd), side };
}

export const fmtLap = (s: number) => {
  if (!Number.isFinite(s) || s <= 0) return "—";
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, "0")}`;
};
