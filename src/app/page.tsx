"use client";

import Link from "next/link";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { VehicleOverview } from "@/components/dashboard/vehicle-overview";
import { VehicleControls } from "@/components/dashboard/vehicle-controls";
import { Led, Plate } from "@/components/hardware/panel-parts";
import { AnalogMeter } from "@/components/hardware/meters";
import { IgnitionControl, VehicleLinkPort } from "@/components/hardware/vehicle-hardware";
import { useVehicleStore } from "@/store/vehicle-store";

const MODULES = [
  ["Digital dashboard", "/dashboard", "Instrument cluster and telltales"],
  ["Peripheral bench", "/knob-playground", "Every knob, switch and meter"],
  ["Engine studio", "/engine", "Throttle, torque and power model"],
  ["3D customizer", "/customizer", "Configure paint, wheels and trim"],
] as const;

export default function Home() {
  const v = useVehicleStore();
  return (
    <>
      <PageHeading
        eyebrow="Studio overview / 01"
        title="A more considered drive."
        description="A precision workspace for understanding, configuring and exploring a vehicle. Every reading here is simulated in your browser."
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Led color="amber" on label="LOCAL DEMO · SHARED VEHICLE STATE" />
        <button className="btn" onClick={v.reset}><RotateCcw size={13} aria-hidden /> Reset controls</button>
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
        <Plate code="HU-01" title="Head unit" screws>
          <VehicleOverview />
        </Plate>
        <Plate code="PWR-01" title="Power & link">
          <div className="flex flex-col items-center gap-6">
            <IgnitionControl />
            <div className="w-full border-t border-[#D3D2CC] pt-5"><VehicleLinkPort /></div>
          </div>
        </Plate>
      </div>

      <Plate code="MTR-01" title="Panel meters" className="mb-5">
        <div className="flex flex-wrap justify-around gap-8">
          <AnalogMeter label="Fuel level" value={v.fuelLevel} max={100} majorStep={25} unit="%" lowRed redTo={15} width={200} />
          <AnalogMeter label="Engine temperature" value={v.engineTemperature} min={40} max={130} majorStep={30} unit="°C" redFrom={110} width={200} />
          <AnalogMeter label="Throttle" value={v.throttle} max={100} majorStep={25} unit="%" width={200} />
          <AnalogMeter label="Brake pressure" value={v.brake} max={100} majorStep={25} unit="%" redFrom={80} width={200} />
        </div>
      </Plate>

      <VehicleControls />

      <nav aria-label="Studio modules" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {MODULES.map(([t, h, d]) => (
          <Link href={h} key={h} className="panel flex items-center justify-between p-4 text-inherit no-underline transition hover:border-[#A9A79F]">
            <div>
              <div className="text-[13px] font-bold">{t}</div>
              <div className="mt-1 text-[11px] text-[#737A80]">{d}</div>
            </div>
            <ArrowUpRight size={16} className="text-[#A58B62]" aria-hidden />
          </Link>
        ))}
      </nav>
      <p className="mt-6 text-[11px] text-[#80858A]">All readings are simulated local demo values. No vehicle, OBD port or ECU is connected.</p>
    </>
  );
}
