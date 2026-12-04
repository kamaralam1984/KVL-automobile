# KVL AUTO STUDIO — Phase 1

**Foundation & KNOB Engine**  
2027 Modern Light Luxury · Precision Machinery · Human-designed UI

## Phase 1 deliverables
- Next.js App Router foundation
- Premium light-luxury responsive shell
- SVG + TypeScript rotary knob engine
- Sliders, switches and instrument readings
- Central Zustand vehicle state
- Live demo playground with reset
- 12 navigable module routes
- Keyboard, pointer and touch-friendly controls

All vehicle values in this release are **simulation/demo values**, not live OBD or vehicle telemetry. No physical vehicle control is implemented.

## Requirements
- Node.js 20.9+
- npm

## Run locally
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open http://localhost:3000 (or pass `-p 3123` if port 3000 is taken)

## Verify
```bash
npm run typecheck
npm run build
```

## GitHub
Create a private GitHub repository named `kvl-auto-studio`, then:
```bash
git init
git add .
git commit -m "feat: KVL AUTO STUDIO Phase 1 foundation and knob engine"
gh repo create kvl-auto-studio --private --source=. --remote=origin --push
```

## Routes
`/` Overview · `/dashboard` Digital Dashboard · `/engine` Engine Studio · `/ev` EV Control · `/customizer` Car Customizer · `/driving` Driving Simulator · `/finance` Finance · `/maintenance` Maintenance · `/compare` Compare · `/garage` Garage · `/knob-playground` KNOB Playground · `/settings` Settings

## Architecture
- `src/store/vehicle-store.ts`: central vehicle state
- `src/engines/knob-engine.ts`: reusable knob math and normalization
- `src/components/controls/`: rotary knob, slider and toggle
- `src/components/layout/`: application shell and navigation
- `src/app/`: routes

## Phase 1 limitations
- Vehicle state is local browser state only.
- No backend, authentication, cloud sync or OBD connection.
- Customizer and driving pages are foundation/demo surfaces, not production 3D or physics simulations.
- KNOB engine currently drives the demo vehicle state; it does not connect to physical peripherals or vehicle ECUs.

## Phase 2 — Digital Car Dashboard
- Dual SVG instrument gauges: speed and RPM.
- Fuel, engine-temperature and throttle indicators.
- Gear selector and ignition simulation.
- Demo-only warning states with clear disclaimers.
- Dashboard and Phase 1 KNOB controls share the same Zustand state.
- No OBD/ECU connection or physical vehicle control.

The dashboard is an interactive simulation interface, not a certified instrument cluster.

## Phase 3 — Engine Simulator
- Interactive start/stop engine state.
- Petrol/diesel illustrative curve selection and 1.0–4.0 L displacement setting.
- Throttle, load and ambient temperature controls.
- RPM response, estimated torque and power, illustrative fuel-rate display.
- SVG torque curve and operating point.
- All outputs are educational demo estimates; no ECU or physical engine is connected.


## Phase 4 — EV Control Studio
The `/ev` route now includes an interactive EV research simulator:
- Battery pack capacity and state-of-charge controls
- Estimated usable energy and driving range
- Eco / Normal / Sport drive profiles
- Motor peak power setting
- Regenerative braking strength control
- Battery temperature status indicator
- AC charging power and idealised charge-duration estimate
- Resettable model inputs and explicit simulation-only warnings

All outputs are simplified estimates. There is no live BMS, charger, OBD, ECU or physical vehicle connection. Range and charge-time estimates do not include real-world losses or environmental factors.


## Phase 5 — Interactive Car Customizer
The `/customizer` route now provides an interactive KVL-E GT concept configurator:
- Eight exterior paint choices with finish labels
- Aero, Sport and Classic wheel designs reflected in the preview
- Charcoal, Ivory and Saddle interior themes
- Touring, Luxury and Performance equipment packages
- Side, Front, Rear and Top illustrative SVG preview modes
- Live configuration summary and fictional estimate
- Reset and local-session save feedback

The preview is an original SVG illustration, not a production 3D CAD asset. View switching is discrete, not continuous 360-degree rotation. The price is fictional demo data. No vehicle ordering, cloud save, 3D model engine or physical vehicle integration is included.


## Phase 6 — Driving Simulator
The `/driving` route now includes an interactive local driving sandbox:
- Start / pause / reset simulation
- Test Circuit, City Loop and Open Road scene presets
- Keyboard controls: arrows for throttle/steering, Down or Space for brake
- Touch-friendly throttle, brake and steering sliders/buttons
- P/R/N/D gear selection
- Simplified speed and RPM response model
- Speed, RPM, elapsed time, distance and top-speed telemetry
- Shares vehicle speed, RPM and driver input values with the Zustand vehicle store

