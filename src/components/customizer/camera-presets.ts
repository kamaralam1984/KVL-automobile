/**
 * Camera presets and command types shared by the page, the console and the 3D rig.
 * Kept free of three.js so importing them does not pull the 3D bundle into the page.
 */
import type { View } from "@/components/customizer/options";

export type CameraCommand = {
  /** A preset to jump to, or null to apply the numeric orbit values below. */
  view: View | null;
  azimuth: number; // degrees, 0 = right side, 90 = front
  elevation: number; // degrees above the horizon
  distance: number; // metres
  seq: number;
};

export type CameraReading = { azimuth: number; elevation: number; distance: number };

export const VIEW_PRESETS: Record<Exclude<View, "Cabin">, CameraReading> = {
  Side: { azimuth: 8, elevation: 10, distance: 7.4 },
  Front: { azimuth: 62, elevation: 9, distance: 7.0 },
  Rear: { azimuth: -128, elevation: 12, distance: 7.2 },
  Top: { azimuth: 0, elevation: 84, distance: 9.4 },
};
