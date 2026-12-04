"use client";

import { useId, useState } from "react";
import { Save, X } from "lucide-react";
import {
  LIMITS,
  POWERTRAINS,
  type GarageVehicle,
  type GarageVehicleInput,
  type Powertrain,
  type VehicleSpecs,
} from "@/store/garage-store";
import { economyIn, economyToKmL, powerIn, powerToKw, roundForInput, type EconomyUnit, type PowerUnit } from "@/lib/units";

type Props = {
  initial?: GarageVehicle;
  powerUnit: PowerUnit;
  economyUnit: EconomyUnit;
  onSave: (input: GarageVehicleInput) => void;
  onCancel: () => void;
};

type FormValues = {
  make: string; model: string; variant: string; nickname: string; year: string; powertrain: Powertrain;
  registration: string; colour: string; odometerKm: string;
  power: string; torqueNm: string; economy: string; energyKwhPer100Km: string; rangeKm: string;
  kerbWeightKg: string; priceInr: string; seats: string; bootLitres: string;
};
type Errors = Partial<Record<keyof FormValues, string>>;

const str = (n: number | undefined, digits = 1) => (n === undefined ? "" : String(roundForInput(n, digits)));

function toValues(v: GarageVehicle | undefined, powerUnit: PowerUnit, economyUnit: EconomyUnit): FormValues {
  const s = v?.specs ?? {};
  const isLiquid = v && v.powertrain !== "CNG" && v.powertrain !== "EV";
  return {
    make: v?.make ?? "", model: v?.model ?? "", variant: v?.variant ?? "", nickname: v?.nickname ?? "",
    year: v ? String(v.year) : "", powertrain: v?.powertrain ?? "Petrol",
    registration: v?.registration ?? "", colour: v?.colour ?? "", odometerKm: v ? String(v.odometerKm) : "",
    power: s.powerKw === undefined ? "" : str(powerIn(s.powerKw, powerUnit)),
    torqueNm: str(s.torqueNm, 0),
    economy: s.fuelEconomy === undefined ? "" : str(isLiquid ? economyIn(s.fuelEconomy, economyUnit) : s.fuelEconomy),
    energyKwhPer100Km: str(s.energyKwhPer100Km),
    rangeKm: str(s.rangeKm, 0), kerbWeightKg: str(s.kerbWeightKg, 0), priceInr: str(s.priceInr, 0),
    seats: str(s.seats, 0), bootLitres: str(s.bootLitres, 0),
  };
}

/** Parses an optional number field. Returns undefined for blank, NaN for invalid text. */
const parse = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(/,/g, "")));

const REG_PATTERN = /^[A-Z0-9][A-Z0-9 -]{1,14}$/;

