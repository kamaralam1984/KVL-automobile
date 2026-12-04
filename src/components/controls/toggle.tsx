"use client";
import { ToggleSwitch } from "@/components/hardware/panel-parts";

/** Labelled row with a hardware bat toggle and pilot lamp. Keeps the original Toggle API. */
export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[13px] text-[#3B4043]">{label}</span>
      <ToggleSwitch label={label} checked={checked} onChange={onChange} hideLabel led="green" />
    </div>
  );
}
