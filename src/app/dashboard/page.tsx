"use client";
import { RotateCcw } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { DigitalInstrumentCluster } from "@/components/dashboard/digital-instrument-cluster";
import { VehicleControls } from "@/components/dashboard/vehicle-controls";
import { useVehicleStore } from "@/store/vehicle-store";

export default function Dashboard() {
  const reset = useVehicleStore((s) => s.reset);
  return (
    <>
      <PageHeading eyebrow="Instruments / 02" title="Digital instrument cluster" description="A cockpit view for speed, engine response and vehicle status. All readings are local simulation values." />
      <div className="mb-4 flex justify-end"><button className="btn" onClick={reset}><RotateCcw size={13} aria-hidden /> Reset simulation</button></div>
      <DigitalInstrumentCluster />
      <div className="mt-6"><VehicleControls /></div>
      <p className="mt-5 text-[11px] text-[#80858A]">Simulation only. No OBD connection, real vehicle telemetry, ECU access or vehicle control is implemented.</p>
    </>
  );
}
