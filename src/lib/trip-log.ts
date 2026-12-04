/**
 * Phase 29 trip log: one entry per test drive (simulation) — model, route, distance,
 * duration, top and average speed, laps and best lap. Stored in this browser only
 * (localStorage "kvl-trips", newest first, max 60) and sanitised on load.
 */
import { BODY_STYLE_IDS, type BodyStyleId } from "@/components/customizer/body-specs";
import { STUDIO_ENVS, type StudioEnv } from "@/components/customizer/options";

export type Trip = {
  id: string;
  at: string;
  model: BodyStyleId;
  env: StudioEnv;
  distanceM: number;
  seconds: number;
  topKmh: number;
  laps: number;
  bestLap: number;
  auto: boolean;
};

export const TRIPS_KEY = "kvl-trips";
export const TRIPS_LIMIT = 60;

const num = (v: unknown, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min; };

export function sanitizeTrip(v: unknown): Trip | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.slice(0, 64) : "";
  if (!id) return null;
  return {
    id,
    at: typeof r.at === "string" ? r.at.slice(0, 40) : "",
    model: BODY_STYLE_IDS.includes(r.model as BodyStyleId) ? (r.model as BodyStyleId) : "coupe",
    env: STUDIO_ENVS.includes(r.env as StudioEnv) ? (r.env as StudioEnv) : "City",
    distanceM: num(r.distanceM, 0, 1e7),
    seconds: num(r.seconds, 0, 1e6),
    topKmh: num(r.topKmh, 0, 400),
    laps: Math.round(num(r.laps, 0, 1e4)),
    bestLap: num(r.bestLap, 0, 1e5),
    auto: r.auto === true,
  };
}

export function loadTrips(): Trip[] {
  try {
    const arr: unknown = JSON.parse(window.localStorage.getItem(TRIPS_KEY) ?? "[]");
    return Array.isArray(arr) ? arr.map(sanitizeTrip).filter((t): t is Trip => t !== null).slice(0, TRIPS_LIMIT) : [];
  } catch { return []; }
}

export function saveTrips(list: Trip[]) {
  try { window.localStorage.setItem(TRIPS_KEY, JSON.stringify(list.slice(0, TRIPS_LIMIT))); return true; } catch { return false; }
}

/** Adds a trip if it is long enough to be meaningful (≥ 20 m or ≥ 1 lap). */
export function addTrip(list: Trip[], t: Omit<Trip, "id" | "at">): Trip[] {
  if (t.distanceM < 20 && t.laps < 1) return list;
  const trip: Trip = { ...t, id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `t${Date.now()}`, at: new Date().toISOString() };
  return [trip, ...list].slice(0, TRIPS_LIMIT);
}

export const avgKmh = (t: Trip) => (t.seconds > 0 ? (t.distanceM / t.seconds) * 3.6 : 0);
