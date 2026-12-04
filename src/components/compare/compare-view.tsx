"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Info, Plus, Warehouse, X } from "lucide-react";
import { Toggle } from "@/components/controls/toggle";
import { ENERGY_PRICES, REFERENCE_PROFILES } from "@/data/reference-profiles";
import { useGarageStore, vehicleLabel, vehicleTitle, type Powertrain, type VehicleSpecs } from "@/store/garage-store";
import { useSettingsStore } from "@/store/settings-store";
import { formatInr, powerIn } from "@/lib/units";
import {
  displayEconomy, displayInr, displayNum, displayPower, energyCostPer100Km, powerToWeight,
  type Display, type Units,
} from "@/lib/vehicle-specs";

const MAX_SLOTS = 3;
const DEFAULT_SLOTS = ["ref:ref-compact-suv-diesel", "ref:ref-midsize-suv-hybrid", "ref:ref-compact-suv-ev"];

type Candidate = {
  key: string;
  name: string;
  subtitle: string;
  source: "garage" | "reference";
  powertrain: Powertrain;
  specs: VehicleSpecs;
};

/** A cell is a display value, "na" (not applicable to this vehicle) or null (not provided). */
type Cell = { display: Display | "na"; score?: number };
type Row = { label: string; hint?: string; better?: "higher" | "lower"; cell: (c: Candidate) => Cell };

function buildRows(u: Units): Row[] {
  return [
    { label: "Data source", cell: (c) => ({ display: { text: c.source === "garage" ? "Your entry" : "Illustrative profile" } }) },
    { label: "Powertrain", cell: (c) => ({ display: { text: c.powertrain } }) },
    {
      label: "Peak power", better: "higher",
      cell: (c) => ({ display: displayPower(c.specs, u), score: c.specs.powerKw === undefined ? undefined : powerIn(c.specs.powerKw, u.powerUnit) }),
    },
    { label: "Peak torque", better: "higher", cell: (c) => ({ display: displayNum(c.specs.torqueNm, "Nm"), score: c.specs.torqueNm }) },
    {
      label: "Power-to-weight", hint: "Peak power ÷ kerb weight", better: "higher",
      cell: (c) => {
        const p = powerToWeight(c.specs);
        return { display: displayNum(p, "kW/t", 1), score: p };
      },
    },
    { label: "Fuel / energy economy", hint: "Units differ by powertrain", cell: (c) => ({ display: displayEconomy(c.powertrain, c.specs, u) }) },
    {
      label: "Energy cost per 100 km", hint: "Estimate · fixed prices below", better: "lower",
      cell: (c) => {
        const cost = energyCostPer100Km(c.powertrain, c.specs);
        return { display: cost === undefined ? null : { text: formatInr(cost) }, score: cost };
      },
    },
    {
      label: "Electric range", better: "higher",
      cell: (c) => (c.powertrain === "EV" ? { display: displayNum(c.specs.rangeKm, "km"), score: c.specs.rangeKm } : { display: "na" }),
    },
    { label: "Kerb weight", cell: (c) => ({ display: displayNum(c.specs.kerbWeightKg, "kg") }) },
    { label: "Seats", cell: (c) => ({ display: displayNum(c.specs.seats) }) },
    { label: "Boot space", better: "higher", cell: (c) => ({ display: displayNum(c.specs.bootLitres, "L"), score: c.specs.bootLitres }) },
    { label: "Price", hint: "Reference: typical ex-showroom · Garage: price paid", better: "lower", cell: (c) => ({ display: displayInr(c.specs.priceInr), score: c.specs.priceInr }) },
  ];
}

const cellKey = (d: Display | "na") => (d === "na" ? "na" : d ? `${d.text}${d.unit ?? ""}` : "none");

