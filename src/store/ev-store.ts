"use client";

/**
 * Phase 34 shared EV battery settings: the EV Control page and the 3D test drive use the
 * same pack — capacity, state of charge, regeneration strength and drive mode. Saved in
 * this browser (localStorage "kvl-ev") and sanitised on load. Simulation values only.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type EvDriveMode = "Eco" | "Normal" | "Sport";
export type EvSettings = { capacity: number; soc: number; regen: number; mode: EvDriveMode };
export const EV_DEFAULTS: EvSettings = { capacity: 75, soc: 68, regen: 35, mode: "Normal" };

const clamp = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
export function sanitizeEv(raw: unknown): EvSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    capacity: Math.round(clamp(r.capacity, 30, 120, EV_DEFAULTS.capacity)),
    soc: Math.round(clamp(r.soc, 0, 100, EV_DEFAULTS.soc) * 10) / 10,
    regen: Math.round(clamp(r.regen, 0, 100, EV_DEFAULTS.regen)),
    mode: (["Eco", "Normal", "Sport"] as const).includes(r.mode as EvDriveMode) ? (r.mode as EvDriveMode) : EV_DEFAULTS.mode,
  };
}

type EvStore = EvSettings & { set: (p: Partial<EvSettings>) => void; reset: () => void };

export const useEvStore = create<EvStore>()(
  persist(
    (set, get) => ({ ...EV_DEFAULTS, set: (p) => set(sanitizeEv({ ...get(), ...p })), reset: () => set(EV_DEFAULTS) }),
    {
      name: "kvl-ev", version: 1, storage: createJSONStorage(() => localStorage), skipHydration: true,
      partialize: ({ capacity, soc, regen, mode }) => ({ capacity, soc, regen, mode }),
      merge: (persisted, current) => ({ ...current, ...sanitizeEv(persisted) }),
    },
  ),
);
