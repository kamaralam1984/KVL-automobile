import type { Powertrain, VehicleSpecs } from "@/store/garage-store";

/**
 * Illustrative segment profiles for the comparison tool.
 *
 * These are NOT real vehicles and NOT manufacturer data. Each profile is a rounded,
 * typical-of-segment figure set prepared for learning how a comparison reads. Users who
 * need real figures should add their own vehicle in My Garage from official documents.
 */
export type ReferenceProfile = {
  id: string;
  name: string;
  segment: string;
  powertrain: Powertrain;
  specs: VehicleSpecs;
};

export const REFERENCE_PROFILES: ReferenceProfile[] = [
  {
    id: "ref-city-hatch-petrol",
    name: "City hatchback",
    segment: "Entry hatchback · 1.2 L petrol",
    powertrain: "Petrol",
    specs: { powerKw: 61, torqueNm: 113, fuelEconomy: 20, kerbWeightKg: 900, priceInr: 700_000, seats: 5, bootLitres: 270 },
  },
  {
    id: "ref-compact-sedan-cng",
    name: "Compact sedan",
    segment: "Sub-4 m sedan · 1.2 L CNG",
    powertrain: "CNG",
    specs: { powerKw: 51, torqueNm: 98, fuelEconomy: 26, kerbWeightKg: 1000, priceInr: 850_000, seats: 5, bootLitres: 300 },
  },
  {
    id: "ref-compact-suv-diesel",
    name: "Compact SUV",
    segment: "Sub-4 m SUV · 1.5 L diesel",
    powertrain: "Diesel",
    specs: { powerKw: 85, torqueNm: 250, fuelEconomy: 19, kerbWeightKg: 1300, priceInr: 1_250_000, seats: 5, bootLitres: 350 },
  },
  {
    id: "ref-midsize-suv-hybrid",
    name: "Midsize SUV",
    segment: "Midsize SUV · 1.5 L strong hybrid",
    powertrain: "Hybrid",
    specs: { powerKw: 85, torqueNm: 141, fuelEconomy: 26, kerbWeightKg: 1300, priceInr: 1_900_000, seats: 5, bootLitres: 370 },
  },
  {
    id: "ref-compact-suv-ev",
    name: "Compact electric SUV",
    segment: "Compact SUV · ~40 kWh battery",
    powertrain: "EV",
    specs: { powerKw: 105, torqueNm: 255, energyKwhPer100Km: 14, rangeKm: 350, kerbWeightKg: 1550, priceInr: 1_700_000, seats: 5, bootLitres: 350 },
  },
  {
    id: "ref-premium-sedan-ev",
    name: "Premium electric sedan",
    segment: "Executive sedan · ~80 kWh battery",
    powertrain: "EV",
    specs: { powerKw: 250, torqueNm: 450, energyKwhPer100Km: 17, rangeKm: 500, kerbWeightKg: 2100, priceInr: 6_500_000, seats: 5, bootLitres: 450 },
  },
];

/**
 * Energy price assumptions for the running-cost row. Illustrative only; matches the
 * Finance studio's EV tariff so the two tools agree.
 */
export const ENERGY_PRICES = {
  petrolPerL: 105,
  dieselPerL: 92,
  cngPerKg: 80,
  electricityPerKwh: 8,
} as const;
