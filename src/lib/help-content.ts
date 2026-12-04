/**
 * Phase 29 in-app help: short tips for every page and step-by-step guided tours for the
 * main pages. Targets are CSS selectors (mostly `data-tour` hooks). English text; the
 * Hindi layer translates it like any other UI string.
 */
export type TourStep = { target: string; title: string; body: string };

export const TOURS: Record<string, TourStep[]> = {
  "/": [
    { target: "nav[aria-label='Studio modules']", title: "Studio modules", body: "Every tool lives here: dashboards, simulators, the 3D customizer and your ownership tools." },
    { target: "[data-tour='language']", title: "Language", body: "Switch the whole app between English and Hindi at any time." },
    { target: "main .panel", title: "Hardware panels", body: "Knobs, switches and meters work like real hardware: drag, scroll or use the arrow keys." },
    { target: "[data-tour='help']", title: "Help is always here", body: "Press ? on any page for tips or to replay this tour." },
  ],
  "/dashboard": [
    { target: "main .panel", title: "Instrument cluster", body: "Speed, RPM, gear and telltales come from one shared simulated vehicle state." },
    { target: "[aria-label='Ignition key (simulated)']", title: "Ignition", body: "Turn the key to ACC, ON or START. Nothing here is connected to a real car." },
  ],
  "/customizer": [
    { target: "[data-tour='models']", title: "Choose a model", body: "Pick one of six original KVL bodies, or import a licensed .glb model of a real car." },
    { target: "[data-tour='options']", title: "Paint, wheels and cabin", body: "Choose the finish, wheel design, interior trim and equipment package." },
    { target: "[data-tour='studio']", title: "3D studio", body: "Drag to orbit, scroll to zoom. Use Full screen for a bigger view." },
    { target: "[data-tour='console']", title: "Studio console", body: "Camera, lighting, environments (City, Track, Desert…), rain, doors, lights and graphics quality." },
    { target: "[data-tour='drive']", title: "Test drive", body: "Drive on a city street with traffic or on the race track. Autopilot, gears, locks and indicators included." },
    { target: "[data-tour='paint']", title: "Paint studio", body: "Mix any colour with three knobs, choose matte or satin, rims, tint and ambient light." },
    { target: "[data-tour='trips']", title: "Trip log", body: "Every drive is saved here with distance, top speed and lap times." },
  ],
};

export const TIPS: Record<string, string[]> = {
  "/": ["Every reading in this studio is simulated in your browser.", "Use Reset controls to return all knobs to their baseline."],
  "/dashboard": ["Turn the ignition to ON before driving the gauges.", "Warnings appear only from demo thresholds, not real diagnostics."],
  "/knob-playground": ["Double-click a knob to reset it.", "Hold Shift while dragging for fine control."],
  "/engine": ["Start the engine, then raise throttle and load to move along the torque curve.", "Curves are illustrative, not dyno data."],
  "/ev": ["Drive modes change regeneration and response.", "Charging times are idealised estimates."],
  "/customizer": [
    "Test drive keys: W/S/A/D, gears P/R/N/F, 1–6 manual, Q/E indicators, H hazards, L lock accelerator, O autopilot, C camera, Esc exit.",
    "Choose TRACK in the console for lap timing and a ghost car of your best lap.",
    "Turn on RAIN for wet roads, lower grip and wipers.",
    "If 3D feels slow, set Graphics quality to LOW.",
    "Pick the Route (City, Track, Desert, Garage) right in the Test drive panel.",
    "Challenges: Parking, Cone slalom, Lap and the Driving test score you 0–100 with medals.",
    "Voice control: switch on the mic and say “lights on”, “darwaza kholo” or “autopilot chalu”.",
    "Stop in a green EV bay on the city street to charge the battery; the EV page shares the same pack.",
  ],
  "/driving": ["Space toggles the run; arrows steer and use the pedals.", "This is a simplified motion model."],
  "/finance": ["All figures update live as you move the sliders.", "Values are saved only in this browser."],
  "/maintenance": ["Add service records with the form; deleting asks for confirmation.", "Intervals are reminders you set, not OEM schedules."],
  "/compare": ["Pick up to three vehicles; toggle 'Show only differences' to focus.", "Add your own cars in My Garage."],
  "/garage": ["Only make, model, year and odometer are required.", "Export a backup from Settings."],
  "/settings": ["Full backup includes garage, finance, maintenance, saved looks and trips.", "Switch language here or in the top bar."],
};
