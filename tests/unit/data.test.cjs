/* Browser-data helpers: share links, backups and the trip log are validated on load. */
const { encodeLook, decodeLook, sanitizeLook } = require("@/lib/saved-looks");
const { parseBackup, BACKUP_APP } = require("@/lib/backup");
const { addTrip, sanitizeTrip } = require("@/lib/trip-log");
const { estimatePrice } = require("@/lib/pricing");

const look = sanitizeLook({ id: "x", name: "Test", model: "van", paint: { name: "Red", hex: "#873F3D", finish: "Matte" }, wheel: "Sport", rim: "Bronze", trim: "Saddle", packageName: "Luxury", tint: 70, ambient: "#FFB86B", studio: { azimuth: 30, env: "Track", rain: true } });

test("Share link round-trips a configuration", () => { const back = decodeLook(encodeLook(look)); expect(back && back.model === "van" && back.paint.finish === "Matte" && back.studio.env === "Track"); });
test("Corrupt share links are rejected", () => { expect(decodeLook("not-base64!!") === null && decodeLook("x".repeat(7000)) === null); });
test("Unknown values are sanitised to safe defaults", () => { const l = sanitizeLook({ id: "a", name: "b", model: "rocket", paint: { hex: "red" }, studio: { azimuth: 999 } }); expect(l.model === "coupe" && l.paint.hex === "#E9E8E1" && l.studio.azimuth === 180); });
test("Backups must be KVL files", () => { let threw = false; try { parseBackup('{"app":"other","data":{}}'); } catch { threw = true; } expect(threw); });
test("Backups keep only kvl- JSON entries", () => { const b = parseBackup(JSON.stringify({ app: BACKUP_APP, version: 2, data: { "kvl-trips": "[]", "evil": "1", "kvl-bad": "{nope" } })); expect(Object.keys(b.data).join() === "kvl-trips"); });
test("Tiny drives are not logged; real ones are", () => { expect(addTrip([], { model: "coupe", env: "City", distanceM: 5, seconds: 3, topKmh: 4, laps: 0, bestLap: 0, auto: false }).length === 0); expect(addTrip([], { model: "coupe", env: "Track", distanceM: 900, seconds: 60, topKmh: 90, laps: 1, bestLap: 55, auto: true }).length === 1); });
test("Trip records are sanitised", () => { const t = sanitizeTrip({ id: "t", model: "nope", env: "Moon", distanceM: -5, topKmh: 9999 }); expect(t.model === "coupe" && t.env === "City" && t.distanceM === 0 && t.topKmh === 400); });
test("Demo price adds options on top of the base", () => { const base = estimatePrice({ model: "coupe", paint: { name: "P", hex: "#E9E8E1", finish: "Solid" }, rim: "Silver", wheel: "Aero", trim: "Charcoal", packageName: "Touring" }); const lux = estimatePrice({ ...look, packageName: "Luxury" }); expect(base === 2850000 && lux > base); });