export function CompareView() {
  const params = useSearchParams();
  const garage = useGarageStore((s) => s.vehicles);
  const garageReady = useGarageStore((s) => s.hydrated);
  const powerUnit = useSettingsStore((s) => s.powerUnit);
  const economyUnit = useSettingsStore((s) => s.economyUnit);

  const [slots, setSlots] = useState<(string | null)[]>(() => {
    const fromUrl = (params.get("v") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, MAX_SLOTS);
    const initial = fromUrl.length ? fromUrl : DEFAULT_SLOTS;
    return [...initial, ...Array(MAX_SLOTS).fill(null)].slice(0, MAX_SLOTS);
  });
  const [diffOnly, setDiffOnly] = useState(false);

  const candidates = useMemo<Candidate[]>(() => [
    ...garage.map((v) => ({
      key: `garage:${v.id}`,
      name: vehicleLabel(v),
      subtitle: [v.nickname ? vehicleTitle(v) : "", v.variant, "My Garage"].filter(Boolean).join(" · "),
      source: "garage" as const,
      powertrain: v.powertrain,
      specs: v.specs,
    })),
    ...REFERENCE_PROFILES.map((p) => ({
      key: `ref:${p.id}`, name: p.name, subtitle: p.segment, source: "reference" as const, powertrain: p.powertrain, specs: p.specs,
    })),
  ], [garage]);

  const byKey = useMemo(() => new Map(candidates.map((c) => [c.key, c])), [candidates]);
  const units: Units = { powerUnit, economyUnit };
  const rows = buildRows(units);

  const setSlot = (i: number, key: string | null) => {
    setSlots((prev) => {
      const next = prev.map((s, j) => (j === i ? key : s));
      const v = next.filter(Boolean).join(",");
      window.history.replaceState(null, "", v ? `?v=${v}` : window.location.pathname);
      return next;
    });
  };

  /** Resolved columns: a candidate, a loading placeholder, a missing entry, or an empty slot. */
  const columns = slots.map((key) => {
    if (!key) return { state: "empty" as const };
    const c = byKey.get(key);
    if (c) return { state: "ready" as const, c };
    if (key.startsWith("garage:") && !garageReady) return { state: "loading" as const };
    return { state: "missing" as const };
  });
  const ready = columns.flatMap((col) => (col.state === "ready" ? [col.c] : []));

  const visibleRows = rows
    .map((row) => {
      const cells = columns.map((col) => (col.state === "ready" ? row.cell(col.c) : null));
      const scores = cells.map((c) => c?.score).filter((s): s is number => s !== undefined);
      let best: number | undefined;
      if (row.better && scores.length >= 2 && new Set(scores.map((s) => s.toFixed(3))).size > 1) {
        best = row.better === "higher" ? Math.max(...scores) : Math.min(...scores);
      }
      const distinct = new Set(cells.filter(Boolean).map((c) => cellKey(c!.display))).size;
      return { row, cells, best, same: distinct <= 1 };
    })
    .filter((r) => !diffOnly || !r.same);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge">{ready.length} of {MAX_SLOTS} selected</span>
          <span className="badge">Units: {powerUnit} · {economyUnit === "L/100km" ? "L/100 km" : "km/L"}</span>
          <Link href="/settings" className="text-[12px] text-[#7A6440] underline-offset-2 hover:underline">Change units</Link>
        </div>
        <div className="w-full sm:w-60"><Toggle label="Show only differences" checked={diffOnly} onChange={setDiffOnly} /></div>
      </div>

      <div className="panel relative overflow-x-auto">
        <table className="spec-table min-w-[680px]">
          <caption className="sr-only">
            Specification comparison of {ready.map((c) => c.name).join(", ") || "no vehicles"}. Cells marked Best have the strongest value in that row.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-white align-bottom">
                <span className="kicker">Specification</span>
              </th>
              {columns.map((col, i) => (
                <th scope="col" key={i} className="min-w-[180px] align-top font-normal">
                  <SlotHeader
                    index={i}
                    column={col}
                    value={slots[i]}
                    candidates={candidates}
                    taken={slots.filter((s, j) => s && j !== i) as string[]}
                    onChange={(k) => setSlot(i, k)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map(({ row, cells, best }) => (
              <tr key={row.label}>
                <th scope="row" className="sticky left-0 z-10 bg-white">
                  <div>{row.label}</div>
                  {row.hint && <div className="mt-0.5 text-[11px] font-normal text-[#A0A39E]">{row.hint}</div>}
                </th>
                {cells.map((cell, i) => {
                  const isBest = best !== undefined && cell?.score !== undefined && cell.score.toFixed(3) === best.toFixed(3);
                  return (
                    <td key={i} className={isBest ? "best" : undefined}>
                      {cell ? <CellValue display={cell.display} /> : <span className="unavailable">—</span>}
                      {isBest && <span className="badge badge-accent ml-2 !py-[3px] !text-[10px]">Best</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
            {visibleRows.length === 0 && (
              <tr><td colSpan={MAX_SLOTS + 1} className="py-10 text-center text-[13px] text-[#737A80]">All visible specifications are identical.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <div className="flex gap-2.5 rounded-2xl border border-[#DCDDD8] bg-[#F8F7F3] p-4 text-[12px] leading-5 text-[#5F666B]">
          <Info size={15} className="mt-0.5 shrink-0 text-[#A58B62]" aria-hidden />
          <div>
            <p className="m-0"><strong className="font-semibold text-[#20252A]">Reference profiles are illustrative.</strong> They are rounded, typical-of-segment figures, not a specific model and not manufacturer data. For real figures, add your vehicle in My Garage from its official documents.</p>
            <p className="m-0 mt-2">Energy cost uses fixed example prices: petrol ₹{ENERGY_PRICES.petrolPerL}/L (also used for hybrids), diesel ₹{ENERGY_PRICES.dieselPerL}/L, CNG ₹{ENERGY_PRICES.cngPerKg}/kg, electricity ₹{ENERGY_PRICES.electricityPerKwh}/kWh. Real-world economy varies with driving, load and conditions.</p>
          </div>
        </div>
        {garageReady && garage.length === 0 && (
          <div className="panel panel-pad flex flex-col justify-between gap-4">
            <div>
              <div className="section-title">Compare your own vehicle</div>
              <p className="mt-1 text-[13px] leading-6 text-[#5F666B]">Add a vehicle with its specifications in My Garage and it will appear in the selectors above.</p>
            </div>
            <Link href="/garage" className="btn self-start no-underline"><Warehouse size={14} aria-hidden /> Go to My Garage</Link>
          </div>
        )}
      </div>
    </>
  );
}

type Column =
  | { state: "ready"; c: Candidate }
  | { state: "loading" }
  | { state: "missing" }
  | { state: "empty" };

function SlotHeader({ index, column, value, candidates, taken, onChange }: {
  index: number; column: Column; value: string | null; candidates: Candidate[]; taken: string[]; onChange: (key: string | null) => void;
}) {
  const id = `slot-${index}`;
  const garageOptions = candidates.filter((c) => c.source === "garage");
  const refOptions = candidates.filter((c) => c.source === "reference");
  const option = (c: Candidate) => <option key={c.key} value={c.key} disabled={taken.includes(c.key)}>{c.name}</option>;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-h-[42px]">
          {column.state === "ready" && (
            <>
              <div className="font-[Manrope] text-[15px] font-bold leading-tight tracking-[-.02em]">{column.c.name}</div>
              <div className="mt-1 text-[11px] text-[#737A80]">{column.c.subtitle}</div>
            </>
          )}
          {column.state === "loading" && <div className="skeleton h-9 w-36" aria-label="Loading vehicle" />}
          {column.state === "missing" && <div className="text-[12px] text-[#B6534D]">This vehicle is no longer in your garage.</div>}
          {column.state === "empty" && <div className="flex items-center gap-1.5 text-[12px] text-[#737A80]"><Plus size={13} aria-hidden /> Add a vehicle</div>}
        </div>
        {value && (
          <button type="button" className="btn btn-ghost !p-1.5" onClick={() => onChange(null)} aria-label={`Remove vehicle ${index + 1} from comparison`}>
            <X size={14} />
          </button>
        )}
      </div>
      <label htmlFor={id} className="sr-only">Vehicle {index + 1}</label>
      <select id={id} className="input !h-9 !text-[12px]" value={column.state === "ready" && value ? value : ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="" disabled>{column.state === "ready" ? "Change vehicle…" : "Choose a vehicle…"}</option>
        {garageOptions.length > 0 && <optgroup label="My Garage">{garageOptions.map(option)}</optgroup>}
        <optgroup label="Reference profiles (illustrative)">{refOptions.map(option)}</optgroup>
      </select>
    </div>
  );
}

function CellValue({ display }: { display: Display | "na" }) {
  if (display === "na") return <span className="unavailable">Not applicable</span>;
  if (!display) return <span className="unavailable">Not provided</span>;
  return (
    <span className="font-medium tabular">
      {display.text}
      {display.unit && <span className="ml-1 text-[11px] font-normal text-[#8A8F8D]">{display.unit}</span>}
    </span>
  );
}

