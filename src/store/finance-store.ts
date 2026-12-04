"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const ENERGY_TYPES = ["Petrol", "Diesel", "EV"] as const;
export type EnergyType = (typeof ENERGY_TYPES)[number];

export type FinanceInputs = {
  price: number;
  down: number;
  rate: number;
  years: number;
  annualKm: number;
  /** km/L for fuel; kWh/100 km for EV. */
  efficiency: number;
  fuelPrice: number;
  /** ₹ per kWh, EV only. */
  tariff: number;
  serviceCost: number;
  energyType: EnergyType;
};

/** Ranges shared by the sliders and the storage sanitizer. */
export const FINANCE_LIMITS = {
  price: { min: 300000, max: 10000000, step: 50000 },
  down: { min: 0, max: 10000000, step: 10000 },
  rate: { min: 0, max: 20, step: 0.1 },
  years: { min: 1, max: 10, step: 1 },
  annualKm: { min: 1000, max: 50000, step: 500 },
  efficiencyFuel: { min: 5, max: 35, step: 0.5 },
  efficiencyEv: { min: 8, max: 35, step: 0.5 },
  fuelPrice: { min: 70, max: 150, step: 1 },
  tariff: { min: 3, max: 25, step: 0.5 },
  serviceCost: { min: 0, max: 100000, step: 1000 },
} as const;

export const DEFAULT_FINANCE: FinanceInputs = {
  price: 1800000, down: 300000, rate: 9.5, years: 5, annualKm: 12000,
  efficiency: 15, fuelPrice: 105, tariff: 8, serviceCost: 18000, energyType: "Petrol",
};

const clampNum = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

export function sanitizeFinance(raw: unknown): FinanceInputs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const L = FINANCE_LIMITS, D = DEFAULT_FINANCE;
  const energyType = ENERGY_TYPES.includes(r.energyType as EnergyType) ? (r.energyType as EnergyType) : D.energyType;
  const price = clampNum(r.price, L.price.min, L.price.max, D.price);
  const eff = energyType === "EV" ? L.efficiencyEv : L.efficiencyFuel;
  return {
    price,
    down: clampNum(r.down, 0, price, Math.min(D.down, price)),
    rate: clampNum(r.rate, L.rate.min, L.rate.max, D.rate),
    years: Math.round(clampNum(r.years, L.years.min, L.years.max, D.years)),
    annualKm: clampNum(r.annualKm, L.annualKm.min, L.annualKm.max, D.annualKm),
    efficiency: clampNum(r.efficiency, eff.min, eff.max, D.efficiency),
    fuelPrice: clampNum(r.fuelPrice, L.fuelPrice.min, L.fuelPrice.max, D.fuelPrice),
    tariff: clampNum(r.tariff, L.tariff.min, L.tariff.max, D.tariff),
    serviceCost: clampNum(r.serviceCost, L.serviceCost.min, L.serviceCost.max, D.serviceCost),
    energyType,
  };
}

/** Standard reducing-balance EMI. */
export function computeEmi(loan: number, annualRatePct: number, months: number) {
  if (loan <= 0 || months <= 0) return 0;
  const r = annualRatePct / 1200;
  if (r === 0) return loan / months;
  const f = Math.pow(1 + r, months);
  return (loan * r * f) / (f - 1);
}

/** Annual energy spend: fuel = km / (km/L) × ₹/L; EV = km/100 × kWh/100km × ₹/kWh. */
export function computeEnergySpend(i: Pick<FinanceInputs, "energyType" | "annualKm" | "efficiency" | "fuelPrice" | "tariff">) {
  return i.energyType === "EV" ? (i.annualKm / 100) * i.efficiency * i.tariff : (i.annualKm / i.efficiency) * i.fuelPrice;
}

type FinanceStore = FinanceInputs & {
  hydrated: boolean;
  set: (patch: Partial<FinanceInputs>) => void;
  reset: () => void;
};

export const useFinanceStore = create<FinanceStore>()(
  persist(
    (set, get) => ({
      ...DEFAULT_FINANCE,
      hydrated: false,
      set: (patch) => {
        const prev = get();
        const next = { ...prev, ...patch };
        // Switching between fuel and EV changes the unit, so load a sensible typical value.
        if (patch.energyType && patch.energyType !== prev.energyType && patch.efficiency === undefined) {
          next.efficiency = patch.energyType === "EV" ? 15 : patch.energyType === "Diesel" ? 18 : 15;
        }
        set(sanitizeFinance(next));
      },
      reset: () => set(DEFAULT_FINANCE),
    }),
    {
      name: "kvl-finance",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => sanitizeFinance(s),
      merge: (persisted, current) => ({ ...current, ...sanitizeFinance(persisted) }),
      onRehydrateStorage: () => () => {
        useFinanceStore.setState({ hydrated: true });
      },
    },
  ),
);
