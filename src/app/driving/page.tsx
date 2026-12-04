"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gauge, Play, RotateCcw, Square } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { useVehicleStore, type Gear } from "@/store/vehicle-store";

type Track = "Test Circuit" | "City Loop" | "Open Road";

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function RoadScene({ steering, speed, track }: { steering: number; speed: number; track: Track }) {
  const laneOffset = steering * 0.48;
  return <div className="relative h-[300px] overflow-hidden rounded-2xl border border-[#DCDDD8]" style={{background:track==="City Loop"?"linear-gradient(#DDE4E2 0%,#E9E8E1 48%,#C5C9C2 49%,#858D88 100%)":track==="Open Road"?"linear-gradient(#DDE7E9 0%,#F1F0E9 48%,#C8D0C7 49%,#7F8980 100%)":"linear-gradient(#DCE4E4 0%,#F0EFE9 48%,#BFC6C0 49%,#78827B 100%)"}}>
    <div className="absolute inset-x-0 top-[43%] h-5 bg-[#B9C0B9]/55"/>
    {track==="City Loop" && <div className="absolute inset-x-0 top-[10%] flex justify-around opacity-30">{[0,1,2,3,4].map(i=><div key={i} className="h-24 w-12 bg-[#8D9694] rounded-t-sm" />)}</div>}
    <div className="absolute left-1/2 top-[48%] h-[52%] w-[78%] -translate-x-1/2" style={{clipPath:"polygon(43% 0,57% 0,100% 100%,0 100%)",background:"#515957"}}/>
    <div className="absolute left-1/2 top-[48%] h-[52%] w-[78%] -translate-x-1/2" style={{clipPath:"polygon(49.5% 0,50.5% 0,51.5% 100%,48.5% 100%)",background:"repeating-linear-gradient(to bottom,#F4F0D9 0 18px,transparent 18px 42px)",transform:`translateY(${(speed*2)%42}px)`}}/>
    <div className="absolute left-1/2 top-[48%] h-[52%] w-[78%] -translate-x-1/2" style={{clipPath:"polygon(0 0,2% 0,17% 100%,0 100%)",background:"#D5D4C9"}}/>
    <div className="absolute left-1/2 top-[48%] h-[52%] w-[78%] -translate-x-1/2" style={{clipPath:"polygon(98% 0,100% 0,100% 100%,83% 100%)",background:"#D5D4C9"}}/>
    <div className="absolute bottom-5 left-1/2 z-10 transition-transform duration-150" style={{transform:`translateX(calc(-50% + ${laneOffset}px)) rotate(${steering*.06}deg)`}}>
      <svg viewBox="0 0 180 92" className="w-40 drop-shadow-xl" role="img" aria-label="Top-down simulated vehicle">
        <path d="M48 7 Q90 -1 132 7 L148 28 L155 72 Q90 88 25 72 L32 28Z" fill="#252C2F" stroke="#E4E3DC" strokeWidth="2"/>
        <path d="M52 16 Q90 8 128 16 L139 38 L41 38Z" fill="#9DAEAF" stroke="#D9E0DC" strokeWidth="2"/>
        <path d="M41 43 H139 L132 65 Q90 75 48 65Z" fill="#657476" stroke="#D9E0DC" strokeWidth="2"/>
        <path d="M58 44 V63 M122 44 V63" stroke="#D9E0DC" strokeWidth="2"/>
        <rect x="23" y="24" width="13" height="25" rx="4" fill="#171B1D"/><rect x="144" y="24" width="13" height="25" rx="4" fill="#171B1D"/>
        <rect x="31" y="9" width="13" height="24" rx="4" fill="#171B1D"/><rect x="136" y="9" width="13" height="24" rx="4" fill="#171B1D"/>
        <path d="M58 8 H122" stroke="#F1E7C9" strokeWidth="4" strokeLinecap="round"/>
      </svg>
    </div>
    <div className="absolute left-4 top-4 rounded-full bg-white/80 px-3 py-1.5 text-[9px] tracking-[.13em] text-[#5F6867]">SIMULATED ROAD · {track.toUpperCase()}</div>
    <div className="absolute right-4 top-4 rounded-full bg-white/80 px-3 py-1.5 text-[9px] text-[#5F6867]">STEERING {steering>0?"+":""}{steering}°</div>
    <div className="absolute bottom-4 left-4 text-[9px] text-white/80 tracking-widest">KVL MOTION LAB</div>
  </div>;
}

