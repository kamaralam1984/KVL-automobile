"use client";

import { useState } from "react";
import Link from "next/link";
import { CarFront, GitCompareArrows, HardDrive, Pencil, Plus, Star, Trash2, Warehouse } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { VehicleForm } from "@/components/garage/vehicle-form";
import { useGarageStore, vehicleLabel, vehicleTitle, POWERTRAINS, type GarageVehicle } from "@/store/garage-store";
import { useSettingsStore } from "@/store/settings-store";
import { displayEconomy, displayInr, displayNum, displayPower, type Display, type Units } from "@/lib/vehicle-specs";
import { formatNumber } from "@/lib/units";

type FormState = { mode: "add" } | { mode: "edit"; id: string } | null;

export default function GaragePage() {
  const { vehicles, primaryId, hydrated, add, update, remove, setPrimary } = useGarageStore();
  const powerUnit = useSettingsStore((s) => s.powerUnit);
  const economyUnit = useSettingsStore((s) => s.economyUnit);
  const units: Units = { powerUnit, economyUnit };
  const [form, setForm] = useState<FormState>(null);
  const [deleting, setDeleting] = useState<GarageVehicle | null>(null);
  const [status, setStatus] = useState("");

  const primary = vehicles.find((v) => v.id === primaryId) ?? vehicles[0];
  const others = vehicles.filter((v) => v.id !== primary?.id);
  const editing = form?.mode === "edit" ? vehicles.find((v) => v.id === form.id) : undefined;
  const totalKm = vehicles.reduce((sum, v) => sum + v.odometerKm, 0);

  const openForm = (next: FormState) => {
    setForm(next);
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  };

  return (
    <>
      <PageHeading
        eyebrow="My collection / 11"
        title="My Garage"
        description="Keep a record of the vehicles you own or are considering. Add the specifications you know and compare them side by side."
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <span className="badge"><HardDrive size={12} aria-hidden /> Saved in this browser only · not synced</span>
        {!form && hydrated && (
          <button type="button" className="btn btn-primary" onClick={() => openForm({ mode: "add" })}>
            <Plus size={14} aria-hidden /> Add vehicle
          </button>
        )}
      </div>

      <div className="sr-only" role="status" aria-live="polite">{status}</div>

      {!hydrated ? (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_.6fr]" aria-busy="true" aria-label="Loading your garage">
          <div className="skeleton h-[280px]" />
          <div className="skeleton h-[280px]" />
        </div>
      ) : (
        <>
          {form && (
            <div className="mb-6">
              <VehicleForm
                key={form.mode === "edit" ? form.id : "new"}
                initial={editing}
                powerUnit={powerUnit}
                economyUnit={economyUnit}
                onCancel={() => setForm(null)}
                onSave={(input) => {
                  if (form.mode === "edit") {
                    update(form.id, input);
                    setStatus(`${input.nickname || `${input.year} ${input.make} ${input.model}`} updated.`);
                  } else {
                    add(input);
                    setStatus(`${input.nickname || `${input.year} ${input.make} ${input.model}`} added to your garage.`);
                  }
                  setForm(null);
                }}
              />
            </div>
          )}

          {vehicles.length === 0 && !form && <EmptyGarage onAdd={() => openForm({ mode: "add" })} />}

          {primary && (
            <div className="grid gap-5 lg:grid-cols-[1.45fr_.55fr]">
              <FeaturedVehicle
                vehicle={primary}
                units={units}
                onEdit={() => openForm({ mode: "edit", id: primary.id })}
                onDelete={() => setDeleting(primary)}
              />

              <aside className="panel panel-pad flex flex-col" aria-label="Garage summary">
                <div className="kicker">Garage summary</div>
                <dl className="mt-4 space-y-4">
                  <div>
                    <dt className="text-[12px] text-[#737A80]">Vehicles</dt>
                    <dd className="metric m-0 mt-1 text-[30px] tabular">{vehicles.length}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#737A80]">Combined odometer</dt>
                    <dd className="metric m-0 mt-1 text-[22px] tabular">{formatNumber(totalKm)}<span className="ml-1 text-[12px] text-[#8A8F8D]">km</span></dd>
                  </div>
                </dl>
                <div className="divider" />
                <div className="text-[12px] text-[#737A80]">Powertrain mix</div>
                <ul className="mt-2 space-y-1.5 p-0">
                  {POWERTRAINS.map((p) => {
                    const count = vehicles.filter((v) => v.powertrain === p).length;
                    if (!count) return null;
                    return (
                      <li key={p} className="flex items-center gap-2 text-[12px]">
                        <span className="w-14">{p}</span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EEEDE8]">
                          <span className="block h-full rounded-full bg-[#A58B62]" style={{ width: `${(count / vehicles.length) * 100}%` }} />
                        </span>
                        <span className="w-4 text-right tabular">{count}</span>
                      </li>
                    );
                  })}
                </ul>
                {vehicles.length >= 2 && (
                  <Link href={`/compare?v=${vehicles.slice(0, 3).map((v) => `garage:${v.id}`).join(",")}`} className="btn mt-auto !mt-6 no-underline">
                    <GitCompareArrows size={14} aria-hidden /> Compare my vehicles
                  </Link>
                )}
              </aside>
            </div>
          )}

          {others.length > 0 && (
            <section className="mt-7" aria-labelledby="others-title">
              <h2 id="others-title" className="section-title mb-3">Other vehicles <span className="font-normal text-[#737A80]">· {others.length}</span></h2>
              <ul className="panel m-0 list-none divide-y divide-[#ECEBE6] p-0">
                {others.map((v) => (
                  <li key={v.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
                    <div className="min-w-[200px] flex-1">
                      <div className="text-[14px] font-semibold">{vehicleLabel(v)}</div>
                      <div className="mt-0.5 text-[12px] text-[#737A80]">
                        {v.nickname ? `${vehicleTitle(v)} · ` : ""}{v.powertrain}{v.registration ? ` · ${v.registration}` : ""}
                      </div>
                    </div>
                    <div className="w-32 text-[12px]">
                      <div className="text-[#737A80]">Odometer</div>
                      <div className="font-medium tabular">{formatNumber(v.odometerKm)} km</div>
                    </div>
                    <div className="w-28 text-[12px]">
                      <div className="text-[#737A80]">Power</div>
                      <DisplayValue value={displayPower(v.specs, units)} />
                    </div>
                    <div className="flex gap-1">
                      <button type="button" className="btn btn-ghost" onClick={() => { setPrimary(v.id); setStatus(`${vehicleLabel(v)} is now your primary vehicle.`); }}>
                        <Star size={14} aria-hidden /> Make primary
                      </button>
                      <button type="button" className="btn btn-ghost !px-2.5" onClick={() => openForm({ mode: "edit", id: v.id })} aria-label={`Edit ${vehicleLabel(v)}`}>
                        <Pencil size={14} />
                      </button>
                      <button type="button" className="btn btn-ghost !px-2.5 text-[#B6534D]" onClick={() => setDeleting(v)} aria-label={`Delete ${vehicleLabel(v)}`}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this vehicle?"
        description={deleting ? `${vehicleLabel(deleting)} and its specifications will be removed from this browser. This cannot be undone.` : ""}
        confirmLabel="Delete vehicle"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            remove(deleting.id);
            setStatus(`${vehicleLabel(deleting)} deleted.`);
            if (form?.mode === "edit" && form.id === deleting.id) setForm(null);
          }
          setDeleting(null);
        }}
      />
    </>
  );
}

function FeaturedVehicle({ vehicle: v, units, onEdit, onDelete }: { vehicle: GarageVehicle; units: Units; onEdit: () => void; onDelete: () => void }) {
  const specs: [string, Display][] = [
    ["Peak power", displayPower(v.specs, units)],
    ["Peak torque", displayNum(v.specs.torqueNm, "Nm")],
    [v.powertrain === "EV" ? "Energy use" : "Fuel economy", displayEconomy(v.powertrain, v.specs, units)],
    ...(v.powertrain === "EV" ? [["Range", displayNum(v.specs.rangeKm, "km")] as [string, Display]] : []),
    ["Kerb weight", displayNum(v.specs.kerbWeightKg, "kg")],
    ["Price paid", displayInr(v.specs.priceInr)],
  ];
  return (
    <article className="panel overflow-hidden" aria-labelledby="primary-title">
      <div className="border-b border-[#E8E8E3] bg-[#F8F7F3] px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="badge badge-accent"><Star size={11} aria-hidden /> Primary vehicle</span>
            <h2 id="primary-title" className="mt-3 font-[Manrope] text-[24px] font-bold tracking-[-.04em]">{vehicleLabel(v)}</h2>
            <p className="mt-1 text-[13px] text-[#5F666B]">
              {[v.nickname ? vehicleTitle(v) : "", v.variant, v.powertrain, v.colour].filter(Boolean).join(" · ")}
            </p>
          </div>
          {v.registration && (
            <div className="rounded-md border border-[#C9C8C0] bg-white px-3 py-1.5 font-mono text-[13px] font-medium tracking-[.08em]" aria-label={`Registration ${v.registration}`}>
              {v.registration}
            </div>
          )}
        </div>
      </div>
      <div className="grid gap-6 p-6 sm:grid-cols-[.8fr_1.2fr]">
        <div>
          <div className="text-[12px] text-[#737A80]">Odometer</div>
          <div className="metric mt-1 text-[40px] leading-none tabular">{formatNumber(v.odometerKm)}<span className="ml-1.5 text-[14px] text-[#8A8F8D]">km</span></div>
          <div className="mt-2 text-[11px] text-[#969A95]">Entered by you · last updated {new Date(v.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3">
          {specs.map(([label, value]) => (
            <div key={label} className="border-b border-[#EEEDE8] pb-2">
              <dt className="text-[12px] text-[#737A80]">{label}</dt>
              <dd className="m-0 mt-0.5 text-[14px]"><DisplayValue value={value} /></dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-[#E8E8E3] px-6 py-4">
        <button type="button" className="btn" onClick={onEdit}><Pencil size={14} aria-hidden /> Edit</button>
        <Link href={`/compare?v=garage:${v.id}`} className="btn no-underline"><GitCompareArrows size={14} aria-hidden /> Compare</Link>
        <button type="button" className="btn btn-danger ml-auto" onClick={onDelete}><Trash2 size={14} aria-hidden /> Delete</button>
      </div>
    </article>
  );
}

function DisplayValue({ value }: { value: Display }) {
  if (!value) return <span className="unavailable">Not provided</span>;
  return <span className="font-medium tabular">{value.text}{value.unit && <span className="ml-1 text-[11px] font-normal text-[#8A8F8D]">{value.unit}</span>}</span>;
}

function EmptyGarage({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="panel grid place-items-center px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl border border-[#DCDDD8] bg-[#F8F7F3] text-[#A58B62]">
        <Warehouse size={24} aria-hidden />
      </span>
      <h2 className="section-title mt-5">Your garage is empty</h2>
      <p className="mt-2 max-w-md text-[13px] leading-6 text-[#5F666B]">
        Add a vehicle you own or are considering. Only make, model, year and odometer are required. Everything stays in this browser.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={onAdd}><Plus size={14} aria-hidden /> Add your first vehicle</button>
        <Link href="/compare" className="btn no-underline"><CarFront size={14} aria-hidden /> Explore reference profiles</Link>
      </div>
    </div>
  );
}
