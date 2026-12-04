/**
 * Phase 33 challenges and driving school (three-free, pure): parking, cone slalom, lap
 * challenge and a city driving test. A challenge is a small state machine fed with drive
 * telemetry; it returns progress, penalties, a 0–100 score and a medal. Best scores are
 * kept in this browser ("kvl-challenges"). Simulation scoring only — not a licence test.
 */
import type { StudioEnv } from "@/components/customizer/options";
import { nextStopLine, signalAt, SPEED_LIMIT_KMH } from "@/components/customizer/road";

export type ChallengeId = "parking" | "slalom" | "lap" | "test";
export type Medal = "gold" | "silver" | "bronze" | null;

export const CHALLENGES: Record<ChallengeId, { title: string; env: StudioEnv; goal: string }> = {
  parking: { title: "Parking", env: "Garage", goal: "Park inside the lit bay, nose in or out, straight, then select P." },
  slalom: { title: "Cone slalom", env: "Desert", goal: "Weave through the cones to the finish at 160 m. Each hit cone or missed gate adds time." },
  lap: { title: "Lap challenge", env: "Track", goal: "Set the fastest lap you can. Gold under 50 s, silver under 56 s, bronze under 64 s." },
  test: { title: "Driving test", env: "City", goal: "Drive 600 m: stop at red lights, keep to 50 km/h, stay in lane (indicate to change) and avoid collisions." },
};

/** Parking bay in the garage (between the bay lines). */
export const PARKING_BAY = { x: 0.4, z: -3.8, w: 2.4, l: 5 };
/** Slalom cones along the desert road; even cones are passed on the left (−Z), odd on the right. */
export const SLALOM_CONES = Array.from({ length: 9 }, (_, i) => ({ x: 25 + i * 15, z: 0 }));
export const SLALOM_FINISH = 160;
export const TEST_DISTANCE = 600;

export type Sample = { dist: number; kmh: number; gear: string; x: number; z: number; h: number; clock: number; laneOffset: number; bumps: number; lap: number; bestLap: number; lastLap: number; indicating: boolean };
export type Penalty = { at: number; text: string; points: number };
export type ChallengeState = {
  id: ChallengeId; status: "running" | "done"; started: number; elapsed: number;
  penalties: Penalty[]; score: number; medal: Medal; passed: boolean; message: string;
  // internal
  last?: Sample; settled?: number; gate?: number; startBumps?: number; lastSpeedPenalty?: number; lastLanePenalty?: number; startDist?: number;
};

const medalFor = (score: number): Medal => (score >= 90 ? "gold" : score >= 75 ? "silver" : score >= 60 ? "bronze" : null);
const angleDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function startChallenge(id: ChallengeId, now: number): ChallengeState {
  return { id, status: "running", started: now, elapsed: 0, penalties: [], score: 0, medal: null, passed: false, message: CHALLENGES[id].goal, gate: 0 };
}

