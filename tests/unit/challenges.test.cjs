/* Challenge scoring (pure state machine). */
const { startChallenge, stepChallenge, PARKING_BAY, SLALOM_CONES } = require("@/components/customizer/challenges");
const { JUNCTIONS, signalAt, SIGNAL_PERIOD } = require("@/components/customizer/road");
const base = { dist: 0, kmh: 0, gear: "D", x: 0, z: 0, h: 0, clock: 0, laneOffset: 0, bumps: 0, lap: 1, bestLap: 0, lastLap: 0, indicating: false };

test("Parking finishes when straight in the bay and in P", () => {
  let c = startChallenge("parking", 0);
  c = stepChallenge(c, { ...base, x: 0, z: 0 }, 1);
  c = stepChallenge(c, { ...base, x: PARKING_BAY.x + 0.1, z: PARKING_BAY.z, h: Math.PI / 2, gear: "P" }, 20);
  expect(c.status === "done" && c.score >= 80 && c.medal, `score ${c.score}`);
});
test("Parking does not finish outside the bay", () => {
  let c = startChallenge("parking", 0);
  c = stepChallenge(c, { ...base, x: 3, z: 0, gear: "P" }, 5);
  expect(c.status === "running");
});
test("Slalom: clean weave scores well, cone hits cost time", () => {
  const run = (hit) => {
    let c = startChallenge("slalom", 0), t = 0, x = 0;
    c = stepChallenge(c, { ...base, x }, t);
    while (x < 165) {
      x += 1.5; t += 0.12;
      const gate = SLALOM_CONES.findIndex((g) => g.x > x - 8);
      const z = hit && gate === 2 ? 0 : (gate % 2 === 0 ? -1.6 : 1.6);
      c = stepChallenge(c, { ...base, x, z, kmh: 45 }, t);
      if (c.status === "done") break;
    }
    return c;
  };
  const clean = run(false), messy = run(true);
  expect(clean.status === "done" && clean.penalties.length === 0, JSON.stringify(clean.penalties));
  expect(messy.score < clean.score && messy.penalties.length > 0);
});
test("Lap challenge grades the first completed lap", () => {
  let c = startChallenge("lap", 0);
  c = stepChallenge(c, { ...base, lap: 1 }, 1);
  c = stepChallenge(c, { ...base, lap: 2, lastLap: 49.5 }, 52);
  expect(c.status === "done" && c.medal === "gold");
});
test("Driving test penalises running a red light and passes a clean drive", () => {
  // Find a time when junction 2 (x = 75) is red.
  let tRed = 0; while (signalAt(2, tRed) !== "red") tRed += 0.5;
  const line = JUNCTIONS[2] - 4.5;
  let c = startChallenge("test", 0);
  c = stepChallenge(c, { ...base, x: line - 2, dist: 0, clock: tRed }, 1);
  c = stepChallenge(c, { ...base, x: line + 2, dist: 4, clock: tRed + 0.2, kmh: 30 }, 1.2);
  expect(c.penalties.some((p) => p.text.includes("red")), JSON.stringify(c.penalties));
  let ok = startChallenge("test", 0);
  ok = stepChallenge(ok, { ...base, dist: 0 }, 1);
  ok = stepChallenge(ok, { ...base, x: 10, dist: 610, kmh: 40 }, 60);
  expect(ok.status === "done" && ok.passed && ok.score === 100);
  expect(SIGNAL_PERIOD === 30);
});
