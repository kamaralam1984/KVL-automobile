"use client";

import { useState } from "react";
import { Calculator, CarFront, Fuel, RotateCcw, Wallet, Zap } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { computeEmi, computeEnergySpend, ENERGY_TYPES, FINANCE_LIMITS as L, useFinanceStore } from "@/store/finance-store";

const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Math.max(0, n));

function Slider({ label, display, min, max, step, value, onChange }: { label: string; display: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <div className="flex justify-between control-label"><span>{label}</span><span className="metric">{display}</span></div>
      <input className="range mt-3" type="range" min={min} max={max} step={step} value={value} aria-valuetext={display} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

export default function FinancePage() {
  const s = useFinanceStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const isEv = s.energyType === "EV";

  const loan = Math.max(0, s.price - s.down);
  const months = s.years * 12;
  const emi = computeEmi(loan, s.rate, months);
  const totalInterest = emi * months - loan;
  const energySpend = computeEnergySpend(s);
  const annualOwnership = energySpend + s.serviceCost;
  const eff = isEv ? L.efficiencyEv : L.efficiencyFuel;

  return <>
    <PageHeading eyebrow="OWNERSHIP / 08" title="Vehicle Finance Studio" description="Estimate loan repayments, ownership costs and annual energy spend with adjustable assumptions." />
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div className="flex items-center gap-2 kicker"><span className="status-dot" /> LOCAL FINANCE CALCULATOR · INR · SAVED IN THIS BROWSER</div>
      <button className="btn" onClick={() => setConfirmReset(true)}><RotateCcw size={13} /> Reset inputs</button>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5" aria-live="polite">
      <div className="panel panel-pad"><div className="kicker">MONTHLY EMI</div><div className="metric text-2xl mt-2">{money(emi)}</div><div className="text-[10px] muted mt-2">{months} months · {s.rate.toFixed(1)}% annual rate</div></div>
      <div className="panel panel-pad"><div className="kicker">TOTAL LOAN INTEREST</div><div className="metric text-2xl mt-2">{money(totalInterest)}</div><div className="text-[10px] muted mt-2">Estimated over the full tenure</div></div>
      <div className="panel panel-pad"><div className="kicker">EST. ANNUAL RUNNING COST</div><div className="metric text-2xl mt-2">{money(annualOwnership)}</div><div className="text-[10px] muted mt-2">Energy + planned service budget</div></div>
    </div>

    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <section className="panel panel-pad" aria-labelledby="loan-title">
        <h2 id="loan-title" className="flex items-center gap-2 section-title"><Calculator size={17} className="text-[#A58B62]" aria-hidden /> Loan planner</h2>
        <div className="space-y-5 mt-6">
          <Slider label="Vehicle on-road price" display={money(s.price)} {...L.price} value={s.price} onChange={(price) => s.set({ price })} />
          <Slider label="Down payment" display={money(s.down)} min={0} max={s.price} step={L.down.step} value={Math.min(s.down, s.price)} onChange={(down) => s.set({ down })} />
          <Slider label="Interest rate" display={`${s.rate.toFixed(1)}% p.a.`} {...L.rate} value={s.rate} onChange={(rate) => s.set({ rate })} />
          <Slider label="Loan tenure" display={`${s.years} ${s.years === 1 ? "year" : "years"}`} {...L.years} value={s.years} onChange={(years) => s.set({ years })} />
        </div>
        <div className="divider" />
        <div className="grid grid-cols-2 gap-3"><div><div className="kicker">LOAN AMOUNT</div><div className="metric text-xl mt-1">{money(loan)}</div></div><div><div className="kicker">TOTAL REPAYMENT</div><div className="metric text-xl mt-1">{money(emi * months)}</div></div></div>
        {loan === 0 && <p className="mt-3 text-[11px] text-[#477B63]">Down payment covers the full price — no loan needed.</p>}
        <p className="mt-4 text-[10px] leading-4 text-[#80858A]">EMI = P·r·(1+r)ⁿ / ((1+r)ⁿ − 1), where P is the loan amount, r the monthly rate and n the number of months.</p>
      </section>

      <section className="panel panel-pad" aria-labelledby="run-title">
        <h2 id="run-title" className="flex items-center gap-2 section-title"><Wallet size={17} className="text-[#A58B62]" aria-hidden /> Running cost estimator</h2>
        <div className="mt-5"><div className="kicker mb-2" id="pt-label">POWERTRAIN TYPE</div>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="pt-label">
            {ENERGY_TYPES.map((t) => <button key={t} role="radio" aria-checked={s.energyType === t} onClick={() => s.set({ energyType: t })} className={`rounded-xl border py-3 text-xs ${s.energyType === t ? "border-[#A58B62] bg-[#F8F6F1] font-semibold" : "border-[#DCDDD8] hover:bg-[#F8F8F5]"}`}>{t}</button>)}
          </div>
        </div>
        <div className="space-y-5 mt-6">
          <Slider label="Annual distance" display={`${s.annualKm.toLocaleString("en-IN")} km`} {...L.annualKm} value={s.annualKm} onChange={(annualKm) => s.set({ annualKm })} />
          <Slider label={isEv ? "Energy consumption" : "Fuel efficiency"} display={`${s.efficiency} ${isEv ? "kWh/100 km" : "km/L"}`} {...eff} value={s.efficiency} onChange={(efficiency) => s.set({ efficiency })} />
          {isEv
            ? <Slider label="Electricity tariff" display={`₹${s.tariff}/kWh`} {...L.tariff} value={s.tariff} onChange={(tariff) => s.set({ tariff })} />
            : <Slider label={`${s.energyType} price`} display={`₹${s.fuelPrice}/litre`} {...L.fuelPrice} value={s.fuelPrice} onChange={(fuelPrice) => s.set({ fuelPrice })} />}
          <Slider label="Annual service budget" display={money(s.serviceCost)} {...L.serviceCost} value={s.serviceCost} onChange={(serviceCost) => s.set({ serviceCost })} />
        </div>
        <div className="divider" />
        <div className="flex justify-between items-end"><div><div className="kicker">ESTIMATED ENERGY COST / YEAR</div><div className="metric text-2xl mt-1">{money(energySpend)}</div><div className="text-[10px] muted mt-1">{money(energySpend / s.annualKm)} per km</div></div>{isEv ? <Zap size={23} className="text-[#A58B62]" aria-hidden /> : <Fuel size={23} className="text-[#A58B62]" aria-hidden />}</div>
      </section>
    </div>

    <section className="panel panel-pad mt-5" aria-labelledby="snap-title">
      <h2 id="snap-title" className="section-title flex items-center gap-2"><CarFront size={17} aria-hidden /> Ownership cost snapshot</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
        <div><div className="kicker">MONTHLY EMI + RUNNING</div><div className="metric text-xl mt-1">{money(emi + annualOwnership / 12)}</div></div>
        <div><div className="kicker">ANNUAL OWNERSHIP BUDGET</div><div className="metric text-xl mt-1">{money(emi * 12 + annualOwnership)}</div></div>
        <div><div className="kicker">DOWN PAYMENT SHARE</div><div className="metric text-xl mt-1">{s.price ? Math.round((s.down / s.price) * 100) : 0}%</div></div>
      </div>
    </section>
    <p className="text-[10px] leading-5 text-[#969A95] mt-5">Planning estimates only. EMI excludes lender fees, insurance and taxes; actual loan terms vary. Running cost uses the assumptions shown (fuel price and electricity tariff are values you set, not live prices) and excludes depreciation, tyres, insurance, tolls and unexpected repairs. Inputs are saved only in this browser on this device. Not a loan offer or financial advice.</p>

    <ConfirmDialog open={confirmReset} title="Reset finance inputs?" description="All sliders return to their default example values. Your current inputs will be lost." confirmLabel="Reset inputs" onConfirm={() => { s.reset(); setConfirmReset(false); }} onCancel={() => setConfirmReset(false)} />
  </>;
}