/** Advances a running challenge with one telemetry sample taken at time `now` (s). */
export function stepChallenge(st: ChallengeState, s: Sample, now: number): ChallengeState {
  if (st.status !== "running") return st;
  const c: ChallengeState = { ...st, penalties: [...st.penalties], elapsed: now - st.started };
  if (c.startBumps === undefined) c.startBumps = s.bumps;
  if (c.startDist === undefined) c.startDist = s.dist;
  const prev = st.last ?? s;
  const pen = (text: string, points: number) => c.penalties.push({ at: c.elapsed, text, points });

  if (s.bumps > (prev.bumps ?? s.bumps)) pen("Collision", c.id === "slalom" ? 3 : 15);

  switch (c.id) {
    case "parking": {
      const dx = Math.abs(s.x - PARKING_BAY.x), dz = Math.abs(s.z - PARKING_BAY.z);
      const straight = Math.min(angleDiff(s.h, Math.PI / 2), angleDiff(s.h, -Math.PI / 2));
      const inside = dx < 0.45 && dz < 0.6 && straight < (8 * Math.PI) / 180;
      c.message = inside ? "In the bay — stop and select P." : `Bay: ${Math.hypot(dx, dz).toFixed(1)} m away`;
      if (inside && s.kmh < 0.5 && s.gear === "P") {
        const acc = Math.max(0, 1 - (dx / 0.45 + dz / 0.6 + straight / ((8 * Math.PI) / 180)) / 3);
        const timeLoss = Math.max(0, c.elapsed - 25) * 0.8;
        const pens = c.penalties.reduce((n, p) => n + p.points, 0);
        return finish(c, Math.round(70 + acc * 30 - timeLoss - pens), `Parked in ${c.elapsed.toFixed(1)} s.`);
      }
      break;
    }
    case "slalom": {
      const gate = c.gate ?? 0;
      if (gate < SLALOM_CONES.length && prev.x < SLALOM_CONES[gate].x && s.x >= SLALOM_CONES[gate].x) {
        const wantLeft = gate % 2 === 0, left = s.z < SLALOM_CONES[gate].z;
        if (wantLeft !== left) pen(`Missed gate ${gate + 1}`, 5);
        c.gate = gate + 1;
      }
      for (const cone of SLALOM_CONES) if (Math.hypot(s.x - cone.x, s.z - cone.z) < 0.9 && Math.hypot(prev.x - cone.x, prev.z - cone.z) >= 0.9) pen("Hit a cone", 3);
      c.message = `Gate ${Math.min((c.gate ?? 0) + 1, SLALOM_CONES.length)} / ${SLALOM_CONES.length}`;
      if (s.x >= SLALOM_FINISH) {
        const total = c.elapsed + c.penalties.reduce((n, p) => n + p.points, 0);
        return finish(c, Math.round(Math.max(0, Math.min(100, 100 - (total - 14) * 2.5))), `Time ${c.elapsed.toFixed(1)} s + ${(total - c.elapsed).toFixed(0)} s penalties.`);
      }
      break;
    }
    case "lap": {
      c.message = s.lap > 1 ? `Lap ${s.lap}` : "Cross the line to set a lap";
      if (s.lastLap > 0 && s.lap > (prev.lap ?? 1)) {
        const lap = s.lastLap;
        const score = lap <= 50 ? 95 : lap <= 56 ? 80 : lap <= 64 ? 65 : Math.max(20, Math.round(65 - (lap - 64) * 2));
        return finish(c, score, `Lap time ${lap.toFixed(1)} s.`);
      }
      break;
    }
    case "test": {
      // Red-light check: crossing a stop line while the main-road signal is not green.
      const line = nextStopLine(prev.x, 1);
      if (line.dist < 40 && s.x - prev.x < 50 && prev.x <= line.junctionX - 4.5 && s.x > line.junctionX - 4.5) {
        const sig = signalAt(line.j, s.clock);
        if (sig === "red") pen("Ran a red light", 25); else if (sig === "yellow") pen("Crossed on yellow", 5);
      }
      if (s.kmh > SPEED_LIMIT_KMH + 5 && c.elapsed - (c.lastSpeedPenalty ?? -10) > 3) { pen(`Speeding (${Math.round(s.kmh)} km/h)`, 5); c.lastSpeedPenalty = c.elapsed; }
      if (!s.indicating && s.kmh > 20 && Math.abs(s.laneOffset) > 1.25 && c.elapsed - (c.lastLanePenalty ?? -10) > 4) { pen("Left the lane without indicating", 5); c.lastLanePenalty = c.elapsed; }
      const done = s.dist - (c.startDist ?? 0);
      c.message = `${Math.max(0, Math.round(TEST_DISTANCE - done))} m to go`;
      if (done >= TEST_DISTANCE) {
        const score = Math.max(0, 100 - c.penalties.reduce((n, p) => n + p.points, 0));
        return finish(c, score, score >= 70 ? "Test passed." : "Test not passed — 70 points needed.");
      }
      break;
    }
  }
  c.last = s;
  return c;
}

function finish(c: ChallengeState, score: number, message: string): ChallengeState {
  const sc = Math.max(0, Math.min(100, score));
  return { ...c, status: "done", score: sc, medal: medalFor(sc), passed: c.id === "test" ? sc >= 70 : sc >= 60, message };
}

export const BEST_KEY = "kvl-challenges";
export function loadBest(): Partial<Record<ChallengeId, number>> {
  try {
    const v = JSON.parse(localStorage.getItem(BEST_KEY) ?? "{}") as Record<string, unknown>;
    const out: Partial<Record<ChallengeId, number>> = {};
    (Object.keys(CHALLENGES) as ChallengeId[]).forEach((k) => { const n = Number(v[k]); if (Number.isFinite(n)) out[k] = Math.max(0, Math.min(100, Math.round(n))); });
    return out;
  } catch { return {}; }
}
export function saveBest(id: ChallengeId, score: number) {
  const b = loadBest();
  if ((b[id] ?? -1) < score) { b[id] = score; try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch { /* storage unavailable */ } }
  return b;
}
