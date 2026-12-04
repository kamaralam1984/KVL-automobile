"use client";
import { useEffect, useMemo, useState } from "react";
import type { ElementType } from "react";
import { useVehicleStore } from "@/store/vehicle-store";
import { useSettingsStore } from "@/store/settings-store";
import { powerIn } from "@/lib/units";
import { RangeControl } from "@/components/controls/range-control";
import { Gauge, Activity, Zap, Thermometer, RotateCcw, Play, Square, Info } from "lucide-react";

type EngineKind = "petrol" | "diesel";
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
function torqueAt(rpm:number,kind:EngineKind,displacement:number){
  const peak=kind==="diesel"?230:190;
  const center=kind==="diesel"?2400:4300;
  const width=kind==="diesel"?2600:3600;
  const curve=0.58+0.42*Math.exp(-Math.pow((rpm-center)/width,2));
  return Math.round(peak*(displacement/2)*curve);
}
function Metric({label,value,unit,icon:Icon}:{label:string;value:string|number;unit:string;icon:ElementType}){
 return <div className="panel panel-pad"><div className="flex items-center gap-2 text-[9px] tracking-[.13em] text-[#8A908B]"><Icon size={13}/>{label}</div><div className="metric text-[27px] mt-3">{value}<span className="text-[10px] text-[#8A908B] ml-1">{unit}</span></div></div>;
}
function TorqueChart({kind,displacement,rpm}:{kind:EngineKind;displacement:number;rpm:number}){
 const points=useMemo(()=>Array.from({length:41},(_,i)=>{const x=800+i*150;return {rpm:x,torque:torqueAt(x,kind,displacement)}}),[kind,displacement]);
 const maxT=Math.max(...points.map(p=>p.torque))*1.12;
 const path=points.map((p,i)=>`${i===0?"M":"L"} ${40+i*10.2} ${148-(p.torque/maxT)*112}`).join(" ");
 const markerX=40+((clamp(rpm,800,6800)-800)/6000)*408;
 const markerTorque=torqueAt(rpm,kind,displacement);
 const markerY=148-(markerTorque/maxT)*112;
 return <div className="panel panel-pad">
  <div className="flex justify-between items-start gap-3"><div><div className="section-title">Estimated torque curve</div><div className="text-[10px] muted mt-1">Illustrative model · Not a dyno measurement</div></div><span className="kicker">NM / RPM</span></div>
  <svg viewBox="0 0 470 190" className="w-full mt-3" role="img" aria-label="Illustrative engine torque curve">
   {[0,1,2,3].map(i=><line key={i} x1="40" x2="448" y1={36+i*37} y2={36+i*37} stroke="#E7E6E0" strokeDasharray="3 5"/>)}
   <path d={path} fill="none" stroke="#A58B62" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
   <line x1={markerX} x2={markerX} y1="30" y2="151" stroke="#7E8D81" strokeDasharray="4 4"/>
   <circle cx={markerX} cy={markerY} r="5" fill="#7E8D81" stroke="white" strokeWidth="2"/>
   <text x="40" y="171" fill="#858B86" fontSize="9">800</text><text x="244" y="171" fill="#858B86" fontSize="9" textAnchor="middle">3,800</text><text x="448" y="171" fill="#858B86" fontSize="9" textAnchor="end">6,800 RPM</text>
   <text x="40" y="18" fill="#858B86" fontSize="9">TORQUE</text>
   <text x={clamp(markerX,72,410)} y={clamp(markerY-12,24,140)} fill="#64776A" fontSize="10" textAnchor="middle">{markerTorque} Nm</text>
  </svg>
 </div>
}
export function EngineSimulator(){
 const v=useVehicleStore();
 const [kind,setKind]=useState<EngineKind>("petrol");
 const [displacement,setDisplacement]=useState(2.0);
 const [running,setRunning]=useState(v.engineRunning);
 const [load,setLoad]=useState(32);
 const [ambient,setAmbient]=useState(24);
 const torque=torqueAt(v.rpm,kind,displacement);
 const powerUnit=useSettingsStore(s=>s.powerUnit);
 // P[kW] = T[Nm] × n[rpm] / 9549 (from P = T·ω, ω = 2πn/60, ÷1000)
 const powerKw=(torque*v.rpm)/9549;
 const power=Math.round(powerIn(powerKw,powerUnit));
 const fuelRate=running?Number((0.7+(v.throttle/100)*4.8+(load/100)*1.5).toFixed(1)):0;
 useEffect(()=>{useVehicleStore.getState().setValue("engineRunning",running);},[running]);
 useEffect(()=>{
   if(!running){useVehicleStore.getState().setValue("rpm",0);return;}
   const timer=window.setInterval(()=>{
     const current=useVehicleStore.getState();
     const target=850+current.throttle*52+load*9;
     const next=current.rpm+(target-current.rpm)*0.16;
     current.setValue("rpm",Math.round(clamp(next,700,6800)));
     const tempTarget=ambient+52+(current.throttle/100)*42+(load/100)*18;
     const tempNow=useVehicleStore.getState().engineTemperature;
     useVehicleStore.getState().setValue("engineTemperature",Math.round(clamp(tempNow+(tempTarget-tempNow)*0.015,ambient,125)));
   },120);
   return ()=>window.clearInterval(timer);
 },[running,load,ambient]);
 const reset=()=>{setLoad(32);setAmbient(24);setDisplacement(2);setKind("petrol");v.setValue("throttle",0);v.setValue("rpm",running?850:0);v.setValue("engineTemperature",ambient+52);};
 return <div className="space-y-4">
  <div className="rounded-[20px] bg-[#202629] text-[#F5F2EA] p-5 md:p-7 relative overflow-hidden">
   <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full border border-white/[.04]"/><div className="relative z-10 flex flex-wrap justify-between items-center gap-3">
    <div><div className="text-[9px] tracking-[.2em] text-[#AEB5B2]">POWERTRAIN LAB / VIRTUAL ENGINE</div><div className="text-[11px] text-[#7F8985] mt-1">Interactive educational model · Simulation only</div></div>
    <span className={`rounded-full border px-3 py-1.5 text-[9px] tracking-[.12em] ${running?"border-[#78917D]/40 text-[#BBD0BE]":"border-white/15 text-[#B8BDBA]"}`}>{running?"ENGINE RUNNING":"ENGINE STOPPED"}</span>
   </div>
   <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-3 mt-7">
    <div><div className="text-[9px] text-[#AEB5B2] tracking-widest">ENGINE SPEED</div><div className="metric text-4xl mt-2">{Math.round(v.rpm).toLocaleString()}</div><div className="text-[9px] text-[#AEB5B2]">RPM</div></div>
    <div><div className="text-[9px] text-[#AEB5B2] tracking-widest">TORQUE</div><div className="metric text-4xl mt-2">{running?torque:0}</div><div className="text-[9px] text-[#AEB5B2]">Nm · estimated</div></div>
    <div><div className="text-[9px] text-[#AEB5B2] tracking-widest">POWER</div><div className="metric text-4xl mt-2">{running?power:0}</div><div className="text-[9px] text-[#AEB5B2]">{powerUnit} · estimated</div></div>
    <div><div className="text-[9px] text-[#AEB5B2] tracking-widest">FUEL RATE</div><div className="metric text-4xl mt-2">{fuelRate}</div><div className="text-[9px] text-[#AEB5B2]">L/h · illustrative</div></div>
   </div>
   <div className="relative z-10 mt-7 flex flex-wrap gap-2">
    <button className="btn ![background:linear-gradient(180deg,#E6D8BD,#CDB991)] !text-[#252A2D] !border-[#B9A57E]" onClick={()=>setRunning(true)} disabled={running}><Play size={13}/> Start engine</button>
    <button className="btn ![background:rgba(255,255,255,.06)] !text-[#F5F2EA] !border-white/25 !shadow-none hover:![background:rgba(255,255,255,.14)]" onClick={()=>setRunning(false)} disabled={!running}><Square size={12}/> Stop engine</button>
    <button className="btn ![background:rgba(255,255,255,.06)] !text-[#F5F2EA] !border-white/25 !shadow-none hover:![background:rgba(255,255,255,.14)]" onClick={reset}><RotateCcw size={12}/> Reset model</button>
   </div>
  </div>
  <div className="grid lg:grid-cols-[.85fr_1.15fr] gap-4">
   <div className="panel panel-pad space-y-5">
    <div><div className="section-title">Engine configuration</div><div className="text-[10px] muted mt-1">Choose a simplified model profile.</div></div>
    <div><div className="control-label mb-2">Engine type</div><div className="grid grid-cols-2 gap-2">{(["petrol","diesel"] as const).map(k=><button key={k} onClick={()=>setKind(k)} className={`rounded-lg border p-3 text-left text-xs capitalize ${kind===k?"bg-[#EEEAE1] border-[#B9AA91] font-bold":"bg-white border-[#DCDDD8] text-[#727A7D]"}`}>{k}<div className="text-[9px] font-normal opacity-65 mt-1">{k==="petrol"?"Higher-rev model":"Low-rev torque model"}</div></button>)}</div></div>
    <div><div className="flex justify-between mb-2"><label htmlFor="engine-displacement" className="control-label">Displacement</label><span className="font-mono text-xs">{displacement.toFixed(1)} L</span></div><input id="engine-displacement" aria-valuetext={`${displacement.toFixed(1)} litres`} className="range" type="range" min="1" max="4" step=".1" value={displacement} onChange={e=>setDisplacement(Number(e.target.value))}/><div className="flex justify-between text-[9px] text-[#A0A29D]"><span>1.0 L</span><span>4.0 L</span></div></div>
    <RangeControl label="Throttle input" value={v.throttle} min={0} max={100} unit="%" onChange={n=>v.setValue("throttle",n)}/>
    <RangeControl label="Engine load" value={load} min={0} max={100} unit="%" onChange={setLoad}/>
    <RangeControl label="Ambient temperature" value={ambient} min={0} max={45} unit=" °C" onChange={setAmbient}/>
    <div className="rounded-lg bg-[#F4F3EF] p-3 text-[10px] text-[#7B817D] leading-5 flex gap-2"><Info size={14} className="shrink-0 mt-0.5"/>Model uses simplified illustrative curves. It is not a validated thermodynamic or engine-dyno simulation.</div>
   </div>
   <div className="flex flex-col gap-4">
    <TorqueChart kind={kind} displacement={displacement} rpm={v.rpm}/>
    <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-3"><Metric label="Engine temperature" value={v.engineTemperature} unit="°C" icon={Thermometer}/><Metric label="Engine load" value={load} unit="%" icon={Activity}/><Metric label="Estimated torque" value={running?torque:0} unit="Nm" icon={Gauge}/><Metric label="Estimated output" value={running?power:0} unit={powerUnit} icon={Zap}/></div>
   </div>
  </div>
  <div className="panel panel-pad"><div className="section-title">How this model behaves</div><div className="grid md:grid-cols-3 gap-4 mt-4 text-[10px] leading-5 text-[#737A80]"><div><b className="text-[#343A3C] block mb-1">01 · Throttle response</b>Throttle and engine load influence the target RPM in this simplified demonstration.</div><div><b className="text-[#343A3C] block mb-1">02 · Torque estimate</b>Torque is calculated from an illustrative engine-type curve and selected displacement.</div><div><b className="text-[#343A3C] block mb-1">03 · Power estimate</b>Power is derived from estimated torque and RPM. Values are educational only.</div></div></div>
  <p className="text-[9px] text-[#999D98]">SIMULATION ONLY · No engine ECU, dynamometer, fuel system or physical vehicle is connected. Do not use these estimates for vehicle design, tuning or safety decisions.</p>
 </div>;
}
