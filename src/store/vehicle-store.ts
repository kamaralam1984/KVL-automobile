"use client";
import { create } from "zustand";

export type Gear = "P" | "R" | "N" | "D";
export type VehicleState = {
  speed: number; rpm: number; fuelLevel: number; engineTemperature: number;
  gear: Gear; throttle: number; brake: number; steering: number; ignition: boolean; engineRunning: boolean;
};
type VehicleStore = VehicleState & {
  setValue: <K extends keyof VehicleState>(key: K, value: VehicleState[K]) => void;
  reset: () => void;
};
export const initialVehicleState: VehicleState = {
  speed: 68, rpm: 2140, fuelLevel: 72, engineTemperature: 91,
  gear: "D", throttle: 24, brake: 0, steering: 0, ignition: true, engineRunning: true,
};
export const useVehicleStore = create<VehicleStore>((set) => ({
  ...initialVehicleState,
  setValue: (key, value) => set({ [key]: value } as Pick<VehicleState, typeof key>),
  reset: () => set(initialVehicleState),
}));
