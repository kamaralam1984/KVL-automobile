"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const POWERTRAINS = ["Petrol", "Diesel", "CNG", "Hybrid", "EV"] as const;
export type Powertrain = (typeof POWERTRAINS)[number];

/**
 * Optional specifications entered by the owner (for example from the registration
 * certificate or brochure). Missing values stay undefined and are shown as "Not provided".
 */
export type VehicleSpecs = {
  powerKw?: number;
  torqueNm?: number;
  /** km/L for Petrol, Diesel and Hybrid; km/kg for CNG. */
  fuelEconomy?: number;
  /** EV only. */
  energyKwhPer100Km?: number;
  /** EV only: declared or owner-observed range. */
  rangeKm?: number;
  kerbWeightKg?: number;
  priceInr?: number;
  seats?: number;
  bootLitres?: number;
};

export type GarageVehicle = {
  id: string;
  nickname: string;
  make: string;
  model: string;
  variant: string;
  year: number;
  powertrain: Powertrain;
  registration: string;
  colour: string;
  odometerKm: number;
  specs: VehicleSpecs;
  createdAt: string;
  updatedAt: string;
};

export type GarageVehicleInput = Omit<GarageVehicle, "id" | "createdAt" | "updatedAt">;

/** Valid ranges, shared by the form validation and the storage sanitizer. */
export const LIMITS = {
  year: { min: 1950, max: new Date().getFullYear() + 1 },
  odometerKm: { min: 0, max: 2_000_000 },
  powerKw: { min: 1, max: 1500 },
  torqueNm: { min: 1, max: 3000 },
  fuelEconomy: { min: 1, max: 100 },
  energyKwhPer100Km: { min: 5, max: 60 },
  rangeKm: { min: 10, max: 1500 },
  kerbWeightKg: { min: 300, max: 5000 },
  priceInr: { min: 10_000, max: 100_000_000 },
  seats: { min: 1, max: 12 },
  bootLitres: { min: 0, max: 3000 },
} as const;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : undefined;

function sanitizeSpecs(raw: unknown): VehicleSpecs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const specs: VehicleSpecs = {};
  (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).forEach((key) => {
    if (key === "year" || key === "odometerKm") return;
    const value = num(r[key], LIMITS[key].min, LIMITS[key].max);
    if (value !== undefined) specs[key] = value;
  });
  return specs;
}

/** Returns a valid vehicle, or null when required fields are missing or invalid. */
export function sanitizeVehicle(raw: unknown): GarageVehicle | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const make = text(r.make, 40);
  const model = text(r.model, 40);
  const year = num(r.year, LIMITS.year.min, LIMITS.year.max);
  const odometerKm = num(r.odometerKm, LIMITS.odometerKm.min, LIMITS.odometerKm.max);
  const powertrain = POWERTRAINS.includes(r.powertrain as Powertrain) ? (r.powertrain as Powertrain) : null;
  if (!make || !model || year === undefined || odometerKm === undefined || !powertrain) return null;
  const now = new Date().toISOString();
  return {
    id: text(r.id, 64) || makeId(),
    nickname: text(r.nickname, 40),
    make,
    model,
    variant: text(r.variant, 40),
    year: Math.round(year),
    powertrain,
    registration: text(r.registration, 15).toUpperCase(),
    colour: text(r.colour, 30),
    odometerKm: Math.round(odometerKm),
    specs: sanitizeSpecs(r.specs),
    createdAt: text(r.createdAt, 40) || now,
    updatedAt: text(r.updatedAt, 40) || now,
  };
}

export function sanitizeVehicleList(raw: unknown): GarageVehicle[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .map(sanitizeVehicle)
    .filter((v): v is GarageVehicle => {
      if (!v || seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
}

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const vehicleTitle = (v: Pick<GarageVehicle, "make" | "model" | "year">) => `${v.year} ${v.make} ${v.model}`;
export const vehicleLabel = (v: GarageVehicle) => v.nickname || vehicleTitle(v);

type GarageStore = {
  vehicles: GarageVehicle[];
  primaryId: string | null;
  hydrated: boolean;
  add: (input: GarageVehicleInput) => string;
  update: (id: string, input: GarageVehicleInput) => void;
  remove: (id: string) => void;
  setPrimary: (id: string) => void;
  replaceAll: (vehicles: GarageVehicle[], primaryId: string | null) => void;
  clear: () => void;
};

export const useGarageStore = create<GarageStore>()(
  persist(
    (set) => ({
      vehicles: [],
      primaryId: null,
      hydrated: false,
      add: (input) => {
        const now = new Date().toISOString();
        const id = makeId();
        set((s) => ({
          vehicles: [...s.vehicles, { ...input, id, createdAt: now, updatedAt: now }],
          primaryId: s.primaryId ?? id,
        }));
        return id;
      },
      update: (id, input) =>
        set((s) => ({
          vehicles: s.vehicles.map((v) => (v.id === id ? { ...v, ...input, updatedAt: new Date().toISOString() } : v)),
        })),
      remove: (id) =>
        set((s) => {
          const vehicles = s.vehicles.filter((v) => v.id !== id);
          const primaryId = s.primaryId === id ? (vehicles[0]?.id ?? null) : s.primaryId;
          return { vehicles, primaryId };
        }),
      setPrimary: (id) => set({ primaryId: id }),
      replaceAll: (vehicles, primaryId) =>
        set({ vehicles, primaryId: vehicles.some((v) => v.id === primaryId) ? primaryId : (vehicles[0]?.id ?? null) }),
      clear: () => set({ vehicles: [], primaryId: null }),
    }),
    {
      name: "kvl-studio-garage",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: ({ vehicles, primaryId }) => ({ vehicles, primaryId }),
      merge: (persisted, current) => {
        const p = (persisted && typeof persisted === "object" ? persisted : {}) as Record<string, unknown>;
        const vehicles = sanitizeVehicleList(p.vehicles);
        const primaryId = typeof p.primaryId === "string" && vehicles.some((v) => v.id === p.primaryId)
          ? p.primaryId
          : (vehicles[0]?.id ?? null);
        return { ...current, vehicles, primaryId };
      },
      onRehydrateStorage: () => () => {
        useGarageStore.setState({ hydrated: true });
      },
    },
  ),
);