export default function DrivingPage() {
  const vehicle = useVehicleStore();
  const [running, setRunning] = useState(false);
  const [track, setTrack] = useState<Track>("Test Circuit");
  const [distance, setDistance] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [maxSpeed, setMaxSpeed] = useState(0);
  // Start from the shared vehicle state so this page agrees with the dashboard and knob bench.
  const [throttle, setThrottle] = useState(() => useVehicleStore.getState().throttle);
  const [brake, setBrake] = useState(() => useVehicleStore.getState().brake);
  const [steering, setSteering] = useState(() => useVehicleStore.getState().steering);
  const [gear, setGear] = useState<Gear>(() => useVehicleStore.getState().gear);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const vehicle = useVehicleStore.getState();
      setElapsed(v => v + 0.1);
      setDistance(v => v + vehicle.speed / 36000);
      const target = gear === "P" || gear === "N" ? 0 : gear === "R" ? Math.min(25, throttle * .25) : throttle * (track === "Open Road" ? 1.65 : 1.35);
      const next = clamp(vehicle.speed + (target - vehicle.speed) * .045 - brake * .035, 0, 220);
      const rpm = gear === "P" || gear === "N" ? 750 : clamp(800 + next * 42 + throttle * 18, 750, 7200);
      vehicle.setValue("speed", Math.round(next));
      vehicle.setValue("rpm", Math.round(rpm));
      vehicle.setValue("gear", gear);
      vehicle.setValue("throttle", throttle);
      vehicle.setValue("brake", brake);
      vehicle.setValue("steering", steering);
      setMaxSpeed(m => Math.max(m, next));
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, gear, throttle, brake, steering, track]);

  useEffect(() => {
    // Leave keys alone while a slider, dropdown or text field has focus (they use arrows natively).
    // Buttons are fine: Space is captured below so it brakes instead of re-pressing the focused button.
    const inControl = (e: KeyboardEvent) => e.target instanceof HTMLElement && !!e.target.closest("input, select, textarea, [contenteditable]");
    const onKey = (e: KeyboardEvent) => {
      if (inControl(e)) return;
      if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
      if (e.key === "ArrowUp") setThrottle(100);
      if (e.key === "ArrowDown" || e.key === " ") setBrake(100);
      if (e.key === "ArrowLeft") setSteering(v => clamp(v - 8,-100,100));
      if (e.key === "ArrowRight") setSteering(v => clamp(v + 8,-100,100));
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === " " && !inControl(e)) e.preventDefault();
      // Always release on key-up, even inside a control, so pedals never stick.
      if (e.key === "ArrowUp") setThrottle(0);
      if (e.key === "ArrowDown" || e.key === " ") setBrake(0);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onUp); };
  }, []);

  const reset = () => {
    setRunning(false); setThrottle(0); setBrake(0); setSteering(0); setGear("D");
    setDistance(0); setElapsed(0); setMaxSpeed(0);
    vehicle.setValue("speed",0); vehicle.setValue("rpm",750); vehicle.setValue("gear","D");
    vehicle.setValue("throttle",0); vehicle.setValue("brake",0); vehicle.setValue("steering",0);
  };
  const timeLabel = `${Math.floor(elapsed/60).toString().padStart(2,"0")}:${Math.floor(elapsed%60).toString().padStart(2,"0")}`;
  const rpmPercent = clamp(vehicle.rpm/7200*100,0,100);
  const status = gear==="P" ? "PARKED" : gear==="N" ? "NEUTRAL" : running ? "IN MOTION" : "PAUSED";
  const acceleration = useMemo(()=>running ? throttle-brake : 0,[throttle,brake,running]);

  return <>
    <PageHeading eyebrow="MOTION LAB / 07" title="Driving Simulator" description="An interactive desktop driving sandbox with steering, throttle, braking, gear selection and a simplified vehicle response model."/>
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div className="flex items-center gap-2 text-[10px] tracking-[.15em] text-[#737A80]"><span className={`h-2 w-2 rounded-full ${running?"bg-[#71947C]":"bg-[#A58B62]"}`}/>{running?"SIMULATION RUNNING":"SIMULATION PAUSED"} <span className="rounded-full border border-[#DCDDD8] px-2 py-1">LOCAL MODEL</span></div>
      <div className="flex gap-2"><button className="btn" onClick={reset}><RotateCcw size={13}/> Reset run</button><button className="btn btn-primary" onClick={()=>setRunning(v=>!v)}>{running?<><Square size={13}/> Pause</>:<><Play size={13}/> Start drive</>}</button></div>
    </div>

    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,.75fr)] gap-5">
      <section className="panel panel-pad">
        <div className="flex items-center justify-between mb-4"><div><div className="section-title">Road view</div><div className="text-[10px] text-[#929791] mt-1">Top-down concept vehicle · simplified lane scene</div></div><select aria-label="Road scene" className="rounded-lg border border-[#DCDDD8] bg-white px-3 py-2 text-[10px]" value={track} onChange={e=>setTrack(e.target.value as Track)}><option>Test Circuit</option><option>City Loop</option><option>Open Road</option></select></div>
        <RoadScene steering={steering} speed={vehicle.speed} track={track}/>
        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="rounded-xl bg-[#F7F7F3] p-3"><div className="kicker">SPEED</div><div className="metric text-2xl mt-1">{vehicle.speed}<span className="text-[10px] text-[#8A8F8D] ml-1">km/h</span></div></div>
          <div className="rounded-xl bg-[#F7F7F3] p-3"><div className="kicker">ENGINE RPM</div><div className="metric text-2xl mt-1">{vehicle.rpm}</div></div>
          <div className="rounded-xl bg-[#F7F7F3] p-3"><div className="kicker">GEAR</div><div className="metric text-2xl mt-1">{gear}</div></div>
        </div>
      </section>

      <aside className="space-y-4">
        <section className="panel panel-pad">
          <div className="flex items-center gap-2 section-title"><Gauge size={17} className="text-[#A58B62]"/> Instrument readout</div>
          <div className="mt-5 rounded-2xl bg-[#22292C] text-[#F3F0E8] p-5">
            <div className="flex items-end justify-between"><div><div className="text-[9px] tracking-[.17em] text-white/50">VEHICLE SPEED</div><div className="metric text-5xl mt-2">{vehicle.speed}</div><div className="text-[10px] text-white/50">km/h</div></div><div className="text-right"><div className="text-[9px] text-white/50">STATUS</div><div className="text-xs mt-2">{status}</div></div></div>
            <div className="mt-6"><div className="flex justify-between text-[9px] text-white/50 mb-2"><span>ENGINE RPM</span><span>{vehicle.rpm} / 7200</span></div><div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-[#B9A17A] transition-all" style={{width:`${rpmPercent}%`}}/></div></div>
            <div className="grid grid-cols-4 gap-2 mt-5">{(["P","R","N","D"] as Gear[]).map(g=><button key={g} aria-pressed={gear===g} aria-label={`Gear ${g}`} onClick={()=>{setGear(g);useVehicleStore.getState().setValue("gear",g);}} className={`rounded-lg py-2 text-xs font-mono ${gear===g?"bg-[#B9A17A] text-[#20252A]":"bg-white/10 text-white/70"}`}>{g}</button>)}</div>
          </div>
        </section>
        <section className="panel panel-pad">
          <div className="flex items-center justify-between"><div className="section-title">Run telemetry</div><Activity size={17} className="text-[#A58B62]"/></div>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div><div className="kicker">ELAPSED</div><div className="metric text-xl mt-1">{timeLabel}</div></div>
            <div><div className="kicker">DISTANCE</div><div className="metric text-xl mt-1">{distance.toFixed(2)} <span className="text-[10px]">km</span></div></div>
            <div><div className="kicker">TOP SPEED</div><div className="metric text-xl mt-1">{Math.round(maxSpeed)} <span className="text-[10px]">km/h</span></div></div>
            <div><div className="kicker" title="Throttle minus brake">NET PEDAL</div><div className="metric text-xl mt-1">{acceleration > 0 ? "+" : ""}{acceleration} <span className="text-[10px]">%</span></div></div>
          </div>
        </section>
      </aside>
    </div>

    <section className="panel panel-pad mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="section-title">Driver control deck</div><div className="text-[10px] text-[#929791] mt-1">Keyboard: ↑ throttle · ↓ / Space brake · ← → steering</div></div><span className="kicker">KEYBOARD + TOUCH</span></div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">
        <div><div className="flex justify-between mb-2"><span className="control-label">Throttle</span><span className="metric text-sm">{throttle}%</span></div><input aria-label="Throttle" className="range" type="range" min="0" max="100" value={throttle} onChange={e=>setThrottle(Number(e.target.value))}/><div className="flex justify-between mt-3"><button className="btn" onPointerDown={()=>setThrottle(100)} onPointerUp={()=>setThrottle(0)} onPointerLeave={()=>setThrottle(0)} onPointerCancel={()=>setThrottle(0)}><ArrowUp size={13}/> Press throttle</button><button className="btn" onClick={()=>setThrottle(0)}>Release</button></div></div>
        <div><div className="flex justify-between mb-2"><span className="control-label">Brake</span><span className="metric text-sm">{brake}%</span></div><input aria-label="Brake" className="range" type="range" min="0" max="100" value={brake} onChange={e=>setBrake(Number(e.target.value))}/><div className="flex justify-between mt-3"><button className="btn" onPointerDown={()=>setBrake(100)} onPointerUp={()=>setBrake(0)} onPointerLeave={()=>setBrake(0)} onPointerCancel={()=>setBrake(0)}><ArrowDown size={13}/> Press brake</button><button className="btn" onClick={()=>setBrake(0)}>Release</button></div></div>
        <div><div className="flex justify-between mb-2"><span className="control-label">Steering</span><span className="metric text-sm">{steering}°</span></div><input aria-label="Steering" className="range" type="range" min="-100" max="100" value={steering} onChange={e=>setSteering(Number(e.target.value))}/><div className="flex justify-between mt-3"><button className="btn" onClick={()=>setSteering(v=>clamp(v-10,-100,100))}><ArrowLeft size={13}/> Left</button><button className="btn" onClick={()=>setSteering(0)}>Centre</button><button className="btn" onClick={()=>setSteering(v=>clamp(v+10,-100,100))}><ArrowRight size={13}/> Right</button></div></div>
      </div>
    </section>

    <p className="text-[10px] leading-5 text-[#969A95] mt-5">Research/demo simulator only. This is a simplified kinematic response model, not validated vehicle dynamics, tyre physics or a road-accurate simulator. The road scene is illustrative and does not model collisions, traffic rules, hazards or real geography. No steering wheel, pedals, OBD, ECU or physical vehicle is connected. Do not use for driver training or real-world safety decisions.</p>
  </>;
}