This is a simplified research/demo model, not validated vehicle dynamics or a driver-training tool. The scene is illustrative, with no collision, traffic or hazard simulation and no hardware/vehicle connectivity.


## Phase 7 — Finance & Maintenance Studio
Implemented functional local demo modules:
- `/finance`: EMI calculator with vehicle price, down payment, interest and tenure controls; petrol/diesel/EV running-cost estimator; annual ownership cost snapshot.
- `/maintenance`: odometer-based service interval planner, manual date reminder, add/delete service records, categories, notes and spend summary.
- INR formatting and adjustable assumptions throughout.

No lender, fuel-price, electricity-tariff, vehicle OEM or service-centre APIs are connected. Maintenance records and finance inputs are client-side demo state, not persistent database records. Calculations are estimates, not loan offers or manufacturer maintenance instructions.


## Phase 8 — Final Audit & Deployment Readiness
Added a release-readiness baseline:
- HTTP security headers and disabled `X-Powered-By`
- App-level error boundary and loading UI
- `/api/health` process health endpoint
- Application metadata and crawler defaults
- `npm run check` and `npm run audit` scripts
- `PHASE_8_FINAL_AUDIT.md` with verification status and deployment gates

Important: TypeScript, ESLint, production build, browser QA, security scans and live HTTPS header checks have not been executed in the package-preparation environment. The app is not certified production-ready. Read the Phase 8 audit report and complete every release gate before public deployment.


## Completion pass — 2026-12-04
All eight phases were reviewed against the Definition of Done in `CLAUDE.md` and tested in a browser.
- **Phase 1–2:** fixed a server/browser hydration mismatch in SVG knobs and meters (coordinates are now rounded); unique SVG gradient IDs per gauge.
- **Phase 3:** engine control buttons are readable on the dark panel; displacement slider is properly labelled.
- **Phase 4:** charge-time card now states the real range (current SoC → 100 %) and never shows "60 m".
- **Phase 5:** the customizer is a real-time WebGL 3D studio (original procedural Three.js model, orbit/zoom, camera presets, turntable, reduced-motion aware) with a labelled 2D fallback when WebGL is unavailable.
- **Phase 6:** driving controls start from the shared vehicle state; keyboard driving works after clicking Start (Space brakes instead of re-pressing the button); arrow keys no longer hijack sliders; touch pedals release on pointer cancel; clearer "Net pedal %" readout.
- **Phase 7:** finance inputs and the maintenance log are saved in this browser (validated on load); maintenance form has validation messages; deleting a record or resetting asks for confirmation; EV tariff is now adjustable.
- **Garage / Compare / Settings:** working, persisted locally, with export/import of garage backups.
- **Phase 8:** see `PHASE_8_FINAL_AUDIT.md` for the full verified gate list and what still needs a real deployment.


## Phase 9 — Realistic 3D vehicle
The `/customizer` car was rebuilt as an original, procedural, lofted body (`src/components/customizer/car-geometry.ts`):
- Superellipse cross-sections along smooth side/plan profiles: rounded sill, shoulder line, tumblehome greenhouse, rounded nose and tail, a concave door scallop.
- Panels laid out in surface-parameter space: windscreen, roof panel, rear screen, side glass, gloss-black A/B pillars, painted C-pillar, real door and cowl shut lines.
- Wheel arches with vertex snapping (smooth openings), arch liners and satin cladding flares.
- Two opening doors hinged at the front edge with interior door cards; firewall, bulkheads, headliner, seats, dashboard, display and a steering wheel that turns with the front wheels.
- Full-width LED front bar, slim lamp lenses with projector elements, full-width tail light, lower intake, diffuser, mirrors with indicator strips, shark-fin antenna.
- Detailed wheels: tread grooves, rim barrel and lip, three face designs (Aero turbine, Sport split-spoke, Classic five-spoke), lug nuts, brake disc, caliper.
- Clear-coat paint with metallic flake (normal map) and pearl iridescence; tinted glass; package details (Performance ducktail + red calipers + lower stance, Luxury panoramic roof + chrome belt line).

## Phase 10 — Advanced knob-driven 3D studio
A hardware console (`src/components/customizer/studio-console.tsx`) drives the live scene:
- **Camera:** Orbit, Elevation and Zoom metal knobs; SIDE / FRONT / REAR / TOP / CABIN keys; LCD readout. Dragging the 3D view moves the knobs too (two-way sync). CABIN puts the camera in the driver's seat.
- **Lighting:** Key-light angle and Exposure (EV) knobs; STUDIO / DUSK / NIGHT environments; Headlights switch (real spot lights); Floor reflection switch.
- **Vehicle:** Steering, Doors and Ride-height knobs; Hazards, Roll wheels and Turntable switches.
- Rendering is on demand (frames only while something changes or animates); contact shadows are baked per pose change; reduced-motion settles instantly and disables the turntable and rolling.
- The 3D code stays in a lazily loaded chunk (`/customizer` first load ≈ 119 kB); WebGL-less browsers still get the labelled 2D illustration.

