"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Armchair, Check, Circle, Maximize2, Minimize2, Move3d, RotateCcw } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { paints, type PackageName, type Paint, type RimFinish, type Trim, type View, type Wheel } from "@/components/customizer/options";
import { StudioViewport } from "@/components/customizer/studio-viewport";
import { VIEW_PRESETS, type CameraCommand, type CameraReading } from "@/components/customizer/camera-presets";
import { DEFAULT_STUDIO, StudioConsole, type StudioState } from "@/components/customizer/studio-console";
import { Led, Plate, PushKey, ToggleSwitch } from "@/components/hardware/panel-parts";
import { MetalKnob } from "@/components/hardware/metal-knob";
import type { StudioAudio } from "@/lib/studio-audio";
import { DriveHud } from "@/components/customizer/drive-hud";
import { camLocal, DRIVE_CAMS, type CamMode } from "@/components/customizer/cabin-cams";
import { useDriveControls } from "@/components/customizer/drive-controls";
import { TripLog } from "@/components/customizer/trip-log";
import { assistWarnings } from "@/components/customizer/drive-assist";
import { CHALLENGES, loadBest, saveBest, startChallenge, stepChallenge, type ChallengeId, type ChallengeState } from "@/components/customizer/challenges";
import { ChallengeBanner, ChallengePicker, ChallengeResult } from "@/components/customizer/challenge-ui";
import { addTrip, loadTrips, saveTrips, type Trip } from "@/lib/trip-log";
import { useEvStore } from "@/store/ev-store";
import { useSettingsStore } from "@/store/settings-store";
import { useVoice, voiceSupported, type VoiceAction } from "@/components/customizer/voice-control";
import type { DriveConfig, DriveLive, DriveTelemetry } from "@/components/customizer/car-scene";
import { ModelSelector, type ModelSelection } from "@/components/customizer/model-selector";
import { BODY_SPECS } from "@/components/customizer/body-specs";
import type { ImportedSubject, ImportStatus } from "@/components/customizer/car-scene";
import { addModel, deleteModel, getModelFile, listModels, updateModel, type ImportedModelMeta } from "@/lib/model-library";
import { LooksGallery } from "@/components/customizer/looks-gallery";
import { PaintStudio } from "@/components/customizer/paint-studio";
import { decodeLook, encodeLook, LOOKS_LIMIT, loadLooks, makeThumb, storeLooks, type SavedLook } from "@/lib/saved-looks";
import { detectQuality, resolveQuality } from "@/lib/graphics-quality";
import { estimatePrice, inr } from "@/lib/pricing";
import type { CinematicCue } from "@/components/customizer/car-scene";
import { CinematicPanel } from "@/components/customizer/cinematic-panel";
import { CompareShare } from "@/components/customizer/compare-share";
import { ArPanel } from "@/components/customizer/ar-panel";
import type { Object3D } from "three";
import type { CinematicShot, RenderQuality } from "@/components/customizer/options";

const initialCmd = (): CameraCommand => ({ view: "Side", ...VIEW_PRESETS.Side, seq: 0 });

