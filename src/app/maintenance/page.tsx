"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Check, ClipboardList, Plus, RotateCcw, Trash2, Wrench } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MAINTENANCE_LIMITS, SERVICE_CATEGORIES, useMaintenanceStore, type ServiceCategory, type ServiceRecord } from "@/store/maintenance-store";

const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
const km = (n: number) => `${n.toLocaleString("en-IN")} km`;
const fieldCls = "mt-2 w-full rounded-lg border border-[#DCDDD8] bg-white px-3 py-2 text-xs aria-[invalid=true]:border-[#B6534D]";

/** Today's date in the user's local time zone, as YYYY-MM-DD. */
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const formatDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

type Pending = { kind: "delete"; record: ServiceRecord } | { kind: "reset" } | null;

export default function MaintenancePage() {
  const { records, plan, hydrated, addRecord, removeRecord, setPlan, reset } = useMaintenanceStore();
  const [date, setDate] = useState("");
  const [category, setCategory] = useState<ServiceCategory>(SERVICE_CATEGORIES[0]);
  const [odoInput, setOdoInput] = useState("");
  const [costInput, setCostInput] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [added, setAdded] = useState(false);
  const [pending, setPending] = useState<Pending>(null);

  // Set date-dependent defaults after mount so server and client HTML match.
  useEffect(() => { setDate(localToday()); }, []);
  useEffect(() => { if (hydrated) setOdoInput(String(useMaintenanceStore.getState().plan.odometer)); }, [hydrated]);

  const nextKm = plan.lastService + plan.interval;
  const remaining = nextKm - plan.odometer;
  const due = remaining <= 0;
  const soon = !due && remaining <= 1000;
  const total = records.reduce((sum, r) => sum + r.cost, 0);
  const sorted = useMemo(() => [...records].sort((a, b) => b.date.localeCompare(a.date) || b.odometer - a.odometer), [records]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    const odometer = Number(odoInput);
    const cost = costInput === "" ? 0 : Number(costInput);
    if (!date) next.date = "Choose the service date.";
    else if (date > localToday()) next.date = "Service date cannot be in the future.";
    if (odoInput === "" || !Number.isFinite(odometer) || odometer < 0 || odometer > MAINTENANCE_LIMITS.odometer.max) next.odometer = `Enter a reading between 0 and ${km(MAINTENANCE_LIMITS.odometer.max)}.`;
    if (!Number.isFinite(cost) || cost < 0 || cost > MAINTENANCE_LIMITS.cost.max) next.cost = "Enter a cost of ₹0 or more.";
    setErrors(next);
    if (Object.keys(next).length) return;
    addRecord({ date, odometer: Math.round(odometer), category, cost: Math.round(cost), notes: notes.trim().slice(0, MAINTENANCE_LIMITS.notes) });
    setNotes(""); setCostInput(""); setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  const confirm = () => {
    if (pending?.kind === "delete") removeRecord(pending.record.id);
    if (pending?.kind === "reset") { reset(); setOdoInput(String(useMaintenanceStore.getState().plan.odometer)); setErrors({}); }
    setPending(null);
  };

  return <>
    <PageHeading eyebrow="CARE / 09" title="Maintenance Studio" description="Keep a simple service history, track upcoming maintenance and plan routine vehicle care." />
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div className="flex items-center gap-2 kicker"><span className="status-dot" /> VEHICLE CARE LOG · SAVED IN THIS BROWSER</div>
      <button className="btn" onClick={() => setPending({ kind: "reset" })}><RotateCcw size={13} /> Reset to demo data</button>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5" aria-busy={!hydrated}>
      <div className="panel panel-pad"><div className="kicker">CURRENT ODOMETER</div><div className="metric text-2xl mt-2">{plan.odometer.toLocaleString("en-IN")} <span className="text-xs">km</span></div><div className="text-[10px] muted mt-2">Entered by you, not read from the vehicle</div></div>
      <div className="panel panel-pad"><div className="kicker">NEXT SERVICE</div><div className={`metric text-2xl mt-2 ${due ? "text-[#B6534D]" : ""}`}>{due ? `DUE · ${km(-remaining)} over` : km(remaining)}</div><div className="text-[10px] muted mt-2">Target at {km(nextKm)}</div></div>
      <div className="panel panel-pad"><div className="kicker">RECORDED SERVICE SPEND</div><div className="metric text-2xl mt-2">{money(total)}</div><div className="text-[10px] muted mt-2">{records.length} {records.length === 1 ? "entry" : "entries"} in your log</div></div>
    </div>

    <div className="grid grid-cols-1 xl:grid-cols-[.85fr_1.15fr] gap-5">
      <section className="panel panel-pad" aria-labelledby="planner-title">
        <h2 id="planner-title" className="flex items-center gap-2 section-title"><CalendarClock size={17} className="text-[#A58B62]" aria-hidden /> Service planner</h2>
        <div role="status" className={`rounded-xl p-4 mt-5 border ${due ? "bg-[#FBF2EF] border-[#E7C8C1]" : soon ? "bg-[#FBF6EC] border-[#E8D7B5]" : "bg-[#F4F7F2] border-[#D9E3D6]"}`}>
          <div className="flex items-center gap-2 text-xs font-semibold">{due || soon ? <Wrench size={15} aria-hidden /> : <Check size={15} aria-hidden />} {due ? "Service due — odometer has passed the target" : soon ? "Service due soon — within 1,000 km" : "On schedule"}</div>
          <p className="text-[10px] leading-5 mt-2 text-[#737A80]">Based only on the readings you entered. Always confirm intervals against the manufacturer&apos;s official schedule.</p>
        </div>
        <div className="space-y-5 mt-5">
          <label className="block"><div className="flex justify-between control-label"><span>Current odometer</span><span className="metric">{km(plan.odometer)}</span></div><input className="range mt-3" type="range" min="0" max="200000" step="500" value={Math.min(plan.odometer, 200000)} onChange={(e) => setPlan({ odometer: +e.target.value })} /></label>
          <label className="block"><div className="flex justify-between control-label"><span>Service interval</span><span className="metric">{km(plan.interval)}</span></div><input className="range mt-3" type="range" min={MAINTENANCE_LIMITS.interval.min} max={MAINTENANCE_LIMITS.interval.max} step="500" value={plan.interval} onChange={(e) => setPlan({ interval: +e.target.value })} /></label>
          <label className="block"><div className="flex justify-between control-label"><span>Last service at</span><span className="metric">{km(plan.lastService)}</span></div><input className="range mt-3" type="range" min="0" max={Math.max(plan.odometer, 1000)} step="500" value={Math.min(plan.lastService, Math.max(plan.odometer, 1000))} onChange={(e) => setPlan({ lastService: +e.target.value })} /></label>
          <label className="block"><span className="control-label">Next date reminder (manual note)</span><input className={fieldCls} type="date" value={plan.nextDate} onChange={(e) => setPlan({ nextDate: e.target.value })} /><span className="mt-1 block text-[10px] text-[#80858A]">Shown here only — no notification or email is sent.</span></label>
        </div>
        <div className="divider" /><div className="flex justify-between text-xs"><span className="muted">Next target</span><strong className="metric">{km(nextKm)}</strong></div>
      </section>

      <section className="panel panel-pad" aria-labelledby="add-title">
        <h2 id="add-title" className="flex items-center gap-2 section-title"><Plus size={17} className="text-[#A58B62]" aria-hidden /> Add service record</h2>
        <form className="mt-5" onSubmit={submit} noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block"><span className="control-label">Service date</span><input className={fieldCls} type="date" max={localToday()} value={date} aria-invalid={!!errors.date} aria-describedby={errors.date ? "err-date" : undefined} onChange={(e) => setDate(e.target.value)} />{errors.date && <span id="err-date" className="mt-1 block text-[10px] text-[#B6534D]">{errors.date}</span>}</label>
            <label className="block"><span className="control-label">Category</span><select className={fieldCls} value={category} onChange={(e) => setCategory(e.target.value as ServiceCategory)}>{SERVICE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="block"><span className="control-label">Odometer at service (km)</span><input className={`${fieldCls} metric`} type="number" inputMode="numeric" min="0" value={odoInput} aria-invalid={!!errors.odometer} aria-describedby={errors.odometer ? "err-odo" : undefined} onChange={(e) => setOdoInput(e.target.value)} />{errors.odometer && <span id="err-odo" className="mt-1 block text-[10px] text-[#B6534D]">{errors.odometer}</span>}</label>
            <label className="block"><span className="control-label">Cost (₹)</span><input className={`${fieldCls} metric`} type="number" inputMode="numeric" min="0" placeholder="0" value={costInput} aria-invalid={!!errors.cost} aria-describedby={errors.cost ? "err-cost" : undefined} onChange={(e) => setCostInput(e.target.value)} />{errors.cost && <span id="err-cost" className="mt-1 block text-[10px] text-[#B6534D]">{errors.cost}</span>}</label>
            <label className="block sm:col-span-2"><span className="control-label">Work / notes</span><input className={fieldCls} maxLength={MAINTENANCE_LIMITS.notes} placeholder="e.g. Oil change, filter replacement" value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-primary"><Plus size={13} /> Add record</button>
            <span role="status" className="text-[11px] text-[#477B63]">{added ? "Record added and saved in this browser." : ""}</span>
          </div>
          <p className="mt-3 text-[10px] leading-4 text-[#80858A]">A periodic service entry also updates “Last service at” in the planner.</p>
        </form>
      </section>
    </div>

    <section className="panel panel-pad mt-5" aria-labelledby="history-title">
      <div className="flex items-center justify-between"><h2 id="history-title" className="section-title flex items-center gap-2"><ClipboardList size={17} aria-hidden /> Maintenance history</h2><span className="kicker">{records.length} RECORDS</span></div>
      {!hydrated ? <div className="py-10 text-center text-xs muted" role="status">Loading saved records…</div>
        : sorted.length === 0 ? <div className="py-10 text-center text-xs muted">No service records yet. Add the first entry above.</div>
        : <div className="relative mt-4 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs">
          <caption className="sr-only">Service records, newest first</caption>
          <thead><tr className="border-b border-[#E5E5DF] text-[9px] tracking-wider text-[#929791]"><th scope="col" className="py-3">DATE</th><th scope="col">ODOMETER</th><th scope="col">CATEGORY / NOTES</th><th scope="col">COST</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{sorted.map((r) => <tr key={r.id} className="border-b border-[#EEEEEA]">
            <td className="py-3 metric">{formatDate(r.date)}{r.id.startsWith("demo-") && <span className="ml-2 rounded border border-[#DCDDD8] px-1 text-[8px] tracking-wider text-[#80858A]">DEMO</span>}</td>
            <td className="metric">{km(r.odometer)}</td>
            <td><div className="font-semibold">{r.category}</div><div className="text-[10px] text-[#929791] mt-1">{r.notes || "—"}</div></td>
            <td className="metric">{money(r.cost)}</td>
            <td className="text-right"><button aria-label={`Delete ${r.category} record from ${formatDate(r.date)}`} className="rounded-lg p-2 text-[#9A7771] hover:bg-[#F8F1EF]" onClick={() => setPending({ kind: "delete", record: r })}><Trash2 size={14} aria-hidden /></button></td>
          </tr>)}</tbody></table></div>}
    </section>

    <p className="text-[10px] leading-5 text-[#969A95] mt-5">Records and planner values are saved only in this browser&apos;s local storage on this device. They are not synced, backed up or tied to an account, and clearing browser data removes them. Entries marked DEMO are examples. Service intervals are configurable examples; always follow the vehicle manufacturer&apos;s official maintenance schedule and service advice.</p>

    <ConfirmDialog
      open={pending !== null}
      title={pending?.kind === "reset" ? "Reset maintenance log?" : "Delete this service record?"}
      description={pending?.kind === "reset"
        ? "All your records and planner values will be replaced with the demo data. This cannot be undone."
        : pending?.kind === "delete" ? `${pending.record.category} on ${formatDate(pending.record.date)} (${money(pending.record.cost)}) will be removed permanently.` : ""}
      confirmLabel={pending?.kind === "reset" ? "Reset log" : "Delete record"}
      onConfirm={confirm}
      onCancel={() => setPending(null)}
    />
  </>;
}
