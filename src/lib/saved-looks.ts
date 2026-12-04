/**
 * Saved customizer "looks" (Phase 13): model, paint, wheels, trim, package and the
 * studio set-up, with a small JPEG thumbnail. Kept only in this browser's localStorage
 * and sanitised on every load.
 */
import { BODY_STYLE_IDS, type BodyStyleId } from "@/components/customizer/body-specs";
import { FINISHES, STUDIO_ENVS, type Finish, type PackageName, type Paint, type RimFinish, type StudioEnv, type Trim, type View, type Wheel } from "@/components/customizer/options";

export type LookStudio = {
  azimuth: number; elevation: number; distance: number; view: View | null;
  keyLightDeg: number; exposure: number; env: StudioEnv; reflections: boolean; headlights: boolean;
  steerDeg: number; doorDeg: number; rideMm: number; hazards: boolean; brakes: boolean; rolling: boolean; turntable: boolean;
  hour: number; wet: boolean; rain?: boolean;
};

export type SavedLook = {
  id: string;
  name: string;
  createdAt: string;
  model: BodyStyleId;
  paint: Paint;
  wheel: Wheel;
  rim: RimFinish;
  trim: Trim;
  packageName: PackageName;
  tint: number;
  ambient: string | null;
  studio: LookStudio;
  thumb: string;
};

export const LOOKS_KEY = "kvl-saved-looks";
export const LOOKS_LIMIT = 12;

const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const bool = (v: unknown) => v === true;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const HEX = /^#[0-9a-fA-F]{6}$/;

export function sanitizeLook(v: unknown): SavedLook | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const id = text(r.id, 64), name = text(r.name, 60);
  if (!id || !name) return null;
  const p = (r.paint ?? {}) as Record<string, unknown>;
  const st = (r.studio ?? {}) as Record<string, unknown>;
  const thumb = typeof r.thumb === "string" && r.thumb.startsWith("data:image/jpeg;base64,") && r.thumb.length < 200_000 ? r.thumb : "";
  const view = st.view === null ? null : pick(st.view, ["Side", "Front", "Rear", "Top", "Cabin"] as const, "Side");
  return {
    id, name,
    createdAt: text(r.createdAt, 40),
    model: pick(r.model, BODY_STYLE_IDS, "coupe"),
    paint: { name: text(p.name, 40) || "Custom", hex: typeof p.hex === "string" && HEX.test(p.hex) ? p.hex : "#E9E8E1", finish: pick<Finish>(p.finish, FINISHES, "Solid") },
    wheel: pick(r.wheel, ["Aero", "Sport", "Classic"] as const, "Aero"),
    rim: pick(r.rim, ["Silver", "Black", "Bronze"] as const, "Silver"),
    trim: pick(r.trim, ["Charcoal", "Ivory", "Saddle"] as const, "Charcoal"),
    packageName: pick(r.packageName, ["Touring", "Luxury", "Performance"] as const, "Touring"),
    tint: num(r.tint, 0, 100, 55),
    ambient: typeof r.ambient === "string" && HEX.test(r.ambient) ? r.ambient : null,
    studio: {
      azimuth: num(st.azimuth, -180, 180, 8), elevation: num(st.elevation, 2, 85, 10), distance: num(st.distance, 3.6, 12, 7.4), view,
      keyLightDeg: num(st.keyLightDeg, 0, 360, 40), exposure: num(st.exposure, -1.5, 1.5, 0),
      env: pick(st.env, STUDIO_ENVS, "Studio"),
      reflections: st.reflections !== false, headlights: bool(st.headlights),
      steerDeg: num(st.steerDeg, -35, 35, 0), doorDeg: num(st.doorDeg, 0, 65, 0), rideMm: num(st.rideMm, -30, 30, 0),
      hazards: bool(st.hazards), brakes: bool(st.brakes), rolling: bool(st.rolling), turntable: bool(st.turntable),
      hour: num(st.hour, 0, 24, 12), wet: bool(st.wet), rain: bool(st.rain),
    },
    thumb,
  };
}

export function loadLooks(): SavedLook[] {
  try {
    const raw = window.localStorage.getItem(LOOKS_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.map(sanitizeLook).filter((l): l is SavedLook => l !== null).slice(0, LOOKS_LIMIT) : [];
  } catch { return []; }
}

/** Saves the list; returns false when the browser refuses (e.g. storage full). */
export function storeLooks(list: SavedLook[]) {
  try { window.localStorage.setItem(LOOKS_KEY, JSON.stringify(list.slice(0, LOOKS_LIMIT))); return true; } catch { return false; }
}

/** Downscales a PNG data URL to a small JPEG thumbnail. */
export function makeThumb(png: string, w = 320, h = 200): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d");
      if (!g) { resolve(""); return; }
      const s = Math.max(w / img.width, h / img.height);
      const dw = img.width * s, dh = img.height * s;
      g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => resolve("");
    img.src = png;
  });
}

/* ---------------------------------------------------------------- share links (Phase 19) */

/** Encodes a look (without its thumbnail) as URL-safe base64 for a share link. */
export function encodeLook(look: SavedLook): string {
  const { thumb: _thumb, ...rest } = look;
  void _thumb;
  const bytes = new TextEncoder().encode(JSON.stringify(rest));
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Decodes and sanitises a shared look; null for anything invalid. Input is capped in size. */
export function decodeLook(code: string): SavedLook | null {
  try {
    if (code.length > 6000) return null;
    const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return sanitizeLook({ ...JSON.parse(new TextDecoder().decode(bytes)), thumb: "" });
  } catch { return null; }
}