export default function CustomizerPage() {
  const [paint, setPaint] = useState<Paint>(paints[0]);
  // Phase 14 detail studio: rim finish, glass tint (%) and cabin ambient light colour.
  const [rim, setRim] = useState<RimFinish>("Silver");
  const [tint, setTint] = useState(55);
  const [ambient, setAmbient] = useState<string | null>(null);
  const [wheel, setWheel] = useState<Wheel>("Aero");
  const [trim, setTrim] = useState<Trim>("Charcoal");
  const [packageName, setPackageName] = useState<PackageName>("Touring");
  const [mode, setMode] = useState<"3d" | "2d" | null>(null);
  const onModeChange = useCallback((m: "3d" | "2d") => setMode(m), []);
  const [saved, setSaved] = useState(false);

  // Phase 11 model bay: an original KVL body style or a licensed model imported locally.
  const [selection, setSelection] = useState<ModelSelection>({ kind: "kvl", id: "coupe" });
  const [library, setLibrary] = useState<ImportedModelMeta[]>([]);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [importFile, setImportFile] = useState<{ id: string; file: Blob } | null>(null);
  const [importState, setImportState] = useState<{ state: "idle" | "loading" | "ready" | "error"; message?: string }>({ state: "idle" });
  useEffect(() => {
    listModels().then(setLibrary).catch((e: unknown) => setLibraryError(e instanceof Error ? e.message : "Model library unavailable in this browser."));
  }, []);
  const selectedImportId = selection.kind === "import" ? selection.id : null;
  useEffect(() => {
    if (!selectedImportId) { setImportFile(null); setImportState({ state: "idle" }); return; }
    let live = true;
    setImportState({ state: "loading" });
    getModelFile(selectedImportId)
      .then((file) => {
        if (!live) return;
        if (file) setImportFile({ id: selectedImportId, file });
        else setImportState({ state: "error", message: "the stored file is missing." });
      })
      .catch((e: unknown) => { if (live) setImportState({ state: "error", message: e instanceof Error ? e.message : "read failed." }); });
    return () => { live = false; };
  }, [selectedImportId]);
  const activeMeta = selectedImportId ? library.find((m) => m.id === selectedImportId) ?? null : null;
  const imported = useMemo<ImportedSubject | null>(() => (
    activeMeta && importFile && importFile.id === activeMeta.id ? { id: activeMeta.id, file: importFile.file, yawDeg: activeMeta.yawDeg, lengthM: activeMeta.lengthM } : null
  ), [activeMeta, importFile]);
  const onImportStatus = useCallback((st: ImportStatus) => setImportState(st), []);
  const bodyId = selection.kind === "kvl" ? selection.id : "coupe";
  const spec = BODY_SPECS[bodyId];

  // Phase 10 studio console state and the camera command sent to the 3D rig.
  const [studio, setStudio] = useState<StudioState>(DEFAULT_STUDIO);
  const [cmd, setCmd] = useState<CameraCommand>(initialCmd);
  const studioRef = useRef(studio);
  studioRef.current = studio;

  const setStudioPatch = useCallback((patch: Partial<StudioState>) => {
    const next = { ...studioRef.current, ...patch };
    studioRef.current = next;
    setStudio(next);
    if ("azimuth" in patch || "elevation" in patch || "distance" in patch) {
      setCmd((c) => ({ view: null, azimuth: next.azimuth, elevation: next.elevation, distance: next.distance, seq: c.seq + 1 }));
    }
  }, []);

  const onSelectModel = useCallback((sel: ModelSelection) => {
    setSelection(sel);
    setSaved(false);
    // Imported models have no cabin: leave the cabin view for the side preset.
    if (sel.kind === "import" && studioRef.current.view === "Cabin") {
      const next = { ...studioRef.current, view: "Side" as const, ...VIEW_PRESETS.Side };
      studioRef.current = next; setStudio(next);
      setCmd((c) => ({ view: "Side", ...VIEW_PRESETS.Side, seq: c.seq + 1 }));
    }
  }, []);
  const onImport = useCallback(async (file: File, info: { name: string; maker: string; licence: string }) => {
    const meta = await addModel(file, info);
    setLibrary((l) => [...l, meta]);
    onSelectModel({ kind: "import", id: meta.id });
  }, [onSelectModel]);
  const onUpdateModel = useCallback((m: ImportedModelMeta) => {
    setLibrary((l) => l.map((x) => (x.id === m.id ? m : x)));
    void updateModel(m);
  }, []);
  const onDeleteModel = useCallback((id: string) => {
    deleteModel(id)
      .then(() => {
        setLibrary((l) => l.filter((x) => x.id !== id));
        setSelection((s) => (s.kind === "import" && s.id === id ? { kind: "kvl", id: "coupe" } : s));
      })
      .catch((e: unknown) => setLibraryError(e instanceof Error ? e.message : "Could not remove the model."));
  }, []);

  const onView = useCallback((v: View) => {
    const reading = v === "Cabin" ? null : VIEW_PRESETS[v];
    const next = { ...studioRef.current, view: v, ...(reading ?? {}), ...(v === "Cabin" ? { turntable: false } : {}) };
    studioRef.current = next;
    setStudio(next);
    setCmd((c) => ({ view: v, azimuth: next.azimuth, elevation: next.elevation, distance: next.distance, seq: c.seq + 1 }));
  }, []);

  // Manual orbiting in the viewport moves the knobs, without re-commanding the camera.
  const onUserCamera = useCallback((r: CameraReading) => {
    if (studioRef.current.view === "Cabin") return;
    const next = { ...studioRef.current, ...r, view: null };
    studioRef.current = next;
    setStudio(next);
  }, []);

  const paintPreset = paints.findIndex((p) => p.hex === paint.hex && p.finish === paint.finish);
  const estimate = useMemo(() => estimatePrice({ model: bodyId, paint, rim, wheel, trim, packageName }), [bodyId, paint, rim, wheel, trim, packageName]);

  const reset = () => {
    setPaint(paints[0]); setRim("Silver"); setTint(55); setAmbient(null); setWheel("Aero"); setTrim("Charcoal"); setPackageName("Touring"); setSaved(false); setSelection({ kind: "kvl", id: "coupe" });
    studioRef.current = DEFAULT_STUDIO; setStudio(DEFAULT_STUDIO);
    setCmd((c) => ({ ...initialCmd(), seq: c.seq + 1 }));
  };

  // Phase 13 photo mode and saved looks.
  const captureRef = useRef<(() => string | null) | null>(null);
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [lookNotice, setLookNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  useEffect(() => { setLooks(loadLooks()); }, []);
  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const onPhoto = () => {
    const png = captureRef.current?.();
    if (!png) { setLookNotice({ tone: "error", text: "Could not capture the 3D view in this browser." }); return; }
    const a = document.createElement("a");
    a.href = png;
    a.download = `kvl-${activeMeta ? "imported" : spec.id}-${stamp()}.png`;
    a.click();
    setLookNotice({ tone: "ok", text: "Photo saved to your downloads as a PNG." });
  };
  const onSaveLook = async (name: string) => {
    if (selection.kind === "import") { setLookNotice({ tone: "error", text: "Looks store KVL body styles. Switch to a KVL model to save a look." }); return; }
    if (looks.length >= LOOKS_LIMIT) return;
    const png = captureRef.current?.() ?? null;
    const thumb = png ? await makeThumb(png) : "";
    const look: SavedLook = {
      id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `l${Date.now()}`,
      name: name.trim().slice(0, 60) || `${spec.name} · ${paint.name}`,
      createdAt: new Date().toISOString(),
      model: bodyId, paint, wheel, rim, trim, packageName, tint, ambient,
      studio: { ...studioRef.current }, thumb,
    };
    const next = [look, ...looks].slice(0, LOOKS_LIMIT);
    if (!storeLooks(next)) { setLookNotice({ tone: "error", text: "This browser refused to store the look (storage may be full)." }); return; }
    setLooks(next);
    setLookNotice({ tone: "ok", text: `Saved “${look.name}”.` });
  };
  const onLoadLook = (l: SavedLook) => {
    setSelection({ kind: "kvl", id: l.model });
    setPaint(l.paint); setWheel(l.wheel); setRim(l.rim); setTrim(l.trim); setPackageName(l.packageName); setTint(l.tint); setAmbient(l.ambient);
    const next: StudioState = { ...DEFAULT_STUDIO, quality: studioRef.current.quality, ...l.studio };
    studioRef.current = next; setStudio(next);
    setCmd((c) => ({ view: next.view, azimuth: next.azimuth, elevation: next.elevation, distance: next.distance, seq: c.seq + 1 }));
    setSaved(false);
    setLookNotice({ tone: "ok", text: `Loaded “${l.name}”.` });
  };
  const onDeleteLook = (id: string) => {
    const next = looks.filter((l) => l.id !== id);
    storeLooks(next); setLooks(next);
    setLookNotice({ tone: "ok", text: "Look deleted." });
  };

  // Phase 16: graphics quality (Auto picks from the device) and the live frame rate.
  const [detected, setDetected] = useState<RenderQuality>("Medium");
  useEffect(() => { setDetected(detectQuality()); }, []);
  const effectiveQuality = resolveQuality(studio.quality, detected);
  const [fps, setFps] = useState(0);
  const onFps = useCallback((n: number) => setFps((p) => (p === n ? p : n)), []);

  // Phase 18: cinematic film with optional WebM recording.
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shot, setShot] = useState<CinematicShot>("Orbit reveal");
  const [filmSeconds, setFilmSeconds] = useState(10);
  const [recordFilm, setRecordFilm] = useState(false);
  const [canRecord, setCanRecord] = useState(false);
  useEffect(() => { setCanRecord(typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype); }, []);
  const [cue, setCue] = useState<CinematicCue | null>(null);
  const [filmStatus, setFilmStatus] = useState<string | null>(null);
  const film = useRef<{ before: StudioState; timers: number[]; recorder: MediaRecorder | null; chunks: Blob[] } | null>(null);
  const finishFilm = useCallback((completed: boolean) => {
    const f = film.current;
    if (!f) return;
    film.current = null;
    f.timers.forEach((t) => window.clearTimeout(t));
    setCue(null);
    const restore = { ...studioRef.current, doorDeg: f.before.doorDeg, headlights: f.before.headlights };
    studioRef.current = restore; setStudio(restore);
    setCmd((c) => ({ view: f.before.view, azimuth: f.before.azimuth, elevation: f.before.elevation, distance: f.before.distance, seq: c.seq + 1 }));
    if (f.recorder && f.recorder.state !== "inactive") {
      f.recorder.onstop = () => {
        const blob = new Blob(f.chunks, { type: f.recorder?.mimeType || "video/webm" });
        if (!completed) { setFilmStatus("Film stopped — no video saved."); return; }
        if (blob.size === 0) { setFilmStatus("Film finished, but this browser produced no video data. Try Chrome, Edge or Firefox on a desktop."); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `kvl-${spec.id}-film-${Date.now()}.webm`; a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        setFilmStatus(`Video saved (${(blob.size / 1024 / 1024).toFixed(1)} MB WebM).`);
      };
      f.recorder.stop();
    } else setFilmStatus(completed ? "Film finished." : "Film stopped.");
  }, [spec.id]);
  const playFilm = () => {
    if (film.current) return;
    const before = studioRef.current;
    let recorder: MediaRecorder | null = null;
    const chunks: Blob[] = [];
    if (recordFilm && canRecord && canvasRef.current) {
      try {
        const stream = canvasRef.current.captureStream(30);
        const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
        recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8_000_000 } : undefined);
        recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        recorder.start(250);
      } catch { recorder = null; setFilmStatus("Recording is not available here — playing without it."); }
    }
    const ms = filmSeconds * 1000;
    const at = (f: number, patch: Partial<StudioState>) => window.setTimeout(() => {
      const next = { ...studioRef.current, ...patch }; studioRef.current = next; setStudio(next);
    }, f * ms);
    const vehicle = selection.kind === "kvl";
    const timers = vehicle ? [at(0.12, { headlights: true }), at(0.3, { doorDeg: 55 }), at(0.72, { doorDeg: 0 })] : [];
    film.current = { before, timers, recorder, chunks };
    const pre = { ...studioRef.current, turntable: false, view: null as View | null };
    studioRef.current = pre; setStudio(pre);
    setFilmStatus(recorder ? "Recording…" : "Playing…");
    setCue({ shot, seconds: filmSeconds, seq: Date.now() });
  };
  useEffect(() => () => { const f = film.current; if (f) { f.timers.forEach((t) => window.clearTimeout(t)); if (f.recorder?.state === "recording") f.recorder.stop(); } }, []);

  // Phase 19: the current configuration as a look (for compare, share and the spec sheet).
  const currentLook = useMemo<SavedLook>(() => ({
    id: "current", name: "Current configuration", createdAt: "", model: bodyId, paint, wheel, rim, trim, packageName, tint, ambient,
    studio: { ...studio }, thumb: "",
  }), [bodyId, paint, wheel, rim, trim, packageName, tint, ambient, studio]);
  const shareLink = () => `${window.location.origin}/customizer#look=${encodeLook({ ...currentLook, name: `${spec.name} · ${paint.name}` })}`;
  // Open a shared configuration from the URL once on load.
  const sharedApplied = useRef(false);
  useEffect(() => {
    if (sharedApplied.current) return;
    sharedApplied.current = true;
    const m = window.location.hash.match(/#look=([A-Za-z0-9_-]+)/);
    if (!m) return;
    const l = decodeLook(m[1]);
    if (l) onLoadLook({ ...l, name: `Shared: ${l.name}` });
    else setLookNotice({ tone: "error", text: "The shared link could not be read." });
  }, []);
  const printSheet = () => {
    const w = window.open("", "_blank", "width=900,height=1100");
    if (!w) { setLookNotice({ tone: "error", text: "Allow pop-ups to print the spec sheet." }); return; }
    const png = captureRef.current?.() ?? "";
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
    const rowsHtml: [string, string][] = [["Model", spec.name], ["Segment", spec.segment], ["Seats", String(spec.seats)], ["Paint", `${paint.name} · ${paint.finish} · ${paint.hex}`], ["Wheels", `${wheel} · ${rim}`], ["Interior", trim], ["Package", packageName], ["Glass tint", `${tint}%`], ["Ambient light", ambient ?? "Off"], ["Illustrative demo price", inr(estimatePrice(currentLook))]];
    w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(spec.name)} — KVL spec sheet</title>
<style>body{font-family:Manrope,'DM Sans',Arial,sans-serif;color:#20252A;margin:40px;background:#fff}h1{font-size:26px;margin:0 0 4px;letter-spacing:-.03em}.k{font-size:10px;letter-spacing:.16em;color:#737A80}img{width:100%;border-radius:12px;border:1px solid #DCDDD8;margin:18px 0}table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:9px 6px;border-top:1px solid #E4E3DE}th{color:#5F666B;font-weight:600;width:38%}p{font-size:10.5px;color:#80858A;line-height:1.6;margin-top:22px}</style></head>
<body><div class="k">KVL AUTO STUDIO · CONFIGURATION SPEC SHEET</div><h1>${esc(spec.name)}</h1><div class="k">${esc(new Date().toLocaleString())}</div>
${png ? `<img src="${png}" alt="3D view of the configuration">` : ""}<table>${rowsHtml.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
<p>Original KVL concept model rendered in real time. Not a production vehicle, CAD data or a manufacturer quote; the price is a fictional demo estimate. Generated in the browser — nothing was uploaded.</p>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
    w.document.close();
  };

  // Phase 21: 3D export (.glb/.usdz) and AR. Exporters load only when used.
  const modelRef = useRef<Object3D | null>(null);
  const [arBusy, setArBusy] = useState(false);
  const [arStatus, setArStatus] = useState<string | null>(null);
  const [arOk, setArOk] = useState(false);
  const [quickLook, setQuickLook] = useState(false);
  useEffect(() => {
    setQuickLook(document.createElement("a").relList?.supports?.("ar") ?? false);
    import("@/components/customizer/ar-session").then((m) => m.arSupported()).then(setArOk).catch(() => setArOk(false));
  }, []);
  const download = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const exportModel = async (kind: "glb" | "usdz") => {
    const root = modelRef.current;
    if (!root) { setArStatus("The 3D view is not ready yet."); return; }
    setArBusy(true); setArStatus(kind === "glb" ? "Preparing .glb…" : "Preparing .usdz…");
    try {
      const m = await import("@/components/customizer/export-model");
      const blob = kind === "glb" ? await m.exportGlb(root) : await m.exportUsdz(root);
      const name = `kvl-${spec.id}-${paint.name.replace(/\s+/g, "-").toLowerCase()}.${kind}`;
      if (kind === "usdz" && quickLook) {
        const a = document.createElement("a");
        a.rel = "ar"; a.href = URL.createObjectURL(blob);
        a.appendChild(document.createElement("img"));
        a.click();
        setArStatus("Opening AR Quick Look…");
      } else {
        download(blob, name);
        setArStatus(`Saved ${name} (${(blob.size / 1024 / 1024).toFixed(1)} MB).`);
      }
    } catch (e) {
      setArStatus(`Export failed: ${e instanceof Error ? e.message : "unknown error"}`);
    } finally { setArBusy(false); }
  };
  const startAr = async () => {
    const root = modelRef.current;
    if (!root) return;
    setArBusy(true);
    try {
      const m = await import("@/components/customizer/ar-session");
      await m.startAr(root, setArStatus);
    } catch (e) {
      setArStatus(`AR could not start: ${e instanceof Error ? e.message : "unknown error"}`);
    } finally { setArBusy(false); }
  };

  // Phase 22: 3D test drive.
  const [driving, setDriving] = useState(false);
  // Phase 34: the test drive uses (and updates) the EV page's battery pack.
  const evCapacity = useEvStore((s) => s.capacity), evRegen = useEvStore((s) => s.regen), evMode = useEvStore((s) => s.mode);
  // Phase 33 challenges.
  const [challenge, setChallenge] = useState<ChallengeState | null>(null);
  const challengeRef = useRef<ChallengeState | null>(null);
  const [bestScores, setBestScores] = useState<Partial<Record<ChallengeId, number>>>({});
  useEffect(() => { setBestScores(loadBest()); }, []);
  // Phase 29 trip log.
  const [trips, setTrips] = useState<Trip[]>([]);
  useEffect(() => { setTrips(loadTrips()); }, []);
  const tripRef = useRef<{ start: number; top: number; last: DriveTelemetry | null }>({ start: 0, top: 0, last: null });
  const evSocAtStart = useRef(68);
  const bodyIdRef = useRef(bodyId);
  bodyIdRef.current = bodyId;
  const [driveCam, setDriveCam] = useState<CamMode>("chase");
  const [autoDrive, setAutoDrive] = useState(false);
  const [autoKmh, setAutoKmh] = useState(50);
  const nextCam = useCallback(() => setDriveCam((c) => DRIVE_CAMS[(DRIVE_CAMS.indexOf(c) + 1) % DRIVE_CAMS.length]), []);
  const EMPTY_T: DriveTelemetry = { kmh: 0, gear: "N", steerDeg: 0, auto: false, lane: 0, distanceM: 0 };
  const [telemetry, setTelemetry] = useState<DriveTelemetry>(EMPTY_T);
  const driveLive = useRef<DriveLive>({ steerDeg: 0, wheelSpin: 0 });
  const stopDriveRef = useRef<() => void>(() => undefined);
  const controls = useDriveControls({
    enabled: driving,
    onExit: () => stopDriveRef.current(),
    onCam: nextCam,
    onAuto: () => setAutoDrive((x) => !x),
    onHazards: () => setStudioPatch({ hazards: !studioRef.current.hazards }),
  });
  const { input: driveInput, actions: driveActions, onSteer: onDriveSteer } = controls;
  const startDrive = (forceEnv?: StudioState["env"]) => {
    if (selection.kind !== "kvl" || cue) return;
    // The city street is the default test-drive route.
    const env: StudioState["env"] = forceEnv ?? (studio.env === "Desert" || studio.env === "Garage" || studio.env === "Track" ? studio.env : "City");
    const next = { ...studioRef.current, env, turntable: false, doorDeg: 0, view: null };
    studioRef.current = next; setStudio(next);
    driveActions.reset();
    tripRef.current = { start: performance.now(), top: 0, last: null };
    evSocAtStart.current = useEvStore.getState().soc;
    setDriving(true);
  };
  const stopDrive = useCallback(() => {
    setDriving(false);
    driveActions.reset();
    challengeRef.current = null; setChallenge(null);
    // Save the finished drive to the trip log.
    const tr = tripRef.current, last = tr.last;
    if (last && last.soc !== undefined) useEvStore.getState().set({ soc: last.soc });
    if (last) {
      setTrips((list) => {
        const next = addTrip(list, {
          model: bodyIdRef.current, env: studioRef.current.env, distanceM: last.distanceM, seconds: (performance.now() - tr.start) / 1000,
          topKmh: tr.top, laps: Math.max(0, (last.lap ?? 1) - 1), bestLap: last.bestLap ?? 0, auto: last.auto,
        });
        if (next !== list) saveTrips(next);
        return next;
      });
    }
    tripRef.current = { start: 0, top: 0, last: null };
    setTelemetry({ kmh: 0, gear: "N", steerDeg: 0, auto: false, lane: 0, distanceM: 0 });
    setAutoDrive(false);
    setCmd((c) => ({ view: "Side", ...VIEW_PRESETS.Side, seq: c.seq + 1 }));
    const next = { ...studioRef.current, view: "Side" as const, ...VIEW_PRESETS.Side };
    studioRef.current = next; setStudio(next);
  }, [driveActions]);
  stopDriveRef.current = stopDrive;
  const pickRoute = (env: StudioState["env"]) => {
    setStudioPatch({ env });
    if (driving) { stopDrive(); window.setTimeout(() => startDrive(env), 80); }
  };
  // Phase 35: voice control (off until switched on; uses the browser's speech service).
  const uiLang = useSettingsStore((s) => s.language);
  const [voiceOk, setVoiceOk] = useState(false);
  useEffect(() => { setVoiceOk(voiceSupported()); }, []);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const voiceDo = (a: VoiceAction) => {
    const ind = controls.st.indicator;
    const map: Record<VoiceAction, () => void> = {
      startDrive: () => { if (!driving) startDrive(); }, stopDrive: () => { if (driving) stopDrive(); },
      lightsOn: () => setStudioPatch({ headlights: true }), lightsOff: () => setStudioPatch({ headlights: false }),
      doorsOpen: () => setStudioPatch({ doorDeg: 55 }), doorsClose: () => setStudioPatch({ doorDeg: 0 }),
      autoOn: () => setAutoDrive(true), autoOff: () => setAutoDrive(false),
      rainOn: () => setStudioPatch({ rain: true }), rainOff: () => setStudioPatch({ rain: false }),
      hazardsOn: () => setStudioPatch({ hazards: true }), hazardsOff: () => setStudioPatch({ hazards: false }),
      brakesOn: () => setStudioPatch({ brakes: true }), brakesOff: () => setStudioPatch({ brakes: false }),
      camera: () => nextCam(),
      gearR: () => driveActions.setGear("R"), gearD: () => driveActions.setGear("D"), gearP: () => driveActions.setGear("P"), gearN: () => driveActions.setGear("N"),
      leftInd: () => { if (ind !== "left") driveActions.setIndicator("left"); }, rightInd: () => { if (ind !== "right") driveActions.setIndicator("right"); },
      indOff: () => { if (ind) driveActions.setIndicator(ind); },
      routeCity: () => pickRoute("City"), routeTrack: () => pickRoute("Track"), routeDesert: () => pickRoute("Desert"), routeGarage: () => pickRoute("Garage"),
    };
    map[a]();
  };
  const voiceDoRef = useRef(voiceDo);
  voiceDoRef.current = voiceDo;
  const voice = useVoice(uiLang, (a, heard) => { voiceDoRef.current(a); setVoiceMsg(`“${heard}” → ${a}`); });

  const beginChallenge = (id: ChallengeId) => {
    const env = CHALLENGES[id].env;
    const st = startChallenge(id, performance.now() / 1000);
    const go = () => { setAutoDrive(false); startDrive(env); challengeRef.current = st; setChallenge(st); };
    if (driving) { stopDrive(); window.setTimeout(go, 80); } else go();
  };
  // Phase 23: synthesised sound (created on the user's click; browsers require a gesture).
  const audio = useRef<StudioAudio | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [volume, setVolume] = useState(60);
  const toggleSound = async (on: boolean) => {
    setSoundOn(on);
    if (on && !audio.current) {
      const { StudioAudio } = await import("@/lib/studio-audio");
      audio.current = new StudioAudio(volume / 100);
      await audio.current.resume();
      audio.current.setHazards(studioRef.current.hazards);
    } else if (!on && audio.current) { audio.current.dispose(); audio.current = null; }
  };
  useEffect(() => { audio.current?.setVolume(volume / 100); }, [volume]);
  const indicatorOn = driving ? controls.st.indicator : null;
  const indicatingRef = useRef(false);
  indicatingRef.current = indicatorOn !== null || studio.hazards;
  // Phase 32: the reversing camera takes over in R (manual driving only).
  const reversing = driving && !autoDrive && controls.st.gear === "R";
  useEffect(() => { audio.current?.setHazards(studio.hazards || indicatorOn !== null); }, [studio.hazards, indicatorOn, soundOn]);
  const prevDoor = useRef(studio.doorDeg);
  useEffect(() => {
    const prev = prevDoor.current, now = studio.doorDeg;
    prevDoor.current = now;
    if (!audio.current) return;
    if (prev === 0 && now > 0) audio.current.doorOpen();
    if (prev > 0 && now === 0) { const t = window.setTimeout(() => audio.current?.doorClose(), 650); return () => window.clearTimeout(t); }
  }, [studio.doorDeg]);
  useEffect(() => () => { audio.current?.dispose(); audio.current = null; }, []);
  const onTelemetry = useCallback((t: DriveTelemetry) => {
    tripRef.current.last = t;
    const ch = challengeRef.current;
    if (ch && ch.status === "running") {
      const next = stepChallenge(ch, {
        dist: t.distanceM, kmh: t.kmh, gear: t.gear.startsWith("M") ? "D" : t.gear, x: t.x ?? 0, z: t.z ?? 0, h: t.h ?? 0, clock: t.clock ?? 0,
        laneOffset: t.laneOffset ?? 0, bumps: t.bumps ?? 0, lap: t.lap ?? 1, bestLap: t.bestLap ?? 0, lastLap: t.lastLap ?? 0,
        indicating: indicatingRef.current,
      }, performance.now() / 1000);
      challengeRef.current = next;
      setChallenge(next);
      if (next.status === "done") setBestScores(saveBest(next.id, next.score));
    }
    tripRef.current.top = Math.max(tripRef.current.top, t.kmh);
    audio.current?.update(t.kmh / 3.6, driveInput.current.throttle, true);
    onDriveSteer(t.steerDeg);
    audio.current?.setSkid(t.skid ?? 0);
    audio.current?.setPark(driveInput.current.gear === "R" ? (t.rearGap ?? 9) : null);
    setTelemetry((p) => (p.kmh === t.kmh && p.gear === t.gear && p.steerDeg === t.steerDeg && p.auto === t.auto && p.lane === t.lane && p.lap === t.lap && p.bestLap === t.bestLap && Math.abs((p.lapTime ?? 0) - (t.lapTime ?? 0)) < 0.1 && Math.abs(p.distanceM - t.distanceM) < 5 ? p : t));
  }, [driveInput, onDriveSteer]);
  useEffect(() => { if (!driving) audio.current?.update(0, 0, false); }, [driving]);
  const driveCfg = useMemo<DriveConfig | null>(() => (driving ? {
    active: true, cam: reversing ? "reverse" : driveCam, cams: Object.fromEntries([...DRIVE_CAMS, "reverse" as const].map((m) => [m, camLocal(spec, m)])),
    road: studio.env === "City", track: studio.env === "Track", wet: studio.wet || studio.rain,
    battery: { capacity: evCapacity, regen: evRegen, mode: evMode }, startSoc: evSocAtStart.current, bounds: studio.env === "Desert" ? 45 : studio.env === "Garage" ? 11 : studio.env === "Track" ? 1e6 : 15,
    wheelbase: spec.axleF - spec.axleR, wheelR: spec.wheelR, half: spec.half,
    auto: autoDrive, autoKmh,
    input: driveInput, live: driveLive, onTelemetry, reducedMotion: false,
  } : null), [driving, evCapacity, evRegen, evMode, driveCam, reversing, studio.env, studio.wet, studio.rain, spec, onTelemetry, autoDrive, autoKmh, driveInput]);
  useEffect(() => { if (driving && selection.kind !== "kvl") stopDrive(); }, [driving, selection.kind, stopDrive]);

  // Full-screen 3D studio: native Fullscreen API, or a fixed full-window view where the
  // browser has none (e.g. iPhone Safari). Esc / the exit button returns.
  const studioBox = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [pseudoFull, setPseudoFull] = useState(false);
  useEffect(() => {
    const on = () => setFullscreen(document.fullscreenElement === studioBox.current && studioBox.current !== null);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  useEffect(() => {
    if (!pseudoFull) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !driving) setPseudoFull(false); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", esc); };
  }, [pseudoFull, driving]);
  const isFull = fullscreen || pseudoFull;
  // Phase 35: on phones a test drive takes the whole window; suggest landscape in portrait.
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait)");
    const on = () => setPortrait(mq.matches && window.innerWidth < 900);
    on(); mq.addEventListener("change", on); window.addEventListener("resize", on);
    return () => { mq.removeEventListener("change", on); window.removeEventListener("resize", on); };
  }, []);
  const autoFull = useRef(false);
  useEffect(() => {
    if (driving && window.innerWidth < 900 && !document.fullscreenElement) { autoFull.current = true; setPseudoFull(true); }
    if (!driving && autoFull.current) { autoFull.current = false; setPseudoFull(false); }
  }, [driving]);
  const toggleFullscreen = () => {
    const el = studioBox.current;
    if (!el) return;
    if (document.fullscreenElement) { void document.exitFullscreen(); return; }
    if (pseudoFull) { setPseudoFull(false); return; }
    if (el.requestFullscreen) el.requestFullscreen().catch(() => setPseudoFull(true));
    else setPseudoFull(true);
  };

  const car = {
    model: bodyId,
    paintHex: paint.hex, finish: paint.finish, wheel, rim, tint, ambient, trim, packageName,
    doorDeg: studio.doorDeg, headlights: studio.headlights, indicator: indicatorOn, braking: studio.brakes, hazards: studio.hazards,
    steerDeg: studio.steerDeg, rolling: studio.rolling,
    rideMm: studio.rideMm + (packageName === "Performance" ? -15 : 0),
  };

  return <>
    <PageHeading eyebrow="DESIGN GARAGE / 06" title="3D Car Customizer" description="Configure the exterior and cabin, then drive the real-time 3D studio from a hardware console: orbit, light, open the doors, steer the wheels and step inside."/>
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div className="flex items-center gap-2 text-[10px] tracking-[.16em] text-[#737A80]"><span className="status-dot"/> DESIGN SESSION <span className="rounded-full border border-[#DCDDD8] px-2 py-1">CONCEPT MODEL</span></div>
      <div className="flex gap-2"><button className="btn" onClick={reset}><RotateCcw size={13}/> Reset</button><button className="btn btn-primary" onClick={()=>setSaved(true)}><Check size={13}/> Save configuration</button></div>
    </div>

    {saved && <div role="status" className="mb-4 rounded-xl border border-[#B9C9BA] bg-[#F1F5F0] px-4 py-3 text-xs text-[#47634C] flex items-center gap-2"><Check size={15}/> Configuration saved in this session. This is a local demo state; no account or cloud storage is connected.</div>}

    <div className="mb-5" data-tour="models">
      <ModelSelector selection={selection} library={library} libraryError={libraryError} importState={importState}
        onSelect={onSelectModel} onImport={onImport} onUpdate={onUpdateModel} onDelete={onDeleteModel} />
    </div>

    {/* Options panel: paint, wheels, interior and package, above the full-width studio */}
    <section className="panel panel-pad mb-5" aria-label="Paint, wheels, interior and package" data-tour="options">
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-[1.35fr_1fr_1fr_1fr]">
          <div className="min-w-0">
          <div className="flex items-center justify-between"><div className="section-title">Exterior paint</div><span className="kicker">{paints.length} FINISHES</span></div>
          <div className="grid grid-cols-4 gap-3 mt-4">
            {paints.map((p,i)=><button key={p.name} onClick={()=>{setPaint(p);setSaved(false)}} aria-label={p.name} aria-pressed={paintPreset===i} title={p.name} className={`group flex flex-col items-center gap-2 rounded-xl p-2 border ${paintPreset===i?"border-[#A58B62] bg-[#F8F6F1]":"border-transparent hover:border-[#DCDDD8]"}`}><span className="h-9 w-9 rounded-full border border-black/10 shadow-inner grid place-items-center" style={{background:p.hex}}>{paintPreset===i&&<Check size={15} color={i===0||i===4?"#343A3C":"white"}/>}</span><span className="text-[9px] text-[#737A80] text-center leading-3">{p.name.split(" ")[0]}</span></button>)}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[10px] text-[#737A80]"><span className="h-3 w-3 rounded-full border border-black/10" style={{background:paint.hex}}/>{paint.name} · {paint.finish}</div>
          </div>
          <div className="min-w-0 md:border-l md:border-[#D3D2CC] md:pl-5">
          <div className="flex items-center justify-between"><div className="section-title">Wheel collection</div><Circle size={17} className="text-[#A58B62]"/></div>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {(["Aero","Sport","Classic"] as Wheel[]).map(w=><button key={w} onClick={()=>{setWheel(w);setSaved(false)}} className={`rounded-xl border p-2 text-center ${wheel===w?"border-[#A58B62] bg-[#F8F6F1]":"border-[#E1E1DB] hover:bg-[#F8F8F5]"}`}><div className="mx-auto mb-2 h-10 w-10 rounded-full border-[5px] border-[#353B3D] bg-[radial-gradient(circle,#AEB5B2_0_25%,#596164_27%_55%,#D0D2CC_58%_65%,#343A3C_67%)]"/><span className="text-[10px]">{w}</span></button>)}
          </div>
          </div>
          <div className="min-w-0 xl:border-l xl:border-[#D3D2CC] xl:pl-5">
          <div className="flex items-center gap-2"><Armchair size={17} className="text-[#A58B62]"/><div className="section-title">Interior atmosphere</div></div>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {([{name:"Charcoal",color:"#3D4446"},{name:"Ivory",color:"#D8D0BE"},{name:"Saddle",color:"#87664D"}] as const).map(t=><button key={t.name} onClick={()=>{setTrim(t.name);setSaved(false)}} className={`rounded-xl border p-2 ${trim===t.name?"border-[#A58B62] bg-[#F8F6F1]":"border-[#E1E1DB]"}`}><span className="block h-7 rounded-md mb-2" style={{background:t.color}}/><span className="text-[10px]">{t.name}</span></button>)}
          </div>
          </div>
          <div className="min-w-0 md:border-l md:border-[#D3D2CC] md:pl-5">
          <div className="section-title">Equipment package</div>
          <div className="space-y-2 mt-3">
            {(["Touring","Luxury","Performance"] as const).map(p=><button key={p} onClick={()=>{setPackageName(p);setSaved(false)}} className={`w-full flex items-center justify-between rounded-xl border px-3 py-3 text-xs ${packageName===p?"border-[#A58B62] bg-[#F8F6F1]":"border-[#E1E1DB]"}`}><span>{p}</span>{packageName===p&&<Check size={14} className="text-[#947B55]"/>}</button>)}
          </div>
          </div>
      </div>
    </section>

    <div data-tour="studio">
      <section className="panel flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5">
          <div><div className="kicker">{activeMeta ? `IMPORTED MODEL / ${(activeMeta.maker || "YOUR FILE").toUpperCase()}` : `KVL CONCEPT / ${spec.segment.toUpperCase()}`}</div><div className="section-title mt-1">Exterior studio</div></div>
          <div className="flex items-center gap-4">
            <div className="text-right"><div className="kicker">MODEL</div><div className="metric mt-1 whitespace-nowrap text-sm">{activeMeta ? activeMeta.name : spec.name}</div></div>
            <button type="button" className="btn" onClick={toggleFullscreen} aria-pressed={isFull}><Maximize2 size={13} aria-hidden /> Full screen</button>
          </div>
        </div>
        <div ref={studioBox} className={`instrument relative !p-0 ${isFull ? "flex flex-col !rounded-none" : "mx-4 mt-4"} ${pseudoFull ? "!fixed inset-0 z-[100]" : ""}`} style={{ background: "#E9E8E4" }}>
          {driving && portrait && (
            <div role="status" className="pointer-events-none absolute left-1/2 top-1/3 z-30 -translate-x-1/2 rounded-xl bg-black/70 px-4 py-2 text-center text-[12px] text-white">Rotate your phone to landscape for the best driving view</div>
          )}
          {isFull && (
            <button type="button" onClick={toggleFullscreen} className="btn absolute left-1/2 top-3 z-30 -translate-x-1/2 !py-1.5 text-[11px]">
              <Minimize2 size={13} aria-hidden /> Exit full screen
            </button>
          )}
          <div className={`pointer-events-none absolute left-4 top-4 z-10 flex flex-wrap gap-3 ${driving ? "invisible" : ""}`}>
            <span className="rounded bg-white/80 px-2 py-1"><Led color={mode === "3d" ? "green" : "amber"} on label={mode === "3d" ? "REAL-TIME 3D · WEBGL" : mode === "2d" ? "2D FALLBACK" : "STARTING"} /></span>
          </div>
          <div className={`pointer-events-none absolute right-4 top-4 z-10 hidden rounded bg-white/80 ${driving ? "" : "sm:block"} px-2 py-1 font-mono text-[10px] tracking-[.1em] text-[#5F666B]`}>{activeMeta ? "IMPORTED FILE · LICENSED BY YOU" : "CONCEPT MODEL · NOT CAD"}</div>
          {driving && <DriveHud t={telemetry} cam={driveCam} onCam={nextCam} onPickCam={setDriveCam} auto={autoDrive} onAuto={() => setAutoDrive((a) => !a)} road={studio.env === "City"} track={studio.env === "Track"} onExit={stopDrive} reversing={reversing} warnings={assistWarnings(telemetry, { city: studio.env === "City", indicating: indicatorOn !== null || studio.hazards })} ctl={controls.st} act={controls.actions} hazards={studio.hazards} onHazards={() => setStudioPatch({ hazards: !studioRef.current.hazards })} />}
          {driving && challenge && challenge.status === "running" && <div className="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2"><ChallengeBanner st={challenge} /></div>}
          {challenge && challenge.status === "done" && <ChallengeResult st={challenge} best={bestScores[challenge.id]} onRetry={() => beginChallenge(challenge.id)} onClose={() => { if (driving) stopDrive(); else { challengeRef.current = null; setChallenge(null); } }} />}
          <div className={isFull ? "min-h-0 w-full flex-1 overflow-hidden" : "h-[420px] w-full overflow-hidden rounded-[13px] md:h-[600px] xl:h-[680px]"}>
            <StudioViewport car={car} env={studio.env} turntable={studio.turntable} reflections={studio.reflections} exposure={studio.exposure} keyLightDeg={studio.keyLightDeg} camera={cmd} onUserCamera={onUserCamera} onModeChange={onModeChange} imported={imported} onImportStatus={onImportStatus} captureRef={captureRef} canvasRef={canvasRef} quality={effectiveQuality} hour={studio.hour} wet={studio.wet} cinematic={cue} onCinematicDone={() => finishFilm(true)} onFps={onFps} modelRef={modelRef} drive={driveCfg} challenge={driving ? challenge?.id ?? null : null} rain={studio.rain} cabinCam={studio.cabinCam} modelName={activeMeta ? `${activeMeta.maker ? activeMeta.maker + " " : ""}${activeMeta.name} (imported model)` : `KVL ${spec.name.replace(/^KVL[- ]?/, "")} concept`} />
          </div>
        </div>
        <div className="mx-4 mt-4 flex items-start gap-2 text-[11px] leading-4 text-[#80858A]"><Move3d size={14} className="mt-0.5 shrink-0" aria-hidden /> Drag to orbit · scroll or pinch to zoom · the console below controls camera, lighting and the car</div>
        <div className="grid grid-cols-3 divide-x divide-[#D3D2CC] mt-4 border-t border-[#D3D2CC]">
          <div className="p-4"><div className="kicker">BODY FINISH</div><div className="text-xs mt-1 font-semibold">{paint.finish}</div></div>
          <div className="p-4"><div className="kicker">WHEEL DESIGN</div><div className="text-xs mt-1 font-semibold">{wheel}</div></div>
          <div className="p-4"><div className="kicker">CABIN TRIM</div><div className="text-xs mt-1 font-semibold">{trim}</div></div>
        </div>
      </section>

    </div>

    <div className="mt-5" data-tour="console"><StudioConsole state={studio} set={setStudioPatch} onView={onView} mode={mode} vehicle={selection.kind === "kvl"} fps={fps} effectiveQuality={effectiveQuality} /></div>

    <div className="mt-5" data-tour="paint">
      <PaintStudio paint={paint} onPaint={(p) => { setPaint(p); setSaved(false); }} rim={rim} onRim={setRim} tint={tint} onTint={setTint}
        ambient={ambient} onAmbient={setAmbient} disabled={selection.kind === "import"} />
    </div>

    <div className="mt-5">
      <LooksGallery looks={looks} canCapture={mode === "3d"} onPhoto={onPhoto} onSave={(n) => { void onSaveLook(n); }} onLoad={onLoadLook} onDelete={onDeleteLook} notice={lookNotice} />
    </div>

    <div className="mt-5">
      <CinematicPanel shot={shot} onShot={setShot} seconds={filmSeconds} onSeconds={setFilmSeconds} record={recordFilm} onRecord={setRecordFilm} canRecord={canRecord}
        playing={cue !== null} onPlay={playFilm} onStop={() => finishFilm(false)} status={filmStatus} disabled={mode !== "3d"} />
    </div>

    <div className="mt-5" data-tour="drive">
      <Plate code="DRV-22" title="Test drive" status={<Led color={driving ? "green" : "amber"} on label={driving ? "DRIVING · SIMULATION" : "READY"} />}>
        <div className="flex flex-wrap items-center gap-3">
          {driving
            ? <button type="button" className="btn" onClick={stopDrive}>Exit drive</button>
            : <button type="button" className="btn btn-primary" onClick={() => startDrive()} disabled={selection.kind !== "kvl" || mode !== "3d" || cue !== null}>Start test drive</button>}
          <ToggleSwitch label="Autopilot" checked={autoDrive} onChange={setAutoDrive} led="green" onLabel="AUTO" offLabel="MANUAL" />
          <div inert={!autoDrive} className={autoDrive ? "" : "opacity-40"}>
            <MetalKnob label="Auto speed" value={autoKmh} min={20} max={90} step={5} unit="km/h" size={84} defaultValue={50} scale="leds" onChange={setAutoKmh} />
          </div>
          <span className="max-w-xl text-[11px] leading-5 text-[#5F666B]">Keyboard: W/↑ accelerate · S/↓ brake · A/D or ←/→ steer · gears P / R (reverse) / N / F (drive), 1–6 manual, −/+ shift · Q/E left/right indicator · H hazards · L lock accelerator · O autopilot · C camera · Esc exit. On screen: steering wheel (drag), pedals with locks, and a throttle hold slider that stays where you leave it.</span>
        </div>
        <div className="mt-4">
          <div className="control-label mb-2">Route / location</div>
          <div role="group" aria-label="Test drive route" className="grid max-w-[520px] grid-cols-4 gap-2">
            {(["City", "Track", "Desert", "Garage"] as const).map((env) => (
              <PushKey key={env} tone="light" lamp="green" pressed={(driving ? studio.env : (["City", "Track", "Desert", "Garage"].includes(studio.env) ? studio.env : "City")) === env}
                onClick={() => pickRoute(env)} className="!min-w-0 w-full !px-1 !text-[10px]">{env.toUpperCase()}</PushKey>
            ))}
          </div>
          <p className="mt-1 text-[11px] leading-4">City street with traffic and signals · race Track with laps · Desert road · underground Garage. Changing it during a drive restarts the drive there.</p>
        </div>
        <div className="mt-4 rounded-xl border border-[#D3D2CC] p-3">
          <div className="flex flex-wrap items-center gap-4">
            <ToggleSwitch label="Voice control" checked={voice.on} onChange={(v) => (v ? voice.start() : voice.stop())} led="green" onLabel="MIC" offLabel="OFF" />
            <div className="min-w-0 flex-1 text-[11px] leading-4">
              <div className="font-semibold">Say: “lights on / batti jalao”, “darwaza kholo”, “autopilot chalu”, “start drive”, “reverse”, “baya indicator”, “track”, “barish”…</div>
              <div role="status" className="mt-1 font-mono text-[10.5px]">{voice.error ?? (voice.on ? (voiceMsg ?? `Listening (${uiLang === "hi" ? "Hindi" : "English"})…`) : voiceOk ? "Off" : "Not supported in this browser")}</div>
            </div>
          </div>
          <p className="mt-2 text-[10.5px] leading-4">Uses your browser&apos;s speech recognition (Chrome, Edge, Safari). In Chrome and Edge the audio is sent to the browser maker&apos;s speech service; nothing is stored by this app. Language follows the EN / हिंदी switch.</p>
        </div>
        <ChallengePicker best={bestScores} onStart={beginChallenge} disabled={selection.kind !== "kvl" || mode !== "3d" || cue !== null} />
        <p className="mt-3 text-[11px] leading-5 text-[#80858A]">Drives the selected KVL model down a four-lane city street with traffic (left-hand traffic), or around the Desert/Garage if chosen. Autopilot keeps the lane, holds the set speed and brakes for cars ahead; pressing brake always overrides it. Eight cameras: chase, driver, passenger, rear seat, dash, bonnet, wheel and top. The motion is a simple visual model — not validated vehicle physics and not connected to any car.{selection.kind !== "kvl" ? " Test drives need a KVL body style." : ""}</p>
      </Plate>
    </div>

    <div className="mt-5">
      <Plate code="SND-23" title="Sound" status={<Led color={soundOn ? "green" : "amber"} on label={soundOn ? "SOUND ON" : "MUTED"} />}>
        <div className="flex flex-wrap items-center gap-6">
          <ToggleSwitch label="Studio sound" checked={soundOn} onChange={(v) => { void toggleSound(v); }} led="green" onLabel="ON" offLabel="MUTE" />
          <div inert={!soundOn} className={soundOn ? "" : "opacity-40"}>
            <MetalKnob label="Volume" value={volume} min={0} max={100} step={1} unit="%" size={88} defaultValue={60} scale="leds" onChange={setVolume} />
          </div>
          <p className="max-w-md text-[11px] leading-5 text-[#80858A]">Synthesised in the browser (no audio files): electric-motor hum, inverter whine and wind during a test drive, door latch and thump, hazard-relay ticks. Off by default; illustrative sound design, not recordings of a real car.</p>
        </div>
      </Plate>
    </div>

    <div className="mt-5" data-tour="trips">
      <TripLog trips={trips} onClear={() => { setTrips([]); saveTrips([]); }} />
    </div>

    <div className="mt-5">
      <ArPanel busy={arBusy} arSupported={arOk} quickLook={quickLook} disabled={selection.kind === "import" || mode !== "3d"} status={arStatus}
        onGlb={() => { void exportModel("glb"); }} onUsdz={() => { void exportModel("usdz"); }} onStartAr={() => { void startAr(); }} />
    </div>

    <div className="mt-5">
      <CompareShare current={currentLook} looks={looks} onShareLink={shareLink} onPrint={printSheet} />
    </div>

    <section className="panel panel-pad mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><div className="kicker">CONFIGURATION SUMMARY</div><div className="section-title mt-1">{activeMeta ? `${activeMeta.name} (imported)` : `Your ${spec.name} concept`}</div></div><div className="text-right"><div className="kicker">ILLUSTRATIVE BASE ESTIMATE</div><div className="metric text-2xl mt-1">{activeMeta ? "—" : `₹${estimate.toLocaleString("en-IN")}`}</div></div></div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-5">
        {(activeMeta ? [["Model",activeMeta.name],["Manufacturer",activeMeta.maker || "—"],["Source / licence",activeMeta.licence],["Stored","This browser only"]] : [["Model",spec.name],["Paint",paint.name],["Wheels",wheel],["Interior",trim],["Package",packageName]]).map(([label,value])=><div key={label} className="rounded-xl bg-[#F7F7F3] p-3"><div className="kicker">{label}</div><div className="text-xs font-semibold mt-1">{value}</div></div>)}
      </div>
      {activeMeta && <p className="text-[11px] leading-5 text-[#80858A] mt-4">Paint, wheel, trim and package choices apply to KVL body styles only; an imported model is shown with its own materials, brand names and logos exactly as in your file. No price is estimated for imported models.</p>}
      <p className="text-[10px] leading-5 text-[#969A95] mt-4">The KVL vehicles are original procedural concept models (lofted bodies, opening doors, interiors) — not copies of any manufacturer&apos;s car — rendered in real time with WebGL (Three.js). It is not a production CAD model, a scan of any real car, or a manufacturer configurator; proportions, materials and lighting are illustrative. Console controls move the 3D model only and are not connected to any vehicle. Where WebGL is unavailable, a flat 2D illustration is shown instead. The displayed rupee amount is a fictional demo estimate, not a market quote. Configuration is held only in the current browser session. Imported .glb files are stored only in this browser and remain the property of their rights holders; import only files you are licensed to use.</p>
    </section>
  </>;
}
