# KVL AUTO STUDIO — Claude Project Instructions

Build a 2027 modern light-luxury automotive engineering studio. The UI must feel human-designed, precise, tactile, calm and premium — not like a generic AI dashboard.

## Non-negotiables
- Inspect existing code before edits. Preserve working features and data.
- Light-first palette: porcelain `#F4F3EF`, white `#FFFFFF`, graphite `#20252A`, muted slate `#737A80`, fine border `#DCDDD8`, restrained champagne/titanium `#A58B62`.
- Editorial hierarchy, deliberate whitespace, varied layouts, restrained shadows and fine borders.
- Avoid neon, random gradients, excessive glassmorphism, repetitive identical cards, emoji icons and decorative AI-style visuals.
- Use Lucide icons, tabular numerals for automotive readings, accessible controls and reduced-motion support.
- Clearly label demo/simulated values. Never claim simulated values are live vehicle data.
- Use real 3D rendering when calling an experience 3D; do not call a flat illustration 3D.
- Keep UI, vehicle domain state and knob engine logic separate.
- Use strict TypeScript, reusable components, semantic HTML and responsive desktop/tablet/mobile layouts.
- Test affected routes, interactions, lint, typecheck and production build. Report exactly what changed and what remains incomplete.

## Phase 1 scope
Foundation & KNOB Engine: Next.js App Router, premium shell, SVG + TypeScript rotary knob engine, sliders, switches, central vehicle state, responsive layout and demo playground. Mobile touch must work. Keep controls deterministic and testable.

## Vehicle state
`speed`, `rpm`, `fuelLevel`, `engineTemperature`, `gear`, `throttle`, `brake`, `steering`, `ignition`.

## Done means
Every visible control works; state is shared consistently; values and units are clear; keyboard and touch interactions work; demo data is labelled; no existing working feature is removed; typecheck and build pass.

## Phase 2 — Digital Car Dashboard
- Build an instrument-cluster experience driven by the shared Zustand vehicle state.
- Provide speedometer and tachometer gauges with clear units and accessible text labels.
- Provide fuel, engine temperature and throttle indicators.
- Add gear selector and ignition simulation toggle.
- Show warnings only from explicit demo thresholds; clearly state these are not real diagnostics.
- All telemetry must remain labelled DEMO / SIMULATED until a verified vehicle data adapter exists.
- Never add OBD, ECU, steering, throttle, braking or physical vehicle-control integration in this phase.

## Phase 3 — Engine Simulator
- Implement an interactive educational engine model with start/stop, throttle, load, engine type and displacement inputs.
- Show RPM, illustrative torque, estimated power, temperature and indicative fuel rate.
- Draw a responsive SVG torque curve with current operating point.
- Label every output as simulated/estimated. Document simplified formulas and limitations.
- Never imply dyno accuracy or validated engine physics. No ECU, fuel system or physical vehicle integration.


## Phase 4 implementation notes
EV Control Studio is implemented at `/ev` as a client-side, offline research simulation. Preserve the premium light precision-instrument visual language. Keep estimates explicitly labelled as simulated; do not imply BMS, charger, ECU or vehicle connectivity. Do not use these simplified calculations as safety-critical or purchase-grade engineering outputs.


## Phase 5 implementation notes
The `/customizer` page is a real-time WebGL 3D configurator (original procedural Three.js model via React Three Fiber) with the SVG illustration kept only as a clearly labelled fallback when WebGL is unavailable. Preserve the light luxury precision-instrument design language. Paint, wheel, trim, package and view controls must remain functional and update the preview/summary. Do not describe the procedural model as a production CAD model or a real car. A later milestone may swap in a licensed or original GLB/GLTF model after asset rights, performance and accessibility are addressed.


## Phase 6 implementation notes
The `/driving` route is a local interactive driving sandbox. Keep keyboard and touch controls accessible, release momentary throttle/brake inputs on key-up or pointer release, and preserve shared vehicle-store updates. The current motion response is deliberately simplified; never describe it as validated vehicle physics, a driver-training simulator, or a real vehicle connection. A future physics upgrade should use a documented model, calibrated parameters, test scenarios and safety review.