export function VehicleForm({ initial, powerUnit, economyUnit, onSave, onCancel }: Props) {
  const [values, setValues] = useState<FormValues>(() => toValues(initial, powerUnit, economyUnit));
  const [errors, setErrors] = useState<Errors>({});
  const formId = useId();
  const set = <K extends keyof FormValues>(k: K, v: FormValues[K]) => setValues((p) => ({ ...p, [k]: v }));

  const isEv = values.powertrain === "EV";
  const isCng = values.powertrain === "CNG";
  const economyUnitLabel = isCng ? "km/kg" : economyUnit === "L/100km" ? "L/100 km" : "km/L";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const make = values.make.trim();
    const model = values.model.trim();
    if (!make) errs.make = "Enter the manufacturer, for example the brand on the registration certificate.";
    if (!model) errs.model = "Enter the model name.";

    const year = parse(values.year);
    if (year === undefined) errs.year = "Enter the model year.";
    else if (!Number.isInteger(year) || year < LIMITS.year.min || year > LIMITS.year.max)
      errs.year = `Use a year between ${LIMITS.year.min} and ${LIMITS.year.max}.`;

    const odo = parse(values.odometerKm);
    if (odo === undefined) errs.odometerKm = "Enter the current odometer reading. Use 0 for a new vehicle.";
    else if (!Number.isFinite(odo) || odo < 0 || odo > LIMITS.odometerKm.max)
      errs.odometerKm = `Use a whole number of kilometres up to ${LIMITS.odometerKm.max.toLocaleString("en-IN")}.`;

    const registration = values.registration.trim().toUpperCase();
    if (registration && !REG_PATTERN.test(registration))
      errs.registration = "Use letters, numbers, spaces or hyphens only (up to 15 characters).";

    const specs: VehicleSpecs = {};
    const check = (field: keyof FormValues, key: keyof VehicleSpecs, toBase: (n: number) => number, label: string, digits = 1) => {
      const raw = parse(values[field] as string);
      if (raw === undefined) return;
      if (!Number.isFinite(raw) || (raw <= 0 && key !== "bootLitres")) {
        errs[field] = `${label} must be a positive number.`;
        return;
      }
      const base = toBase(raw);
      const lim = LIMITS[key];
      if (base < lim.min || base > lim.max) {
        errs[field] = `${label} looks out of range. Check the value and unit.`;
        return;
      }
      specs[key] = roundForInput(base, digits);
    };
    check("power", "powerKw", (n) => powerToKw(n, powerUnit), "Power");
    check("torqueNm", "torqueNm", (n) => n, "Torque", 0);
    if (isEv) {
      check("energyKwhPer100Km", "energyKwhPer100Km", (n) => n, "Energy use");
      check("rangeKm", "rangeKm", (n) => n, "Range", 0);
    } else {
      check("economy", "fuelEconomy", (n) => (isCng ? n : economyToKmL(n, economyUnit)), "Fuel economy", 2);
    }
    check("kerbWeightKg", "kerbWeightKg", (n) => n, "Kerb weight", 0);
    check("priceInr", "priceInr", (n) => n, "Price", 0);
    check("seats", "seats", (n) => n, "Seats", 0);
    check("bootLitres", "bootLitres", (n) => n, "Boot space", 0);

    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = Object.keys(errs)[0];
      document.getElementById(`${formId}-${first}`)?.focus();
      return;
    }
    onSave({
      make, model,
      variant: values.variant.trim(),
      nickname: values.nickname.trim(),
      year: year as number,
      powertrain: values.powertrain,
      registration,
      colour: values.colour.trim(),
      odometerKm: Math.round(odo as number),
      specs,
    });
  };

  const field = (k: keyof FormValues, label: string, opts: { optional?: boolean; unit?: string; hint?: string; inputMode?: "numeric" | "decimal" | "text"; placeholder?: string; maxLength?: number } = {}) => {
    const id = `${formId}-${k}`;
    const err = errors[k];
    const input = (
      <input
        id={id}
        className="input tabular"
        value={values[k] as string}
        onChange={(e) => set(k, e.target.value as FormValues[typeof k])}
        inputMode={opts.inputMode ?? "text"}
        placeholder={opts.placeholder}
        maxLength={opts.maxLength ?? 40}
        aria-invalid={err ? true : undefined}
        aria-describedby={err ? `${id}-err` : opts.hint ? `${id}-hint` : undefined}
        autoComplete="off"
      />
    );
    return (
      <div className="field">
        <label htmlFor={id} className="field-label">
          {label}
          {opts.optional && <span className="optional">Optional</span>}
        </label>
        {opts.unit ? <div className="input-unit">{input}<span>{opts.unit}</span></div> : input}
        {err ? <div id={`${id}-err`} className="field-error">{err}</div> : opts.hint ? <div id={`${id}-hint`} className="field-hint">{opts.hint}</div> : null}
      </div>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="panel panel-pad" aria-labelledby={`${formId}-title`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${formId}-title`} className="section-title">{initial ? "Edit vehicle" : "Add a vehicle"}</h2>
          <p className="mt-1 text-[13px] text-[#5F666B]">Fields marked optional can be left blank and are shown as “Not provided”.</p>
        </div>
        <button type="button" className="btn btn-ghost !px-2.5" onClick={onCancel} aria-label="Close form"><X size={16} /></button>
      </div>

      <fieldset className="mt-6 border-0 p-0">
        <legend className="kicker mb-3">Identity</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {field("make", "Make", { placeholder: "e.g. Manufacturer name" })}
          {field("model", "Model")}
          {field("variant", "Variant", { optional: true, placeholder: "e.g. ZX AT" })}
          {field("year", "Model year", { inputMode: "numeric", maxLength: 4, placeholder: String(new Date().getFullYear()) })}
          <div className="field">
            <label htmlFor={`${formId}-powertrain`} className="field-label">Powertrain</label>
            <select id={`${formId}-powertrain`} className="input" value={values.powertrain} onChange={(e) => set("powertrain", e.target.value as Powertrain)}>
              {POWERTRAINS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          {field("odometerKm", "Odometer", { unit: "km", inputMode: "numeric", maxLength: 9 })}
          {field("nickname", "Nickname", { optional: true, placeholder: "e.g. Weekend car" })}
          {field("registration", "Registration number", { optional: true, maxLength: 15, placeholder: "e.g. MH 01 AB 1234" })}
          {field("colour", "Colour", { optional: true, maxLength: 30 })}
        </div>
      </fieldset>

      <div className="divider !my-6" />

      <fieldset className="border-0 p-0">
        <legend className="kicker mb-1">Specifications</legend>
        <p className="field-hint mb-4">Copy these from your brochure, owner&apos;s manual or registration certificate. They power the Compare tool.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {field("power", "Peak power", { optional: true, unit: powerUnit, inputMode: "decimal", maxLength: 8 })}
          {field("torqueNm", "Peak torque", { optional: true, unit: "Nm", inputMode: "numeric", maxLength: 6 })}
          {isEv ? (
            <>
              {field("energyKwhPer100Km", "Energy use", { optional: true, unit: "kWh/100 km", inputMode: "decimal", maxLength: 6 })}
              {field("rangeKm", "Range", { optional: true, unit: "km", inputMode: "numeric", maxLength: 5, hint: "Declared or what you observe." })}
            </>
          ) : (
            field("economy", "Fuel economy", { optional: true, unit: economyUnitLabel, inputMode: "decimal", maxLength: 6, hint: isCng ? "CNG economy in km per kg." : undefined })
          )}
          {field("kerbWeightKg", "Kerb weight", { optional: true, unit: "kg", inputMode: "numeric", maxLength: 5 })}
          {field("priceInr", "Price paid", { optional: true, unit: "₹", inputMode: "numeric", maxLength: 12 })}
          {field("seats", "Seats", { optional: true, inputMode: "numeric", maxLength: 2 })}
          {field("bootLitres", "Boot space", { optional: true, unit: "L", inputMode: "numeric", maxLength: 5 })}
        </div>
      </fieldset>

      {Object.keys(errors).length > 0 && (
        <div role="alert" className="mt-5 rounded-xl border border-[#E7CDCA] bg-[#FBF3F2] px-3 py-2.5 text-[12px] text-[#93413C]">
          Please fix {Object.keys(errors).length} field{Object.keys(errors).length === 1 ? "" : "s"} before saving.
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary"><Save size={14} aria-hidden /> {initial ? "Save changes" : "Add to garage"}</button>
      </div>
    </form>
  );
}
