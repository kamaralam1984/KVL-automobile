"use client";

import { AlertTriangle } from "lucide-react";
import { useVehicleStore } from "@/store/vehicle-store";
import { InstrumentGauge } from "@/components/dashboard/instrument-gauge";
import { Led, Plate } from "@/components/hardware/panel-parts";
import { AnalogMeter, LcdReadout } from "@/components/hardware/meters";
import { GearSelector, IgnitionControl } from "@/components/hardware/vehicle-hardware";

/** Demo thresholds only — these are not vehicle diagnostics. */
const FUEL_LOW = 15;
const TEMP_HIGH = 110;
const RPM_REDLINE = 6500;

export function DigitalInstrumentCluster() {
  const v = useVehicleStore();
  const tempWarning = v.engineTemperature >= TEMP_HIGH;
  const fuelWarning = v.fuelLevel <= FUEL_LOW;
  const overRev = v.rpm >= RPM_REDLINE;

  return (
    <div className="space-y-5">
      <Plate
        code="CLU-02"
        title="Instrument cluster"
        status={
          <div className="flex flex-wrap gap-4">
            <Led color="green" on={v.ignition} label={v.ignition ? "IGNITION ON" : "IGNITION OFF"} />
            <Led color="amber" on blink label="DEMO DATA" />
          </div>
        }
      >
        <div className="instrument !p-5 md:!p-7">
          <div className="relative z-10 grid items-center gap-6 lg:grid-cols-[1fr_auto_1fr]">
            <InstrumentGauge label="Vehicle speed" value={v.speed} max={240} majorStep={20} unit="km/h" size={300} />

            <div className="flex flex-col items-center gap-4 lg:w-44">
              <div className="w-full rounded-lg border border-white/10 bg-black/30 p-3">
                <div className="mb-2 text-center font-mono text-[9px] tracking-[.2em] text-[#7F8986]">TELLTALES</div>
                <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">
                  <li><Led color="amber" on={fuelWarning} label="LOW FUEL" labelClassName="font-mono text-[10px] tracking-[.08em] text-[#C9CFCC]" /></li>
                  <li><Led color="red" on={tempWarning} blink label="COOLANT TEMP" labelClassName="font-mono text-[10px] tracking-[.08em] text-[#C9CFCC]" /></li>
                  <li><Led color="red" on={overRev} blink label="OVER-REV" labelClassName="font-mono text-[10px] tracking-[.08em] text-[#C9CFCC]" /></li>
                  <li><Led color="red" on={v.brake > 0} label="BRAKE" labelClassName="font-mono text-[10px] tracking-[.08em] text-[#C9CFCC]" /></li>
                </ul>
              </div>
              <div className="w-full">
                <LcdReadout label="Gear" value={v.gear} tone="green" digits={1} size={40} />
              </div>
              <div className="w-full">
                <LcdReadout label="Throttle" value={v.throttle} unit="%" tone="amber" digits={3} size={20} />
              </div>
            </div>

            <InstrumentGauge label="Engine speed" value={v.rpm} max={8000} majorStep={1000} numberDivisor={1000} redline={RPM_REDLINE} unit="RPM" size={300} />
          </div>
        </div>

        <div className="mt-7 grid items-end gap-8 md:grid-cols-2 xl:grid-cols-[auto_auto_1fr_auto]">
          <AnalogMeter label="Fuel level" value={v.fuelLevel} max={100} majorStep={25} unit="%" lowRed redTo={FUEL_LOW} width={210} caption={fuelWarning ? "Below demo threshold" : undefined} />
          <AnalogMeter label="Engine temperature" value={v.engineTemperature} min={40} max={130} majorStep={30} unit="°C" redFrom={TEMP_HIGH} width={210} caption={tempWarning ? "Above demo threshold" : undefined} />
          <div className="flex flex-col items-center gap-3 md:col-span-2 xl:col-span-1">
            <GearSelector />
            <span className="control-label">Transmission</span>
          </div>
          <div className="md:col-span-2 xl:col-span-1 flex justify-center"><IgnitionControl /></div>
        </div>

        {(tempWarning || fuelWarning || overRev) && (
          <div role="status" className="mt-6 flex items-start gap-2 rounded-lg border border-[#C18B54]/40 bg-[#F7EFE3] p-3 text-[#7A5530]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
            <div className="text-[12px] leading-5">
              {[
                fuelWarning ? "Fuel level is low in this simulation." : null,
                tempWarning ? "Engine temperature is above the demo limit." : null,
                overRev ? "Engine speed is in the red zone." : null,
              ].filter(Boolean).join(" ")}{" "}
              These are demo thresholds, not vehicle diagnostics.
            </div>
          </div>
        )}
      </Plate>
    </div>
  );
}
