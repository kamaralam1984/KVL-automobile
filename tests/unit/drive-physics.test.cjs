/* Drive physics (pure stepDrive): gears, brakes, grip, autopilot on road and track, laps. */
const { stepDrive, newSim } = require("@/components/customizer/drive-rig");
const { nearestOnTrack } = require("@/components/customizer/track");

const cfg = (inp, extra = {}) => ({ auto: false, autoKmh: 50, road: true, half: 2.38, wheelbase: 2.9, bounds: 15, input: { current: { throttle: 0, brake: 0, steer: 0, gear: "D", manual: 1, ...inp } }, ...extra });
const run = (s, c, secs, cars = []) => { for (let t = 0; t < secs; t += 0.02) stepDrive(s, c, cars, 0.02); return s; };
const kmh = (v) => v * 3.6;

test("D gear: 0–100 km/h in 5–12 s, top speed 120–150 km/h", () => {
  const s = newSim(); let t100 = 0;
  for (let t = 0; t < 90; t += 0.02) { stepDrive(s, cfg({ throttle: 1 }, { road: false, bounds: 1e9 }), [], 0.02); if (!t100 && s.v >= 27.78) t100 = t; }
  expect(t100 > 5 && t100 < 12, `0-100 in ${t100.toFixed(1)} s`);
  expect(kmh(s.v) > 120 && kmh(s.v) < 150, `top ${kmh(s.v).toFixed(0)}`);
});
test("R gear reverses and is capped near 22 km/h", () => { const s = run(newSim(-1.75), cfg({ throttle: 1, gear: "R" }), 5); expect(s.v < -5 && s.v > -6.5 && s.x < 0); });
test("N gear gives no drive", () => { expect(run(newSim(-1.75), cfg({ throttle: 1, gear: "N" }), 5).v === 0); });
test("P gear stops and holds", () => { const s = run(newSim(-1.75), cfg({ throttle: 1 }), 5); run(s, cfg({ gear: "P" }), 3); expect(s.v === 0); });
test("Manual 2nd gear is limited to ~40 km/h", () => { const s = run(newSim(-1.75), cfg({ throttle: 1, gear: "M", manual: 2 }), 12); expect(kmh(s.v) <= 42 && kmh(s.v) > 32); });
test("Brakes stop the car without reversing", () => { const s = newSim(-1.75); s.v = 20; run(s, cfg({ brake: 1 }), 4); expect(s.v === 0); });
test("Autopilot holds 50 km/h in the lane", () => { const s = run(newSim(-1.75), cfg({}, { auto: true }), 20); expect(Math.abs(kmh(s.v) - 50) < 4 && Math.abs(s.z + 1.75) < 0.2); });
test("Autopilot follows a slow car without hitting it", () => {
  const s = newSim(-1.75); s.v = 13.9; const lead = [{ x: 30, z: -1.75, v: 4, dir: 1, half: 2.4, target: 4, lane: -1.75 }];
  for (let t = 0; t < 15; t += 0.02) { stepDrive(s, cfg({}, { auto: true }), lead, 0.02); lead[0].x += lead[0].v * 0.02; }
  expect(lead[0].x - s.x > 4.8 && Math.abs(s.v - 4) < 1.5);
});
test("City street wraps seamlessly", () => { const s = newSim(-1.75); s.x = 299; s.v = 10; let sh = 0; for (let t = 0; t < 1; t += 0.02) sh += stepDrive(s, cfg({ throttle: 0.5 }), [], 0.02); expect(sh === -600); });
test("Kerbs keep the car on the road", () => { const s = newSim(-6); s.v = 10; s.h = 0.3; run(s, cfg({ throttle: 0.5 }), 3); expect(Math.abs(s.z) <= 6.06); });
test("Full lock at speed makes the tyres skid", () => { const s = newSim(); s.v = 30; run(s, cfg({ steer: 1, throttle: 1 }, { road: false, bounds: 1e9 }), 0.5); expect(s.skid > 0.3); });
test("Rain reduces grip (wider turn)", () => {
  const d = newSim(), w = newSim(); d.v = w.v = 20;
  for (let t = 0; t < 2; t += 0.02) { stepDrive(d, cfg({ steer: 0.8, throttle: 0.4 }, { road: false, bounds: 1e9 }), [], 0.02); stepDrive(w, cfg({ steer: 0.8, throttle: 0.4 }, { road: false, bounds: 1e9, wet: true }), [], 0.02); }
  expect(Math.abs(w.h) < Math.abs(d.h));
});
test("Track autopilot laps the circuit without leaving it", () => {
  const s = newSim(); let off = 0;
  for (let t = 0; t < 200; t += 0.02) { stepDrive(s, cfg({}, { auto: true, autoKmh: 90, road: false, track: true, bounds: 1e9 }), [], 0.02); if (s.offTrack) off += 0.02; }
  expect(s.laps >= 2 && off < 2 && s.bestLap > 30, `laps ${s.laps}, off ${off.toFixed(1)} s, best ${s.bestLap}`);
});
test("Track barrier contains the car", () => { const s = newSim(); s.z = 30; s.v = 10; stepDrive(s, cfg({}, { road: false, track: true, bounds: 1e9 }), [], 0.02); expect(nearestOnTrack(s.x, s.z).dist <= 17.01); });

/* Phase 34 battery */
const bat = { capacity: 75, regen: 50, mode: "Normal" };
test("Cruising at 50 km/h uses a realistic 0.1–0.35 kWh/km", () => {
  const s = newSim(-1.75, 80);
  for (let t = 0; t < 120; t += 0.02) stepDrive(s, cfg({}, { auto: true, battery: bat }), [], 0.02);
  const used = (80 - s.soc) / 100 * 75, km = s.dist / 1000;
  expect(used / km > 0.1 && used / km < 0.35, `${(used / km).toFixed(3)} kWh/km over ${km.toFixed(2)} km`);
});
test("Regenerative braking puts energy back", () => {
  const a = newSim(-1.75, 50), b = newSim(-1.75, 50); a.v = b.v = 20;
  for (let t = 0; t < 3; t += 0.02) { stepDrive(a, cfg({ brake: 0.6 }, { battery: { ...bat, regen: 80 } }), [], 0.02); stepDrive(b, cfg({ brake: 0.6 }, { battery: { ...bat, regen: 0 } }), [], 0.02); }
  expect(a.soc > b.soc, `regen ${a.soc.toFixed(3)} vs none ${b.soc.toFixed(3)}`);
});
test("Stopping in a charging bay charges the battery", () => {
  const s = newSim(-5.25, 40); s.x = 150;
  for (let t = 0; t < 5; t += 0.02) stepDrive(s, cfg({ gear: "P" }, { battery: bat }), [], 0.02);
  expect(s.soc > 49 && s.charging === true, "soc " + s.soc.toFixed(1));
});
test("An empty battery gives no drive", () => {
  const s = newSim(-1.75, 0);
  for (let t = 0; t < 3; t += 0.02) stepDrive(s, cfg({ throttle: 1 }, { battery: bat }), [], 0.02);
  expect(Math.abs(s.v) < 0.01);
});
