# Changelog

## 4.0.0 — 2026-12-04 (Phases 31–35)
- **Phase 31 — Living city:** junctions every 150 m with cross streets and working traffic lights (green 15 s · yellow 3 s · red 12 s, staggered); traffic stops at red; pedestrians cross on the zebra while the main road is red; speed-limit (50) signs; at night the six nearest street lamps cast real light.
- **Phase 32 — Driver assist & cabin screens:** HUD mini-map (city with traffic and signal states, or the whole circuit); live centre display and instrument cluster inside the car (speed, gear, battery, time); automatic reversing camera with parking-sensor bars and beeps in R; lane-departure and over-speed warnings.
- **Phase 33 — Challenges & driving school:** Parking (garage bay), Cone slalom (desert), Lap challenge (track) and a City driving test (red lights, speed, lane discipline, collisions) scored 0–100 with gold/silver/bronze; best scores saved; Route picker (City / Track / Desert / Garage) in the Test drive panel.
- **Phase 34 — EV battery on the road:** shared battery pack with the EV page (capacity, charge, regen, drive mode; saved as `kvl-ev`); energy use and regeneration while driving, range estimate, an empty pack stops drive; green EV charging bays on the city street; the drive writes the remaining charge back to the EV page.
- **Phase 35 — Voice & release:** voice control in English and Hindi (Web Speech API, off until switched on, disclosed); exports simplified for download/AR — .glb 10.5 → 2.0 MB, .usdz 35 → 5.6 MB; phones get a full-window drive with a landscape hint; 54 unit tests.

## 3.0.0 — 2026-12-04 (Phases 28–30)
- **Phase 28 — Race track & driving feel:** new TRACK environment (≈ 0.8 km circuit with kerbs, run-off, barriers, grandstands, start/finish gantry and cones); lap timer with last/best lap; a translucent ghost car replays your best lap; body roll and pitch; tyre grip limit with understeer, skid marks and tyre squeal; grass slows the car; barriers deflect instead of trapping it; RAIN weather (falling rain, grey sky, wet road, lower grip, sweeping wipers). Track autopilot follows the racing line and slows for bends.
- **Phase 29 — Help, tour & trip log:** "?" help on every page with tips; guided tours for Overview, Dashboard and Customizer (spotlight, Back/Next/Skip, keyboard); a first-visit offer; trip log with headline stats, two bar charts (distance per drive, best lap per track session) with hover tooltips and a full table; included in backups.
- **Phase 30 — Speed, tests & release:** exported .glb about 52 % smaller (10.5 → 5.0 MB) and .usdz 55 % smaller (35 → 15.9 MB) through shared wheel geometry, no unused UVs and a lighter rim; traffic beyond the fog is not drawn; `npm run test:unit` (22 tests: drive physics, laps, share links, backups, trips, pricing) and `tests/e2e/smoke.py` (24 route checks + accessibility); GitHub Actions CI (lint, typecheck, unit tests, build, smoke test); high-contrast mode in Settings; Studio control console re-laid out in aligned rows.

## 2.2.0 — 2026-12-04 (Phase 27 — golden metal theme)
- Whole site restyled as polished metal: smooth champagne-gold panels with bevels and brass screws, smooth steel page, gun-metal sidebar with gold active state, chrome buttons, gold-ringed instrument bezels, dark recessed selectors. Muted text darkened so every page keeps ≥ 4.5:1 contrast on gold (checked on all 12 routes). Polished finish with no brushed lines or grain.
- Layout: no empty gaps between panels — the customizer viewport grows to match the option column, engine metric tiles fill their column, the peripheral bench rows align, and Settings columns are rebalanced with the last panel in each column stretching; verified at 1440, 820 and 390 px.
- Customizer: paint, wheels, interior and package now sit together in one options panel above a full-width, taller Exterior studio (3D view up to 680 px); new **Full screen** button (Fullscreen API, with a full-window fallback on browsers without it; Esc or “Exit full screen” returns).

