"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { MetalKnob } from "@/components/hardware/metal-knob";
import { EStopButton, Led, Plate, PushKey, ToggleSwitch } from "@/components/hardware/panel-parts";
import { AnalogMeter, LcdReadout } from "@/components/hardware/meters";
import { GearSelector, IgnitionControl, VehicleLinkPort } from "@/components/hardware/vehicle-hardware";
import { RangeControl } from "@/components/controls/range-control";
import { useVehicleStore } from "@/store/vehicle-store";

export default function PeripheralBench() {
  const v = useVehicleStore();
  const [holding, setHolding] = useState(false);
  const [stopped, setStopped] = useState(false);

  const emergencyStop = () => {
    v.setValue("throttle", 0);
    v.setValue("brake", 100);
    v.setValue("speed", 0);
    v.setValue("engineRunning", false);
    v.setValue("rpm", 0);
    v.setValue("gear", "P");
    setStopped(true);
  };

  return (
    <>
      <PageHeading
        eyebrow="Control lab / 03"
        title="Peripheral bench"
        description="Every hardware control in the studio, wired to one shared simulated vehicle state. Turn, flip, press and watch the meters respond."
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Led color="amber" on label="BENCH MODE · SIMULATED SIGNALS" />
        <button className="btn" onClick={() => { v.reset(); setStopped(false); }}><RotateCcw size={13} aria-hidden /> Reset to baseline</button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_.7fr]">
        <Plate code="KNB-01" title="Rotary encoders" status={<span className="text-[11px] text-[#80858A]">Three finishes · three scale styles</span>}>
          <div className="grid grid-cols-2 justify-items-center gap-x-6 gap-y-9 md:grid-cols-4">
            <MetalKnob label="Throttle" value={v.throttle} min={0} max={100} unit="%" variant="steel" scale="ticks" defaultValue={0} onChange={(n) => v.setValue("throttle", n)} />
            <MetalKnob label="Steering" value={v.steering} min={-100} max={100} unit="°" variant="black" scale="numbers" defaultValue={0} onChange={(n) => v.setValue("steering", n)} />
            <MetalKnob label="Fuel level" value={v.fuelLevel} min={0} max={100} unit="%" variant="brass" scale="leds" defaultValue={72} onChange={(n) => v.setValue("fuelLevel", n)} />
            <MetalKnob label="Coolant temp." value={v.engineTemperature} min={40} max={130} unit="°C" variant="steel" scale="numbers" redline={110} defaultValue={91} onChange={(n) => v.setValue("engineTemperature", n)} />
          </div>
        </Plate>

        <Plate code="PWR-01" title="Ignition & link">
          <div className="flex flex-col items-center gap-6">
            <IgnitionControl />
            <div className="w-full border-t border-[#D3D2CC] pt-5"><VehicleLinkPort /></div>
          </div>
        </Plate>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Plate code="SW-02" title="Switch bank">
          <div className="flex flex-wrap items-start justify-around gap-8">
            <ToggleSwitch label="Ignition" checked={v.ignition} onChange={(n) => v.setValue("ignition", n)} led="green" />
            <ToggleSwitch label="Engine" checked={v.engineRunning} onChange={(n) => { v.setValue("engineRunning", n); if (!n) v.setValue("rpm", 0); }} led="green" onLabel="RUN" offLabel="STOP" />
          </div>
          <div className="divider !my-6" />
          <div className="flex flex-wrap items-end justify-around gap-8">
            <div className="flex flex-col items-center gap-3">
              <GearSelector />
              <span className="control-label">Transmission</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <PushKey
                lamp="red"
                lit={holding}
                label="Hold to brake"
                onPointerDown={() => { setHolding(true); v.setValue("brake", 100); }}
                onPointerUp={() => { if (holding) { setHolding(false); v.setValue("brake", 0); } }}
                onClick={() => undefined}
              >
                BRK
              </PushKey>
              <span className="control-label">Momentary brake</span>
            </div>
          </div>
        </Plate>

        <Plate code="ES-01" title="Simulation stop" status={<Led color="red" on={stopped} label={stopped ? "LATCHED" : "READY"} />}>
          <div className="flex flex-wrap items-center justify-around gap-6">
            <EStopButton onPress={emergencyStop} />
            <p className="m-0 max-w-[240px] text-[12px] leading-5 text-[#5F666B]">
              Cuts simulated throttle, applies full brake, stops the engine model and selects Park. It only affects this browser simulation — it does not control any real vehicle.
            </p>
          </div>
        </Plate>
      </div>

      <Plate code="MTR-02" title="Meters & displays" className="mt-5">
        <div className="grid items-end gap-8 md:grid-cols-2 xl:grid-cols-4">
          <AnalogMeter label="Vehicle speed" value={v.speed} max={240} majorStep={60} unit="km/h" width={210} />
          <AnalogMeter label="Engine speed" value={v.rpm} max={8000} majorStep={2000} unit="RPM" redFrom={6500} width={210} />
          <div className="space-y-3">
            <LcdReadout label="Steering angle" value={v.steering} unit="°" tone="ice" digits={4} />
            <LcdReadout label="Brake" value={v.brake} unit="%" tone="amber" digits={3} />
          </div>
          <div className="space-y-6">
            <RangeControl label="Vehicle speed" value={v.speed} min={0} max={240} unit=" km/h" onChange={(n) => v.setValue("speed", n)} />
            <RangeControl label="Engine RPM" value={v.rpm} min={0} max={8000} step={50} unit=" RPM" onChange={(n) => v.setValue("rpm", n)} />
          </div>
        </div>
      </Plate>

      <Plate code="DOC" title="Interaction notes" className="mt-5">
        <ul className="m-0 grid gap-x-8 gap-y-2 pl-5 text-[12px] leading-6 text-[#5F666B] md:grid-cols-2">
          <li>Knobs: drag up or down; hold Shift for fine control; double-click returns to default.</li>
          <li>Keyboard: Tab to a knob, then arrows, Page Up/Down, Home/End.</li>
          <li>Ignition key: click a position or use arrows; START springs back to ON.</li>
          <li>Mouse wheel turns a knob only while it is focused, so the page still scrolls.</li>
          <li>Every control writes to one shared simulated vehicle state.</li>
          <li>No real hardware, OBD port or vehicle is connected.</li>
        </ul>
      </Plate>
    </>
  );
}