Limitations: the car is an illustrative concept, not a CAD model or a real vehicle. Lighting/physics are visual only. Tested in headless Chromium with software WebGL (SwiftShader); real-GPU, Safari/iOS and low-end phone performance still need a manual pass.

## Phase 11 — Model bay: KVL range + licensed model import
- **Six original KVL body styles**, switchable from the Model Bay: KVL-E GT (coupé), Sedan, Hatch, SUV (7 seats), Pickup (crew cab with tonneau cover) and Van (8-seat MPV). All share one lofting generator (`body-specs.ts` → `createBodyKit` in `car-geometry.ts`) with style-specific doors (2 or 4), glasshouse, lamps, interior rows and wheel size. Every KVL body carries a gold-metal, LED-lit KVL badge front and rear, plus one on the steering-wheel hub.
- **Import your own model (.glb):** add a licensed 3D car file (e.g. from a manufacturer press kit or a marketplace licence). It is stored only in this browser (IndexedDB) and shown with its own materials, brand names and logos. You must confirm you have the right to use the file. Long axis auto-aligns forward, "Turn 90°" and a length slider fix orientation and scale. Draco/Meshopt compression is supported (decoders in `public/draco/`).
- The project never builds replicas of real manufacturers' cars or logos.

Limitations: imported models get camera, lighting, ride height and turntable only (no steering/doors/lamps/cabin). `.gltf` files with separate textures are not supported — use `.glb`.

## Phase 12 — Showroom realism
Every KVL body now has front and rear number plates with fictional studio text (e.g. "KVL GT 01", not a real registration), parked windscreen wipers, a black rubber belt seal (chrome on Luxury), a high-level third brake light, a Brake lights switch on the console (tail bar and stop lamp brighten), darker tinted glass, realistic door mirrors, and a soft occlusion shadow under the body. Gold LED "YUSUF" lettering sits on both front doors and swings with them.

## Phase 13 — Photo mode & saved looks
"Take photo (PNG)" downloads the current 3D view. "Save look" stores model, paint, wheels, rim, trim, package, tint, ambient light and the full studio set-up with a thumbnail in this browser's localStorage (max 12, sanitised on load). Looks can be loaded or deleted (with confirmation).

## Phase 14 — Paint & detail studio
Hardware knobs set any custom colour (hue, saturation, lightness); five finishes (Solid, Metallic, Pearl, Satin, Matte); rim finish (Silver, Black, Bronze); glass tint knob; cabin ambient LED light in five colours (best seen in CABIN view or NIGHT). Applies to KVL bodies only; imported models keep their own materials.

## Phase 15 — Release check
Typecheck, lint and production build pass; all 12 routes load without console errors or horizontal overflow on desktop and mobile; accessibility scan clean; customizer interactions (model switch, import, photo, saved looks, paint studio) verified in headless Chromium. Still to do before a public release: real-GPU, Safari/iOS and phone checks, and the deployed HTTPS checks in `PHASE_8_FINAL_AUDIT.md`.

## Phase 16 — Graphics quality
Console **GFX** group: Auto / Low / Medium / High / Ultra. Auto checks the device (software renderer → Low; touch, ≤4 cores or ≤4 GB → Medium; otherwise High). Quality sets pixel ratio, shadow-map size, reflection and contact-shadow resolution. An FPS readout shows frames per second while something moves (IDLE when still, because rendering is on demand).

## Phase 17 — Environments
Seven scenes: Studio, Showroom, Dusk, Night, City (street, buildings, lamps), Garage (pillars, strip lights, bays) and Desert (road, dunes, mesas). City and Desert follow a **Time of day** knob (sun height and colour, sky gradient, lit windows at night). **Wet ground** turns the floor into a glossy reflector.

## Phase 18 — Cinematic film
Four camera shots (Orbit reveal, Low sweep, Detail pass, Top drop), 6/10/15 s. Doors open and lights come on during the film. **Record video** saves the 3D view as WebM via MediaRecorder (desktop Chrome/Edge/Firefox; verified in Chromium on a real GPU — software-rendered/headless browsers produce no video data and the panel says so).

