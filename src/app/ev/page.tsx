"use client";

import { useMemo, useState } from "react";
import { BatteryCharging, Zap, Gauge, Thermometer, Leaf, RotateCcw, PlugZap } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { MetricCard } from "@/components/ui/metric-card";
import { RangeControl } from "@/components/controls/range-control";
import { useEvStore, type EvDriveMode } from "@/store/ev-store";

type DriveMode = EvDriveMode;

export default function EVPage() {
  // Battery pack shared with the 3D test drive (Phase 34), saved in this browser.
  const capacity = useEvStore((s) => s.capacity), soc = useEvStore((s) => s.soc), regen = useEvStore((s) => s.regen), mode = useEvStore((s) => s.mode);
  const setEv = useEvStore((s) => s.set);
  const setCapacity = (v: number) => setEv({ capacity: v }), setSoc = (v: number) => setEv({ soc: v }), setRegen = (v: number) => setEv({ regen: v }), setMode = (v: DriveMode) => setEv({ mode: v });
  const [consumption, setConsumption] = useState(17.5);
  const [motorPower, setMotorPower] = useState(150);
  const [batteryTemp, setBatteryTemp] = useState(28);
  const [chargerPower, setChargerPower] = useState(11);

  const results = useMemo(() => {
    const usableEnergy = capacity * soc / 100;
    const range = consumption > 0 ? usableEnergy / consumption * 100 : 0;
    const energyNeeded = capacity * (100 - soc) / 100;
    const chargeHours = chargerPower > 0 ? energyNeeded / chargerPower : 0;
    const modeFactor = mode === "Eco" ? 0.88 : mode === "Sport" ? 1.16 : 1;
    const effectiveConsumption = consumption * modeFactor * (1 - regen / 100 * 0.12);
    const adjustedRange = effectiveConsumption > 0 ? usableEnergy / effectiveConsumption * 100 : 0;
    const thermalStatus = batteryTemp < 10 ? "COLD" : batteryTemp > 45 ? "WARM" : "OPTIMAL";
    return { usableEnergy, range, chargeHours, adjustedRange, thermalStatus };
  }, [capacity, soc, consumption, chargerPower, mode, regen, batteryTemp]);

  const reset = () => {
    setCapacity(75); setSoc(68); setConsumption(17.5); setMotorPower(150);
    setRegen(35); setBatteryTemp(28); setChargerPower(11); setMode("Normal");
  };

  return (
    <>
      <PageHeading eyebrow="ELECTRIC DRIVE / 05" title="EV Control Studio" description="Explore battery behaviour, regenerative braking, drive modes and charging — using a transparent electric-vehicle model." />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2 text-[10px] tracking-[.18em] text-[#737A80]"><span className="h-2 w-2 rounded-full bg-[#A58B62]"/> SIMULATION WORKSPACE <span className="border border-[#DCDDD8] rounded-full px-2 py-1">OFFLINE MODEL</span></div>
        <button onClick={reset} className="btn"><RotateCcw size={13}/> Reset model</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
        <MetricCard label="ESTIMATED DRIVING RANGE" value={Math.round(results.adjustedRange)} unit="km" caption="Calculated from usable energy and selected drive mode"/>
        <MetricCard label="AVAILABLE BATTERY ENERGY" value={results.usableEnergy.toFixed(1)} unit="kWh" caption={`${soc}% state of charge · ${capacity} kWh pack`}/>
        <MetricCard label={`CHARGE ${soc}% → 100% ESTIMATE`} value={`${Math.floor(Math.round(results.chargeHours * 60) / 60)}h ${Math.round(results.chargeHours * 60) % 60}m`} caption={`${chargerPower} kW charger · idealised estimate`}/>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_.85fr] gap-5">
        <section className="panel panel-pad">
          <div className="flex items-center justify-between gap-3 mb-6">
            <div><div className="section-title">Battery management system</div><p className="text-[10px] text-[#8A8F8D] mt-1">Pack configuration and live simulation inputs</p></div>
            <BatteryCharging size={21} className="text-[#A58B62]"/>
          </div>

          <div className="rounded-2xl border border-[#E2E2DC] bg-[#F8F8F5] p-5 mb-6">
            <div className="flex justify-between items-end mb-3"><span className="kicker">STATE OF CHARGE</span><strong className="font-mono text-3xl">{soc}<span className="text-sm text-[#8A8F8D]">%</span></strong></div>
            <div className="h-3 rounded-full bg-[#E4E5DF] overflow-hidden"><div className="h-full rounded-full bg-[#788B78] transition-all" style={{width:`${soc}%`}}/></div>
            <div className="flex justify-between mt-2 text-[9px] text-[#969A95]"><span>Reserve 0%</span><span>{results.usableEnergy.toFixed(1)} kWh available</span><span>100%</span></div>
          </div>

          <div className="space-y-6">
            <RangeControl label="Battery capacity" value={capacity} min={30} max={120} unit=" kWh" onChange={setCapacity}/>
            <RangeControl label="State of charge" value={soc} min={0} max={100} unit="%" onChange={setSoc}/>
            <RangeControl label="Base energy consumption" value={consumption} min={10} max={30} unit=" kWh/100km" onChange={setConsumption}/>
            <RangeControl label="Motor peak power" value={motorPower} min={50} max={400} unit=" kW" onChange={setMotorPower}/>
          </div>
        </section>

        <section className="panel panel-pad">
          <div className="flex items-center justify-between mb-5"><div><div className="section-title">Drive character</div><p className="text-[10px] text-[#8A8F8D] mt-1">Select a response profile</p></div><Gauge size={20} className="text-[#A58B62]"/></div>
          <div className="grid grid-cols-3 gap-2 mb-6">
            {(["Eco","Normal","Sport"] as DriveMode[]).map(item => <button key={item} onClick={()=>setMode(item)} className={`rounded-xl border py-3 text-xs transition ${mode===item ? "border-[#A58B62] bg-[#F1EEE8] text-[#4D493F]" : "border-[#DCDDD8] hover:bg-[#F8F8F5]"}`}>{item}</button>)}
          </div>
          <div className="rounded-xl bg-[#F8F8F5] p-4 mb-6">
            <div className="flex justify-between text-[10px] text-[#737A80]"><span>Selected profile</span><span className="font-semibold text-[#30363A]">{mode.toUpperCase()}</span></div>
            <p className="text-xs leading-5 text-[#626A6E] mt-2">{mode==="Eco" ? "Prioritises efficiency with a gentler power response." : mode==="Sport" ? "Prioritises performance with a higher estimated energy demand." : "Balanced everyday response between efficiency and performance."}</p>
          </div>
          <div className="space-y-6">
            <RangeControl label="Regenerative braking strength" value={regen} min={0} max={100} unit="%" onChange={setRegen}/>
            <RangeControl label="Battery temperature" value={batteryTemp} min={-10} max={60} unit="°C" onChange={setBatteryTemp}/>
            <RangeControl label="AC charging power" value={chargerPower} min={2} max={22} unit=" kW" onChange={setChargerPower}/>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
        <div className="panel panel-pad"><div className="flex items-center gap-2 kicker"><Zap size={13}/> MOTOR OUTPUT</div><div className="metric text-2xl mt-3">{motorPower}<span className="text-xs text-[#8A8F8D] ml-1">kW peak</span></div><p className="text-[10px] text-[#969A95] mt-2">Configured peak motor rating</p></div>
        <div className="panel panel-pad"><div className="flex items-center gap-2 kicker"><Leaf size={13}/> REGENERATIVE BRAKING</div><div className="metric text-2xl mt-3">{regen}<span className="text-xs text-[#8A8F8D] ml-1">%</span></div><p className="text-[10px] text-[#969A95] mt-2">Recovery strength setting; not measured energy recovery</p></div>
        <div className="panel panel-pad"><div className="flex items-center gap-2 kicker"><Thermometer size={13}/> BATTERY THERMAL STATUS</div><div className="metric text-2xl mt-3">{results.thermalStatus}</div><p className="text-[10px] text-[#969A95] mt-2">Rule-of-thumb display based on entered temperature</p></div>
      </div>

      <div className="panel panel-pad mt-5">
        <div className="flex items-center gap-2 section-title"><PlugZap size={17}/> Charging planner</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
          <div><div className="kicker">ENERGY TO FULL</div><div className="metric text-xl mt-2">{(capacity*(100-soc)/100).toFixed(1)} <span className="text-xs text-[#8A8F8D]">kWh</span></div></div>
          <div><div className="kicker">CHARGER INPUT</div><div className="metric text-xl mt-2">{chargerPower} <span className="text-xs text-[#8A8F8D]">kW</span></div></div>
          <div><div className="kicker">IDEAL CHARGE DURATION</div><div className="metric text-xl mt-2">{results.chargeHours.toFixed(2)} <span className="text-xs text-[#8A8F8D]">hours</span></div></div>
        </div>
      </div>

      <p className="text-[10px] leading-5 text-[#969A95] mt-5">Research prototype only. Range and charging values are simplified estimates and exclude battery ageing, charging losses, temperature derating, terrain, speed, HVAC load and real-world driving variation. This screen does not connect to a vehicle, BMS, charger or ECU. Do not use it for vehicle safety or purchase decisions.</p>
    </>
  );
}
