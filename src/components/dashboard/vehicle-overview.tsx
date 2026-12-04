"use client";
import { useVehicleStore } from "@/store/vehicle-store";
import { Led } from "@/components/hardware/panel-parts";
import { LcdReadout } from "@/components/hardware/meters";

/** Head-unit style telemetry window: recessed display inside a metal bezel. */
export function VehicleOverview() {
  const v = useVehicleStore();
  return (
    <div className="instrument flex min-h-[250px] flex-col justify-between gap-6 !p-6">
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] tracking-[.2em] text-[#C5C4BC]">VEHICLE TELEMETRY</div>
          <div className="mt-1 text-[11px] text-[#8F9997]">Simulated in this browser · no vehicle connected</div>
        </div>
        <Led color="amber" on blink label="SIMULATED" labelClassName="font-mono text-[10px] tracking-[.12em] text-[#E7D9BC]" />
      </div>
      <div className="relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <LcdReadout label="Speed" value={v.speed} unit="km/h" tone="ice" digits={3} size={38} />
        <LcdReadout label="Engine" value={v.rpm} unit="RPM" tone="amber" digits={4} size={30} />
        <LcdReadout label="Gear" value={v.gear} tone="green" digits={1} size={38} />
      </div>
      <div className="relative z-10">
        <div className="mb-1.5 flex justify-between font-mono text-[9px] tracking-[.14em] text-[#8F9997]"><span>THROTTLE</span><span>{v.throttle}%</span></div>
        <div className="flex gap-[3px]" aria-hidden>
          {Array.from({ length: 30 }, (_, i) => {
            const lit = (i + 1) / 30 <= v.throttle / 100;
            return <span key={i} className="h-2.5 flex-1 rounded-[1px]" style={{ background: lit ? (i > 24 ? "#E8574A" : "#E3B56B") : "#FFFFFF14", boxShadow: lit ? `0 0 5px ${i > 24 ? "#E8574A" : "#E3B56B"}` : "none" }} />;
          })}
        </div>
      </div>
    </div>
  );
}
