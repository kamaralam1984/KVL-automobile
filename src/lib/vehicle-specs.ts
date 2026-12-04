import type { Powertrain, VehicleSpecs } from "@/store/garage-store";
import { ENERGY_PRICES } from "@/data/reference-profiles";
import { economyIn, formatInr, formatNumber, powerIn, type EconomyUnit, type PowerUnit } from "@/lib/units";

export type Units = { powerUnit: PowerUnit; economyUnit: EconomyUnit };

/** A displayable value, or null when the figure is unavailable. */
export type Display = { text: string; unit?: string } | null;

export function displayPower(specs: VehicleSpecs, u: Units): Display {
  if (specs.powerKw === undefined) return null;
  return { text: formatNumber(powerIn(specs.powerKw, u.powerUnit), 0), unit: u.powerUnit };
}

export function displayEconomy(powertrain: Powertrain, specs: VehicleSpecs, u: Units): Display {
  if (powertrain === "EV") {
    return specs.energyKwhPer100Km === undefined ? null : { text: formatNumber(specs.energyKwhPer100Km, 1), unit: "kWh/100 km" };
  }
  if (specs.fuelEconomy === undefined) return null;
  if (powertrain === "CNG") return { text: formatNumber(specs.fuelEconomy, 1), unit: "km/kg" };
  return u.economyUnit === "L/100km"
    ? { text: formatNumber(economyIn(specs.fuelEconomy, "L/100km"), 1), unit: "L/100 km" }
    : { text: formatNumber(specs.fuelEconomy, 1), unit: "km/L" };
}

/** Power-to-weight in kW per tonne; needs both power and kerb weight. */
export function powerToWeight(specs: VehicleSpecs): number | undefined {
  if (specs.powerKw === undefined || specs.kerbWeightKg === undefined) return undefined;
  return specs.powerKw / (specs.kerbWeightKg / 1000);
}

/**
 * Estimated energy cost per 100 km using the fixed illustrative ENERGY_PRICES.
 * Hybrid uses the petrol price. Returns undefined when economy is not provided.
 */
export function energyCostPer100Km(powertrain: Powertrain, specs: VehicleSpecs): number | undefined {
  if (powertrain === "EV") {
    return specs.energyKwhPer100Km === undefined ? undefined : specs.energyKwhPer100Km * ENERGY_PRICES.electricityPerKwh;
  }
  if (specs.fuelEconomy === undefined) return undefined;
  const price =
    powertrain === "Diesel" ? ENERGY_PRICES.dieselPerL :
    powertrain === "CNG" ? ENERGY_PRICES.cngPerKg :
    ENERGY_PRICES.petrolPerL;
  return (100 / specs.fuelEconomy) * price;
}

export const displayInr = (n: number | undefined): Display => (n === undefined ? null : { text: formatInr(n) });
export const displayNum = (n: number | undefined, unit?: string, digits = 0): Display =>
  n === undefined ? null : { text: formatNumber(n, digits), unit };