## 2.1.0 — 2026-12-04 (Phase 26 — city road drive)
- **City road drive:** the City is now a four-lane boulevard (left-hand traffic) with lane markings, zebra crossings, kerbs, pavements, trees, street lamps and buildings (instanced); the street repeats so drives never end, and the sun and shadows follow the car.
- **Traffic:** twelve lighter KVL bodies in mixed colours drive both carriageways, keep lanes, follow at a safe gap (including behind you) and wrap seamlessly; the player car bumps into them.
- **Autopilot (O):** keeps the lane, holds a set speed (20–90 km/h knob) and brakes for traffic ahead; the brake pedal always overrides.
- **Gears:** P, R (reverse), N, D and manual 1–6 with −/+ shift; realistic acceleration (0–100 km/h ≈ 8 s, top speed ≈ 133 km/h).
- **Controls:** draggable steering wheel with lock, BRAKE and GO with locks, a throttle-hold slider that stays where you leave it, keyboard map (W/S/A/D, P/R/N/F, 1–6, −/+, Q/E indicators, H hazards, L accelerator lock, C camera, Esc).
- **Indicators:** left/right turn signals (front, mirror and rear lamps), relay ticks with sound, auto-cancel after the turn.
- **Eight cameras** in drive (chase, driver, passenger, rear seat, dash, bonnet, wheel, top) and four in the studio CABIN view.
- **Interior furniture:** instrument cluster, air vents, trim strip (aluminium or wood by trim), gear selector, cup holders, pedals, rear-view mirror with a hanging gold charm, sun visors, floor mats and contrast stitching.
- Drive physics extracted to a pure `stepDrive()` and unit-tested (13 checks).

## 2.0.0 — 2026-12-04
- **Phase 21 — AR & 3D export:** download the configured KVL car as .glb (any 3D viewer) or .usdz (iPhone AR Quick Look); WebXR AR on supported Android phones places the car at real size on a detected surface.
- **Phase 22 — 3D test drive:** drive the selected KVL model in City, Desert or Garage with keyboard or on-screen pedals; chase and cabin cameras; live wheel steering and spin; HUD with speed, gear and steering. Simple visual model, not vehicle dynamics.
- **Phase 23 — Sound:** Web Audio synthesis (no files) for motor hum, inverter whine, wind, door latch/thump and hazard ticks; volume knob; off by default.
- **Phase 24 — Hindi / English:** language switch in the top bar and Settings; a dictionary-based layer translates every page in place and keeps re-rendered text translated.
- **Phase 25 — App & backup:** installable PWA (manifest, icons, offline service worker in production) and a full JSON backup/restore of all browser-kept data (with confirmation).

## 1.0.0 — 2026-12-04
First complete release candidate of KVL AUTO STUDIO (Phases 1–20). Everything runs in the browser; simulated data is labelled and nothing connects to a vehicle.

- **Phases 1–8:** knob engine, digital dashboard, engine simulator, EV studio, customizer, driving sandbox, finance and maintenance tools, release audit.
- **Phase 9:** realistic procedural 3D car (lofted body, opening doors, interior, lamps, detailed wheels, clear-coat paint).
- **Phase 10:** knob-driven 3D studio console (camera, lighting, vehicle controls, cabin view, two-way camera sync).
- **Phase 11:** six original KVL body styles (coupé, sedan, hatch, SUV, pickup, van) and licensed `.glb` model import (IndexedDB).
- **Phase 12:** showroom realism (plates, wipers, seals, brake lights, tint, mirrors, occlusion shadow, gold LED KVL badges, "YUSUF" door lettering).
- **Phase 13:** photo mode (PNG) and saved looks gallery.
- **Phase 14:** paint & detail studio (custom HSL colour, satin/matte, rim finish, glass tint, ambient light).
- **Phase 15:** release check of phases 11–14.
- **Phase 16:** graphics quality (Auto/Low/Medium/High/Ultra) with device detection and an FPS meter.
- **Phase 17:** environments: Studio, Showroom, Dusk, Night, City, Garage, Desert; time-of-day knob; wet ground.
- **Phase 18:** cinematic films (four camera shots, 6/10/15 s) with optional WebM recording.
- **Phase 19:** compare two configurations (table + two live 3D views), share links, printable spec sheet.
- **Phase 20:** version 1.0.0, deployment guide, real-device QA checklist, final local verification.
