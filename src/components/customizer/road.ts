/**
 * Phase 26 city road layout (three-free). A four-lane boulevard along X with
 * left-hand traffic (India): +X traffic uses the −Z half, oncoming traffic the +Z half.
 * The street repeats every PERIOD metres, so drives wrap seamlessly and never end.
 */
export const ROAD = {
  halfWidth: 7,
  /** Lane centres: two +X lanes (−Z side) and two −X lanes (+Z side). */
  lanes: [-5.25, -1.75, 1.75, 5.25] as const,
  /** The player's default lane (left lane of the +X carriageway, next to the centre line). */
  playerLane: -1.75,
  kerb: 7.2,
  sidewalk: [7.3, 11.5] as [number, number],
  buildingFront: 12.5,
  PERIOD: 600,
};

/** Direction of travel for a lane: +1 along +X (−Z side), −1 along −X. */
export const laneDir = (z: number) => (z < 0 ? 1 : -1);

/** Wraps a road coordinate into [−PERIOD/2, PERIOD/2). */
export const wrapRoad = (x: number) => {
  const P = ROAD.PERIOD;
  return ((((x + P / 2) % P) + P) % P) - P / 2;
};

/* ---------------------------------------------------------------- Phase 31: junctions */

/** Junction centres within one street period (they coincide with the zebra crossings). */
export const JUNCTIONS = [-225, -75, 75, 225] as const;
export const SPEED_LIMIT_KMH = 50;
/** Stop line distance before a junction centre, along the direction of travel. */
export const STOP_LINE = 4.5;
const CYCLE = { green: 15, yellow: 3, red: 12 };
export const SIGNAL_PERIOD = CYCLE.green + CYCLE.yellow + CYCLE.red;

export type Signal = "green" | "yellow" | "red";

/** Main-road signal at junction `j` (index) at time `t` seconds; junctions are staggered. */
export function signalAt(j: number, t: number): Signal {
  const p = (((t + j * 7.5) % SIGNAL_PERIOD) + SIGNAL_PERIOD) % SIGNAL_PERIOD;
  return p < CYCLE.green ? "green" : p < CYCLE.green + CYCLE.yellow ? "yellow" : "red";
}

/** Progress 0…1 through the red phase (pedestrians cross while the main road is red). */
export function redProgress(j: number, t: number) {
  const p = (((t + j * 7.5) % SIGNAL_PERIOD) + SIGNAL_PERIOD) % SIGNAL_PERIOD;
  const start = CYCLE.green + CYCLE.yellow;
  return p < start ? -1 : (p - start) / CYCLE.red;
}

/**
 * The next stop line ahead of a vehicle at `x` travelling in `dir`: junction index and
 * distance (m) to the line, accounting for the repeating street.
 */
export function nextStopLine(x: number, dir: 1 | -1) {
  let best = { j: 0, dist: Infinity, junctionX: 0 };
  for (let j = 0; j < JUNCTIONS.length; j++) {
    for (const k of [-1, 0, 1]) {
      const jx = JUNCTIONS[j] + k * ROAD.PERIOD + Math.round((x - JUNCTIONS[j]) / ROAD.PERIOD) * ROAD.PERIOD;
      const line = jx - dir * STOP_LINE;
      const d = (line - x) * dir;
      if (d > -0.5 && d < best.dist) best = { j, dist: d, junctionX: jx };
    }
  }
  return best;
}

/* ---------------------------------------------------------------- Phase 34: chargers */

/** EV charging bays (road X within one period), in the outer +X lane beside the left kerb. */
export const CHARGERS = [150, -150] as const;
export const CHARGE_LANE = -5.25;
export function atCharger(x: number, z: number) {
  return Math.abs(z - CHARGE_LANE) < 1.3 && CHARGERS.some((c) => Math.abs(wrapRoad(x - c)) < 5);
}
