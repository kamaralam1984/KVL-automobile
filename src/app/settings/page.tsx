"use client";

import { useRef, useState } from "react";
import { Check, Download, Gauge, HardDrive, Info, Move, RotateCcw, Trash2, Upload } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { Segmented } from "@/components/ui/segmented";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AppPanel } from "@/components/settings/app-panel";
import { useSettingsStore, type MotionPreference } from "@/store/settings-store";
import { sanitizeVehicleList, useGarageStore } from "@/store/garage-store";
import { useMaintenanceStore } from "@/store/maintenance-store";
import { HP_PER_KW, type EconomyUnit, type PowerUnit } from "@/lib/units";

type Pending = "clear-garage" | "reset-settings" | null;
type Notice = { tone: "success" | "error"; text: string } | null;

const FIXED_UNITS = [
  ["Speed", "km/h"],
  ["Distance", "km"],
  ["Temperature", "°C"],
  ["Torque", "Nm"],
  ["EV energy use", "kWh/100 km"],
  ["Currency", "INR (₹)"],
] as const;

export default function SettingsPage() {
  const { powerUnit, economyUnit, motion, update, reset, hydrated } = useSettingsStore();
  const vehicles = useGarageStore((s) => s.vehicles);
  const serviceCount = useMaintenanceStore((s) => s.records.length);
  const primaryId = useGarageStore((s) => s.primaryId);
  const replaceAll = useGarageStore((s) => s.replaceAll);
  const clearGarage = useGarageStore((s) => s.clear);
  const [pending, setPending] = useState<Pending>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportGarage = () => {
    const payload = { app: "kvl-auto-studio", kind: "garage-backup", version: 1, exportedAt: new Date().toISOString(), primaryId, vehicles };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `kvl-garage-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice({ tone: "success", text: `Exported ${vehicles.length} vehicle${vehicles.length === 1 ? "" : "s"}.` });
  };

  const importGarage = async (file: File) => {
    try {
      if (file.size > 1_000_000) throw new Error("The file is larger than 1 MB, which is too big for a garage backup.");
      const data: unknown = JSON.parse(await file.text());
      const raw = data as { kind?: unknown; vehicles?: unknown; primaryId?: unknown };
      if (raw?.kind !== "garage-backup" || !Array.isArray(raw.vehicles)) {
        throw new Error("This file is not a KVL garage backup.");
      }
      const clean = sanitizeVehicleList(raw.vehicles);
      const skipped = raw.vehicles.length - clean.length;
      replaceAll(clean, typeof raw.primaryId === "string" ? raw.primaryId : null);
      setNotice({
        tone: "success",
        text: `Imported ${clean.length} vehicle${clean.length === 1 ? "" : "s"}${skipped ? `; ${skipped} invalid entr${skipped === 1 ? "y was" : "ies were"} skipped` : ""}.`,
      });
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof SyntaxError ? "The file could not be read as JSON." : (err as Error).message });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const confirm = () => {
    if (pending === "clear-garage") {
      clearGarage();
      setNotice({ tone: "success", text: "All garage vehicles were removed from this browser." });
    }
    if (pending === "reset-settings") {
      reset();
      setNotice({ tone: "success", text: "Settings were restored to their defaults." });
    }
    setPending(null);
  };

  return (
    <>
      <PageHeading
        eyebrow="Preferences / 12"
        title="Studio Settings"
        description="Choose display units and motion behaviour, and manage the data this browser keeps for you."
      />

      <div className="mb-5 flex items-center gap-2 text-[12px] text-[#5F666B]" aria-live="polite">
        {hydrated ? <><Check size={14} className="text-[#477B63]" aria-hidden /> Changes save automatically in this browser</> : "Loading saved preferences…"}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <div className="flex flex-col gap-5">
          <section className="panel panel-pad" aria-labelledby="units-title">
            <div className="flex items-center gap-2">
              <Gauge size={17} className="text-[#A58B62]" aria-hidden />
              <h2 id="units-title" className="section-title">Display units</h2>
            </div>
            <p className="mt-2 text-[13px] leading-6 text-[#5F666B]">Used by My Garage, Compare and the Engine Simulator. Values are stored in base units, so switching never loses precision.</p>

            <div className="divider" />
            <SettingRow title="Power" description={`1 kW = ${HP_PER_KW.toFixed(3)} hp (mechanical horsepower)`}>
              <Segmented<PowerUnit>
                label="Power unit"
                value={powerUnit}
                options={[{ value: "kW", label: "kW" }, { value: "hp", label: "hp" }]}
                onChange={(v) => update("powerUnit", v)}
              />
            </SettingRow>
            <div className="divider" />
            <SettingRow title="Fuel economy" description="Petrol, diesel and hybrid vehicles. CNG always shows km/kg.">
              <Segmented<EconomyUnit>
                label="Fuel economy unit"
                value={economyUnit}
                options={[{ value: "km/L", label: "km/L" }, { value: "L/100km", label: "L/100 km" }]}
                onChange={(v) => update("economyUnit", v)}
              />
            </SettingRow>

            <div className="divider" />
            <div className="field-label mb-3">Fixed studio units</div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
              {FIXED_UNITS.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-[#EEEDE8] py-1.5 text-[12px]">
                  <dt className="text-[#737A80]">{k}</dt>
                  <dd className="m-0 font-medium tabular">{v}</dd>
                </div>
              ))}
            </dl>
          </section>



          <AppPanel className="xl:flex-1" />
        </div>

        <div className="flex flex-col gap-5">
          <section className="panel panel-pad" aria-labelledby="data-title">
            <div className="flex items-center gap-2">
              <HardDrive size={17} className="text-[#A58B62]" aria-hidden />
              <h2 id="data-title" className="section-title">Your data</h2>
            </div>
            <p className="mt-2 text-[13px] leading-6 text-[#5F666B]">
              Garage vehicles, your maintenance log, finance inputs and settings are kept only in this browser&apos;s local storage. There is no account and nothing is sent to a server, so clearing browser data or switching device removes them. Export a garage backup to keep a copy; the maintenance log can be reset from its own page.
            </p>
            <div className="mt-4 flex flex-wrap items-baseline gap-2">
              <span className="metric text-[30px] tabular">{vehicles.length}</span>
              <span className="text-[12px] text-[#737A80]">vehicle{vehicles.length === 1 ? "" : "s"} saved in My Garage</span>
              <span className="metric ml-4 text-[30px] tabular">{serviceCount}</span>
              <span className="text-[12px] text-[#737A80]">service record{serviceCount === 1 ? "" : "s"} in Maintenance</span>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={exportGarage} disabled={!vehicles.length}>
                <Download size={14} aria-hidden /> Export backup
              </button>
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                <Upload size={14} aria-hidden /> Import backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                aria-label="Choose a garage backup file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importGarage(f);
                }}
              />
            </div>
            <p className="field-hint mt-2">Importing replaces the vehicles currently in your garage.</p>

            {notice && (
              <div
                role={notice.tone === "error" ? "alert" : "status"}
                className={`mt-4 rounded-xl border px-3 py-2.5 text-[12px] ${notice.tone === "error" ? "border-[#E7CDCA] bg-[#FBF3F2] text-[#93413C]" : "border-[#CFDDD4] bg-[#F1F6F2] text-[#36604C]"}`}
              >
                {notice.text}
              </div>
            )}
          </section>

          <section className="panel panel-pad" aria-labelledby="reset-title">
            <h2 id="reset-title" className="section-title">Reset</h2>
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold">Restore default settings</div>
                  <div className="field-hint">Units back to kW and km/L, motion back to System.</div>
                </div>
                <button type="button" className="btn" onClick={() => setPending("reset-settings")}>
                  <RotateCcw size={14} aria-hidden /> Reset
                </button>
              </div>
              <div className="divider !my-3" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold">Clear My Garage</div>
                  <div className="field-hint">Permanently removes every saved vehicle from this browser.</div>
                </div>
                <button type="button" className="btn btn-danger" onClick={() => setPending("clear-garage")} disabled={!vehicles.length}>
                  <Trash2 size={14} aria-hidden /> Clear garage
                </button>
              </div>
            </div>
          </section>

          <section className="panel panel-pad xl:flex-1" aria-labelledby="motion-title">
            <div className="flex items-center gap-2">
              <Move size={17} className="text-[#A58B62]" aria-hidden />
              <h2 id="motion-title" className="section-title">Motion</h2>
            </div>
            <div className="divider" />
            <SettingRow
              title="Interface motion"
              description={
                motion === "system"
                  ? "Follows your operating system's reduce-motion setting."
                  : motion === "reduced"
                    ? "Transitions and animations are turned off everywhere in the studio."
                    : "Transitions play even if your system asks for reduced motion."
              }
            >
              <Segmented<MotionPreference>
                label="Interface motion"
                value={motion}
                options={[{ value: "system", label: "System" }, { value: "reduced", label: "Reduced" }, { value: "full", label: "Full" }]}
                onChange={(v) => update("motion", v)}
              />
            </SettingRow>
          </section>

          <div className="flex gap-2.5 rounded-2xl border border-[#DCDDD8] bg-[#F8F7F3] p-4 text-[12px] leading-5 text-[#5F666B]">
            <Info size={15} className="mt-0.5 shrink-0 text-[#A58B62]" aria-hidden />
            <p className="m-0">KVL AUTO STUDIO is a local research and demo studio. It is not connected to any vehicle, and simulators show estimated values only.</p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={pending === "clear-garage" ? "Clear all garage vehicles?" : "Restore default settings?"}
        description={
          pending === "clear-garage"
            ? `This removes ${vehicles.length} vehicle${vehicles.length === 1 ? "" : "s"} from this browser. It cannot be undone unless you have exported a backup.`
            : "Your unit and motion choices will return to their defaults. Garage vehicles are not affected."
        }
        confirmLabel={pending === "clear-garage" ? "Clear garage" : "Reset settings"}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

function SettingRow({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-[200px] flex-1">
        <div className="text-[13px] font-semibold">{title}</div>
        <div className="field-hint mt-0.5">{description}</div>
      </div>
      {children}
    </div>
  );
}