## Phase 7 implementation notes
Finance and Maintenance routes are client-side local tools. Keep EMI and ownership formulas transparent, INR-formatted and assumption-driven. Never imply lender quotes, live energy prices, automatic reminders or OEM maintenance schedules. Finance inputs and the maintenance log are saved only in this browser's localStorage (sanitized on load) and the UI must say so. Any server-side or synced persistence must use authenticated user-scoped records, validation, backups and clear data ownership.


## Phase 8 release-readiness rules
Treat `PHASE_8_FINAL_AUDIT.md` as the release checklist. Never claim production readiness until typecheck, lint, production build, browser QA, deployed HTTPS header verification, accessibility/performance checks and security review have passed. Do not add a broad CSP without testing all Next.js scripts, styles and external assets. The `/api/health` endpoint checks only application process response, not database or third-party dependencies.


## Phase 9 implementation notes
The customizer vehicle is an original procedural lofted body (`car-geometry.ts` → `car-model.tsx` → `wheel-assembly.tsx`). Panel regions are defined in (x, φ) surface parameters, not by normals, so edges stay crisp. Keep geometry pure (no React state) and dispose every geometry/material you create. Never describe it as a real car, CAD data or a scan.

## Phase 10 implementation notes
`studio-console.tsx` (hardware knobs, keys, switches) owns studio state on the page; `car-scene.tsx` only renders it. Camera commands carry a `seq`; manual orbiting reports back through `onUserCamera` without re-commanding. Keep `camera-presets.ts` free of three.js so the 3D bundle stays lazily loaded. Keep frameloop on demand and invalidate only while animating. Console controls are visual controls for a concept model — never imply a vehicle connection.

## Phase 11 implementation notes
The customizer has a model bay. Six original KVL body styles (coupe, sedan, hatch, SUV, pickup, van) are pure data in `body-specs.ts`, built by `createBodyKit(spec)` in `car-geometry.ts`; every KVL body wears the gold LED KVL badge (`kvl-badge.tsx`). Never model or imitate a real manufacturer's car, name or logo. Real-brand cars come only from licensed `.glb` files the user imports: stored in this browser's IndexedDB (`src/lib/model-library.ts`), rendered by `imported-model.tsx` with their own branding, after the user confirms they have the right to use the file. Draco decoders are served locally from `public/draco/`. Steering, doors, lamps and cabin view apply only to KVL bodies; ride height, camera, lighting and turntable apply to imported models too.

## Phases 12–15 implementation notes
Showroom details live in `showroom-details.tsx` (plates, wipers, third brake light, body shadow). Plates must carry fictional studio text only. Door lettering "YUSUF" (gold LED block letters, `DOOR_LETTERING` in `body-specs.ts`) is the owner's choice: keep it on both front doors, not cursive, not on the bonnet. Photo mode reads the canvas through `captureRef` (render then `toDataURL` in the same task). Saved looks (`src/lib/saved-looks.ts`) live in localStorage under `kvl-saved-looks`, max 12, sanitised on load; deletes need confirmation. Paint studio (`paint-studio.tsx`) only affects KVL bodies.

## Phases 16–20 implementation notes
Graphics quality lives in `src/lib/graphics-quality.ts` (three-free; Auto never picks Ultra). Environments and time of day are in `scene-environments.tsx`; keep sets procedural and built in (no HDR downloads). Cinematic camera and FPS meter are in `cinematic.tsx`; the canvas is on-demand, so anything that animates must call `invalidate()` to start. Share links (`#look=` base64url JSON, sanitised by `decodeLook`) never include photos. Prices come only from `src/lib/pricing.ts`. Release docs: `CHANGELOG.md`, `DEPLOYMENT.md`, `QA_CHECKLIST.md`.