## Phase 19 — Compare & share
Compare any two configurations (current or saved) in a difference table and in two live 3D views. **Copy share link** encodes the configuration in the URL (`/customizer#look=…`); opening it restores the car. **Spec sheet** opens a printable page (save as PDF from the print dialog).

## Phase 20 — Release v1.0.0
See `CHANGELOG.md`, `DEPLOYMENT.md` and `QA_CHECKLIST.md`. Deployment needs the owner's hosting account; real-device checks are listed in the QA checklist.

## Phase 21 — AR & 3D export
The **AR & 3D export** panel downloads the configured KVL car as `.glb` (opens in any 3D viewer) or `.usdz` (iPhone/iPad Safari opens it in AR Quick Look). On Android phones with ARCore, **Start AR** (WebXR, HTTPS only) shows a ring on the floor; tap to place the car at real size. Exporters and AR code load only when used.

## Phase 22 — 3D test drive
**Start test drive** drives the selected KVL model in the City (or Desert/Garage). Keyboard: W/↑ accelerate, S/↓ brake (hold at a stop to reverse), A/D or ←/→ steer, C camera, Esc exit; on touch screens use the on-screen pedals. Chase and cabin cameras; wheels steer and roll live. Simple visual model — not validated vehicle physics.

## Phase 23 — Sound
**Studio sound** (off by default) synthesises sounds in the browser — motor hum and inverter whine that follow speed and throttle, wind at speed, door latch and thump, hazard ticks — with a volume knob.

## Phase 24 — Hindi / English
Language switch in the top bar (EN / हिंदी) and in Settings. A dictionary (`src/lib/i18n/hi.ts`) translates visible text, labels and placeholders on every page; switching back restores English. User-entered text is never changed.

## Phase 25 — Install as an app & full backup (v2.0.0)
The app is installable (web manifest + icons) and works offline after the first visit on the deployed HTTPS site (service worker, production builds only). **Settings → Language, app & backup** exports all browser-kept data (settings, garage, finance, maintenance, saved looks) to one JSON file and restores it after confirmation. Imported 3D model files are not part of the backup.

## Phase 26 — City road drive, traffic, autopilot, gears and interior
**Start test drive** now drives down a four-lane city boulevard (left-hand traffic) with moving traffic, zebra crossings, trees, lamps and buildings; the street repeats so the drive never ends. **Autopilot** (button or `O`) keeps the lane, holds the set speed and brakes for cars ahead. Gears **P / R / N / D** and **manual 1–6**; a draggable steering wheel, BRAKE and GO pedals that can be **locked**, and a **throttle-hold slider** that keeps the car moving. **Indicators** (`Q`/`E`, hazards `H`) blink on the car and cancel after the turn. Eight drive cameras (chase, driver, passenger, rear seat, dash, bonnet, wheel, top); the studio CABIN view offers driver, passenger, rear-seat and dash cameras. The cabin now has vents, cluster, gear selector, cup holders, pedals, mirror with a gold charm, sun visors, mats and stitching. All of it is a visual simulation — not validated vehicle dynamics.

## Phases 28–30 (v3.0.0)
- **Race track (Phase 28):** choose **TRACK** in the console and **Start test drive**. Lap timer (last / best), a ghost car of your best lap, body roll and pitch, tyre grip limit with skid marks and squeal, **RAIN** weather with wipers and lower grip. Autopilot drives the racing line.
- **Help & trip log (Phase 29):** press **?** on any page for tips or a guided tour; every test drive is saved to the **Trip log** with charts and a table.
- **Quality (Phase 30):** smaller 3D exports, far-traffic culling, **high-contrast mode** (Settings → Contrast), and an automated test suite:

```bash
npm run test:unit                      # 22 unit tests (physics, laps, data validation)
npm run build && npm start &           # then, in another shell:
python3 tests/e2e/smoke.py http://localhost:3000   # 24 route checks + accessibility
```
CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, build and the smoke test on every push and pull request once the project is on GitHub.

## Phases 31–35 (v4.0.0)
- **Living city:** traffic lights at junctions (traffic obeys them), pedestrians on zebra crossings, speed-limit signs, real street-lamp light at night.
- **Driver assist:** mini-map, live cabin screens, automatic reversing camera with parking sensors, lane-departure and over-speed warnings.
- **Challenges:** Parking, Cone slalom, Lap challenge and a City driving test, scored with medals; pick the route in the Test drive panel.
- **EV battery:** the drive uses the EV page's battery (charge, regen, mode), shows range, and charges in green EV bays.
- **Voice control:** say commands in English or Hindi (browser speech recognition; audio goes to the browser maker's service in Chrome/Edge; off by default).
- Exports are now about 2 MB (.glb) and 5.6 MB (.usdz).
