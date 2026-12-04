"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { EconomyUnit, PowerUnit } from "@/lib/units";

export type MotionPreference = "system" | "reduced" | "full";
export type Language = "en" | "hi";
export type Contrast = "standard" | "high";

export type StudioSettings = {
  powerUnit: PowerUnit;
  economyUnit: EconomyUnit;
  motion: MotionPreference;
  /** Phase 24 interface language. */
  language: Language;
  /** Phase 30: high-contrast display. */
  contrast: Contrast;
};

type SettingsStore = StudioSettings & {
  hydrated: boolean;
  update: <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => void;
  reset: () => void;
};

export const defaultSettings: StudioSettings = {
  powerUnit: "kW",
  economyUnit: "km/L",
  motion: "system",
  language: "en",
  contrast: "standard",
};

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** Accepts only known values so corrupted or outdated storage can never break the UI. */
export function sanitizeSettings(raw: unknown): StudioSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    powerUnit: pick(r.powerUnit, ["kW", "hp"] as const, defaultSettings.powerUnit),
    economyUnit: pick(r.economyUnit, ["km/L", "L/100km"] as const, defaultSettings.economyUnit),
    motion: pick(r.motion, ["system", "reduced", "full"] as const, defaultSettings.motion),
    language: pick(r.language, ["en", "hi"] as const, defaultSettings.language),
    contrast: pick(r.contrast, ["standard", "high"] as const, defaultSettings.contrast),
  };
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...defaultSettings,
      hydrated: false,
      update: (key, value) => set({ [key]: value } as Pick<StudioSettings, typeof key>),
      reset: () => set(defaultSettings),
    }),
    {
      name: "kvl-studio-settings",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: ({ powerUnit, economyUnit, motion, language, contrast }) => ({ powerUnit, economyUnit, motion, language, contrast }),
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted) }),
      onRehydrateStorage: () => () => {
        useSettingsStore.setState({ hydrated: true });
      },
    },
  ),
);
