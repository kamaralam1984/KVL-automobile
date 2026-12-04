/**
 * Unit conversions and display helpers shared across KVL AUTO STUDIO.
 * All stored values use base units: kW, km/L (fuel), km/kg (CNG), kWh/100 km (EV), km, kg, INR.
 */

export type PowerUnit = "kW" | "hp";
export type EconomyUnit = "km/L" | "L/100km";

/** Mechanical horsepower per kilowatt. */
export const HP_PER_KW = 1.34102;

export const kwToHp = (kw: number) => kw * HP_PER_KW;
export const hpToKw = (hp: number) => hp / HP_PER_KW;

/** km/L and L/100 km are reciprocal: L/100km = 100 / (km/L). */
export const kmPerLToLPer100 = (kmL: number) => 100 / kmL;
export const lPer100ToKmPerL = (l100: number) => 100 / l100;

export function powerIn(kw: number, unit: PowerUnit): number {
  return unit === "hp" ? kwToHp(kw) : kw;
}

export function powerToKw(value: number, unit: PowerUnit): number {
  return unit === "hp" ? hpToKw(value) : value;
}

export function economyIn(kmL: number, unit: EconomyUnit): number {
  return unit === "L/100km" ? kmPerLToLPer100(kmL) : kmL;
}

export function economyToKmL(value: number, unit: EconomyUnit): number {
  return unit === "L/100km" ? lPer100ToKmPerL(value) : value;
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const formatInr = (n: number) => inr.format(n);

export const formatNumber = (n: number, digits = 0) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);

/** Rounds to a sensible number of decimals for editing in a form field. */
export const roundForInput = (n: number, digits = 1) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};
