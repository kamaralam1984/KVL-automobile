"use client";

import { initialVehicleState, useVehicleStore } from "@/store/vehicle-store";
import { MetalKnob } from "@/components/hardware/metal-knob";
import { Led, Plate, ToggleSwitch } from "@/components/hardware/panel-parts";
import { GearSelector } from "@/components/hardware/vehicle-hardware";
import { RangeControl } from "@/components/controls/range-control";

/** Main control deck: knobs for driver inputs, faders for vehicle readings, toggles and gear keys. */
export function VehicleControls() {
  const v = useVehicleStore();
  return (
    <Plate
      code="CTL-01"
      title="Precision control deck"
      status={<Led color="green" on label="LOCAL CONTROL · DEMO STATE" />}
    >
      <div className="grid grid-cols-1 justify-items-center gap-8 py-2 sm:grid-cols-3">
        <MetalKnob label="Throttle" value={v.throttle} min={0} max={100} unit="%" variant="steel" scale="leds" defaultValue={0}
          onChange={(n) => v.setValue("throttle", n)} size={150} />
        <MetalKnob label="Steering" value={v.steering} min={-100} max={100} unit="°" variant="black" scale="numbers" defaultValue={0}
          onChange={(n) => v.setValue("steering", n)} size={150} />
        <MetalKnob label="Brake" value={v.brake} min={0} max={100} unit="%" variant="steel" scale="leds" redline={80} defaultValue={0}
          onChange={(n) => v.setValue("brake", n)} size={150} />
      </div>
      <p className="mt-4 text-center text-[11px] text-[#80858A]">Drag up/down · Shift for fine control · arrow keys when focused · double-click to centre</p>

      <div className="divider !my-7" />

      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        <div className="space-y-6">
          <RangeControl label="Vehicle speed" value={v.speed} min={0} max={240} unit=" km/h" onChange={(n) => v.setValue("speed", n)} />
          <RangeControl label="Engine RPM" value={v.rpm} min={0} max={8000} unit=" RPM" onChange={(n) => v.setValue("rpm", n)} />
          <RangeControl label="Fuel level" value={v.fuelLevel} min={0} max={100} unit="%" onChange={(n) => v.setValue("fuelLevel", n)} />
          <RangeControl label="Engine temperature" value={v.engineTemperature} min={40} max={130} unit=" °C" onChange={(n) => v.setValue("engineTemperature", n)} />
        </div>
        <div className="flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-around gap-6">
            <ToggleSwitch label="Ignition" checked={v.ignition} onChange={(n) => v.setValue("ignition", n)} led="green" />
            <ToggleSwitch label="Engine" checked={v.engineRunning} onChange={(n) => { v.setValue("engineRunning", n); if (!n) v.setValue("rpm", 0); }} led="green" onLabel="RUN" offLabel="STOP" />
          </div>
          <div className="flex flex-col items-center gap-3">
            <GearSelector tone="light" />
            <span className="control-label">Transmission</span>
          </div>
          <div className="text-center text-[11px] text-[#80858A]">
            Baseline: {initialVehicleState.speed} km/h · {initialVehicleState.rpm} RPM · gear {initialVehicleState.gear}
          </div>
        </div>
      </div>
    </Plate>
  );
}
