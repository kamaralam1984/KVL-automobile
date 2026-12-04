"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const SERVICE_CATEGORIES = ["Periodic service", "Oil & filters", "Tyres & brakes", "Battery", "Repair", "Inspection", "Other"] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export type ServiceRecord = {
  id: string;
  /** ISO date, YYYY-MM-DD */
  date: string;
  odometer: number;
  category: ServiceCategory;
  cost: number;
  notes: string;
};

export type ServicePlan = {
  odometer: number;
  interval: number;
  lastService: number;
  /** ISO date or "" when no reminder is set. */
  nextDate: string;
};

export const MAINTENANCE_LIMITS = {
  odometer: { min: 0, max: 2_000_000 },
  interval: { min: 3000, max: 20000 },
  cost: { min: 0, max: 10_000_000 },
  notes: 160,
} as const;

/** Example entries shown on first visit, clearly labelled as demo data in the UI. */
export const DEMO_RECORDS: ServiceRecord[] = [
  { id: "demo-1", date: "2026-10-12", odometer: 12000, category: "Periodic service", cost: 6500, notes: "Oil, filters and general inspection" },
  { id: "demo-2", date: "2026-07-08", odometer: 8500, category: "Tyres & brakes", cost: 4200, notes: "Tyre rotation and brake inspection" },
];
export const DEFAULT_PLAN: ServicePlan = { odometer: 14500, interval: 10000, lastService: 12000, nextDate: "2027-04-12" };

const isoDate = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
const num = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : null);

export function sanitizeRecord(raw: unknown): ServiceRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const date = isoDate(r.date);
  const odometer = num(r.odometer, MAINTENANCE_LIMITS.odometer.min, MAINTENANCE_LIMITS.odometer.max);
  const cost = num(r.cost, MAINTENANCE_LIMITS.cost.min, MAINTENANCE_LIMITS.cost.max);
  const category = SERVICE_CATEGORIES.includes(r.category as ServiceCategory) ? (r.category as ServiceCategory) : null;
  const id = typeof r.id === "string" || typeof r.id === "number" ? String(r.id).slice(0, 64) : null;
  if (!date || odometer === null || cost === null || !category || !id) return null;
  return { id, date, odometer, cost, category, notes: typeof r.notes === "string" ? r.notes.trim().slice(0, MAINTENANCE_LIMITS.notes) : "" };
}

export function sanitizePlan(raw: unknown): ServicePlan {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const odometer = num(r.odometer, MAINTENANCE_LIMITS.odometer.min, MAINTENANCE_LIMITS.odometer.max) ?? DEFAULT_PLAN.odometer;
  return {
    odometer,
    interval: num(r.interval, MAINTENANCE_LIMITS.interval.min, MAINTENANCE_LIMITS.interval.max) ?? DEFAULT_PLAN.interval,
    lastService: Math.min(num(r.lastService, 0, MAINTENANCE_LIMITS.odometer.max) ?? DEFAULT_PLAN.lastService, Math.max(odometer, 0)),
    nextDate: r.nextDate === "" ? "" : isoDate(r.nextDate) ?? DEFAULT_PLAN.nextDate,
  };
}

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

type MaintenanceStore = {
  records: ServiceRecord[];
  plan: ServicePlan;
  hydrated: boolean;
  addRecord: (input: Omit<ServiceRecord, "id">) => void;
  removeRecord: (id: string) => void;
  setPlan: (patch: Partial<ServicePlan>) => void;
  reset: () => void;
};

export const useMaintenanceStore = create<MaintenanceStore>()(
  persist(
    (set) => ({
      records: DEMO_RECORDS,
      plan: DEFAULT_PLAN,
      hydrated: false,
      addRecord: (input) =>
        set((s) => ({
          records: [{ ...input, id: newId() }, ...s.records],
          // A new periodic service resets the interval counter; other work does not.
          plan: input.category === "Periodic service" && input.odometer >= s.plan.lastService
            ? { ...s.plan, lastService: input.odometer, odometer: Math.max(s.plan.odometer, input.odometer) }
            : { ...s.plan, odometer: Math.max(s.plan.odometer, input.odometer) },
        })),
      removeRecord: (id) => set((s) => ({ records: s.records.filter((r) => r.id !== id) })),
      setPlan: (patch) => set((s) => ({ plan: sanitizePlan({ ...s.plan, ...patch }) })),
      reset: () => set({ records: DEMO_RECORDS, plan: DEFAULT_PLAN }),
    }),
    {
      name: "kvl-maintenance",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: ({ records, plan }) => ({ records, plan }),
      merge: (persisted, current) => {
        const p = (persisted && typeof persisted === "object" ? persisted : {}) as Record<string, unknown>;
        const records = Array.isArray(p.records) ? p.records.map(sanitizeRecord).filter((r): r is ServiceRecord => r !== null) : current.records;
        return { ...current, records, plan: p.plan ? sanitizePlan(p.plan) : current.plan };
      },
      onRehydrateStorage: () => () => {
        useMaintenanceStore.setState({ hydrated: true });
      },
    },
  ),
);