## Phases 21–25 implementation notes
Export/AR (`export-model.ts`, `ar-session.ts`) build an export-safe copy (split material groups, drop back-side/hidden parts, never mutate live materials) and load only on demand. Test drive (`drive-rig.tsx`, `drive-hud.tsx`) integrates in fixed sub-steps and must stay labelled as a simulation. Sound (`src/lib/studio-audio.ts`) is synthesised, starts only on a user gesture and is off by default. Hindi uses a DOM translation layer (`language-layer.tsx`) keyed by exact English strings in `src/lib/i18n/hi.ts`; when you add or change UI text, add its Hindi entry; mark user content `data-no-translate`. The service worker (`public/sw.js`) registers only in production; bump its `CACHE` name when caching rules change. Backups (`src/lib/backup.ts`) cover `kvl-` localStorage keys only and restores need confirmation.

## Phase 26 implementation notes
City drive geometry lives in `road.ts` (lanes, left-hand traffic, `PERIOD` wrap) and `scene-environments.tsx` (instanced boulevard). Traffic (`traffic.tsx`) uses low-detail bodies from `buildBody(0.3)`, cached per style. `drive-rig.tsx` holds the pure `stepDrive()` physics (keep it pure and unit-testable) plus cameras from `cabin-cams.ts`; page-side controls (gears, locks, slider, indicators, keyboard) are in `drive-controls.ts`. Anything continuously animated must call `invalidate()`. Keep the drive labelled as a simulation.

## Phase 27 — Golden metal theme (owner's choice)
The owner asked for the whole site in metal: panels are smooth polished champagne-gold plates (no brushed lines, no grain) with bevelled edges and brass screws, the page is smooth steel, the sidebar gun-metal with gold accents, buttons chrome key caps, instrument screens get a gold bezel ring. This lives in `src/app/metal.css` (loaded after `hardware.css`) and overrides the earlier light palette. Keep text contrast ≥ 4.5:1 on gold — muted greys are remapped to `--soft-on-metal`; when adding muted text classes, add them to the override list in `metal.css`.

## Phases 28–30 implementation notes
The race circuit is `track.ts` (closed spline, resampled; `nearestOnTrack`) rendered by `TrackSet` in `scene-environments.tsx` (ribbons must stay upward-facing). Lap timing, grip/skid, grass and barrier logic live in the pure `stepDrive()`; keep it pure — `tests/unit/drive-physics.test.cjs` covers it. Ghost car and skid marks: `race-effects.tsx`. Rain: `Rain` + `envLook(env, hour, rain)`. The sky dome follows the camera (camera far = 600). Help/tours: `src/lib/help-content.ts` (selectors, often `data-tour` hooks) + `help-center.tsx` + `guided-tour.tsx`; add Hindi entries for new tips. Trip log: `src/lib/trip-log.ts` (`kvl-trips`). Wheel geometry is shared module-wide (`wheel-assembly.tsx` cache) — do not dispose it per wheel. Run `npm run test:unit` and `tests/e2e/smoke.py` before reporting; CI mirrors them. High contrast: `html[data-contrast="high"]` rules at the end of `metal.css`.

## Phases 31–35 implementation notes
Junctions, signals (`signalAt`), stop lines and EV chargers are pure helpers in `road.ts`; traffic and the driving test both use them. `CityLife` in `scene-environments.tsx` draws signals, pedestrians, signs, chargers and night lamp lights. Driver-assist HUD: `drive-assist.tsx`; cabin screens: `dash-screens.tsx`. Challenges are a pure state machine in `challenges.ts` (unit-tested) with UI in `challenge-ui.tsx`. The EV pack is `src/store/ev-store.ts` (`kvl-ev`), shared by `/ev` and the drive; battery maths live in `stepDrive()`. Voice control (`voice-control.ts`, unit-tested parser) must stay opt-in with its privacy note. Exports use `SimplifyModifier` (meshes ≥ 2000 vertices) — re-import the .glb to check quality after changing it.
