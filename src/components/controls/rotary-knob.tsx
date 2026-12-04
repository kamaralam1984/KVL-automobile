"use client";
import { MetalKnob, type KnobScale, type KnobVariant } from "@/components/hardware/metal-knob";

type Props = {
  label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void;
  size?: number; variant?: KnobVariant; scale?: KnobScale; defaultValue?: number; redline?: number;
};

/** Original RotaryKnob API, now rendered as a spun-metal hardware knob. */
export function RotaryKnob({ size = 132, ...props }: Props) {
  return <MetalKnob size={size} {...props} />;
}
