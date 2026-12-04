# Real-device QA checklist (v4.0.0)

Automated checks ran in headless Chromium with software WebGL (SwiftShader). These need a person on real hardware:

| Check | Desktop Chrome | Desktop Safari | Firefox | iPhone Safari | Android Chrome |
|---|---|---|---|---|---|
| All 12 routes load, no layout overflow | ☐ | ☐ | ☐ | ☐ | ☐ |
| Customizer 3D loads; Auto quality picks a sensible level; FPS ≥ 30 while orbiting | ☐ | ☐ | ☐ | ☐ | ☐ |
| Six KVL models switch; doors, steering, lights, brake lights work | ☐ | ☐ | ☐ | ☐ | ☐ |
| Environments (City day/night, wet, Garage, Desert, Showroom) look right | ☐ | ☐ | ☐ | ☐ | ☐ |
| Cinematic film plays; **Record video** downloads a playable WebM | ☐ | ☐ | ☐ | n/a | ☐ |
| Photo PNG, Save look, Load, Delete (confirm) | ☐ | ☐ | ☐ | ☐ | ☐ |
| Share link reopens the same configuration in another browser | ☐ | ☐ | ☐ | ☐ | ☐ |
| Spec sheet opens and prints / saves as PDF | ☐ | ☐ | ☐ | ☐ | ☐ |
| Import a licensed .glb (incl. a Draco-compressed one); Turn 90° and length work | ☐ | ☐ | ☐ | ☐ | ☐ |
| Knobs work with mouse, touch and keyboard; reduced-motion setting respected | ☐ | ☐ | ☐ | ☐ | ☐ |
| AR: Start AR places the car (Android Chrome, HTTPS); iPhone opens .usdz in Quick Look | n/a | ☐ | n/a | ☐ | ☐ |
| Test drive: keyboard and on-screen pedals; chase/cabin camera; FPS smooth | ☐ | ☐ | ☐ | ☐ | ☐ |
| Sound on: motor hum follows speed; door and hazard sounds; volume knob | ☐ | ☐ | ☐ | ☐ | ☐ |
| Hindi: every page switches; English restores; no layout breakage | ☐ | ☐ | ☐ | ☐ | ☐ |
| Install app prompt; app opens offline after first visit; backup export/restore | ☐ | ☐ | ☐ | ☐ | ☐ |
| Track: laps time correctly, ghost car appears on lap 2, skid marks and squeal on hard cornering; RAIN shows drops, wipers and lower grip | ☐ | ☐ | ☐ | ☐ | ☐ |
| Help (?) and guided tours; trip log saves a drive and charts it | ☐ | ☐ | ☐ | ☐ | ☐ |
| High-contrast mode readable on every page | ☐ | ☐ | ☐ | ☐ | ☐ |
| City: traffic stops at red, pedestrians cross, night lamp light; mini-map and cabin screens update | ☐ | ☐ | ☐ | ☐ | ☐ |
| Challenges complete and score; reversing camera + parking beeps; EV battery drains and charges in a green bay | ☐ | ☐ | ☐ | ☐ | ☐ |
| Voice control (Chrome/Edge/Safari): mic permission prompt, English and Hindi commands | ☐ | ☐ | n/a | ☐ | ☐ |
| Driving sandbox keyboard/touch; finance and maintenance data persist after reload | ☐ | ☐ | ☐ | ☐ | ☐ |

Recording note: headless Chromium (and software WebGL) produce no MediaRecorder data, but on 2026-12-04 a headed Chromium on this machine's real GPU recorded a playable 5.9 s VP9 WebM of the film. Still confirm on each browser above.
