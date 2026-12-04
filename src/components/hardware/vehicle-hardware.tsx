"use client";

import { useState } from "react";
import { useVehicleStore, type Gear } from "@/store/vehicle-store";
import { ConnectorPort, IgnitionSwitch, Led, PushKey, type IgnitionPosition } from "@/components/hardware/panel-parts";

/**
 * Ignition key bound to the shared vehicle state.
 * OFF → ignition off, engine off · ACC → accessories only · ON → ignition on ·
 * START (momentary) → starts the simulated engine, then springs back to ON.
 */
export function IgnitionControl() {
  const ignition = useVehicleStore((s) => s.ignition);
  const engineRunning = useVehicleStore((s) => s.engineRunning);
  const setValue = useVehicleStore((s) => s.setValue);
  const [acc, setAcc] = useState(false);
  const [cranking, setCranking] = useState(false);

  const position: IgnitionPosition = cranking ? "START" : ignition ? "ON" : acc ? "ACC" : "OFF";

  const onChange = (p: IgnitionPosition) => {
    if (p === "START") return setCranking(true);
    setCranking(false);
    setAcc(p === "ACC");
    if (p === "OFF" || p === "ACC") {
      setValue("ignition", false);
      setValue("engineRunning", false);
      setValue("rpm", 0);
    }
    if (p === "ON") setValue("ignition", true);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <IgnitionSwitch
        position={position}
        onChange={onChange}
        onStart={() => {
          setValue("ignition", true);
          setValue("engineRunning", true);
          if (useVehicleStore.getState().rpm < 750) setValue("rpm", 850);
        }}
      />
      <div className="flex gap-4">
        <Led color="amber" on={position !== "OFF"} label="ACC" />
        <Led color="green" on={ignition} label="IGN" />
        <Led color="green" on={engineRunning} label="RUN" />
      </div>
    </div>
  );
}

const GEARS: { g: Gear; name: string }[] = [
  { g: "P", name: "Park" },
  { g: "R", name: "Reverse" },
  { g: "N", name: "Neutral" },
  { g: "D", name: "Drive" },
];

/** Illuminated gear-selector keys. Reverse lights red, the rest amber. */
export function GearSelector({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const gear = useVehicleStore((s) => s.gear);
  const setValue = useVehicleStore((s) => s.setValue);
  return (
    <div role="group" aria-label="Transmission (simulated)" className="flex gap-3">
      {GEARS.map(({ g, name }) => (
        <PushKey key={g} tone={tone} pressed={gear === g} lamp={g === "R" ? "red" : g === "D" ? "green" : "amber"} label={`${name}${gear === g ? " (selected)" : ""}`} onClick={() => setValue("gear", g)}>
          {g}
        </PushKey>
      ))}
    </div>
  );
}

/** Diagnostic port that truthfully reports there is no vehicle link. */
export function VehicleLinkPort() {
  return (
    <div className="flex items-center gap-4">
      <ConnectorPort pins={7} />
      <div>
        <div className="control-label">Vehicle link · OBD-II</div>
        <div className="mt-1.5"><Led color="red" on label="NOT CONNECTED" /></div>
        <div className="mt-1 text-[11px] text-[#80858A]">All readings are simulated in this browser.</div>
      </div>
    </div>
  );
}
