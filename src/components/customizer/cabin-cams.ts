/**
 * Phase 26 camera positions in car-local coordinates (+X forward, +Y up, +Z right),
 * derived from each body style. Three-free so the page and console can list them.
 */
import type { BodySpec } from "@/components/customizer/body-specs";

export type CamMode = "chase" | "driver" | "passenger" | "rear" | "dash" | "hood" | "wheel" | "top" | "reverse";
export const DRIVE_CAMS: CamMode[] = ["chase", "driver", "passenger", "rear", "dash", "hood", "wheel", "top"];
/** Cameras offered in the studio's CABIN view. */
export type CabinCam = "driver" | "passenger" | "rear" | "dash";
export const CABIN_CAMS: CabinCam[] = ["driver", "passenger", "rear", "dash"];
export const CAM_LABEL: Record<CamMode, string> = {
  chase: "Chase", driver: "Driver", passenger: "Passenger", rear: "Rear seat", dash: "Dash cam", hood: "Bonnet cam", wheel: "Wheel cam", top: "Top", reverse: "Reverse camera",
};

type V3 = [number, number, number];

function interp(curve: [number, number][], x: number) {
  if (x <= curve[0][0]) return curve[0][1];
  for (let i = 0; i < curve.length - 1; i++) {
    const [x0, y0] = curve[i], [x1, y1] = curve[i + 1];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return curve[curve.length - 1][1];
}

/** Eye and look-at point for a camera, in car-local metres; null for the chase camera. */
export function camLocal(spec: BodySpec, mode: CamMode): { eye: V3; look: V3 } | null {
  const { frontX, seatY, rows, dashX } = spec.interior;
  /** Head height, kept clear of the roof lining (low coupé roofs). */
  const under = (x: number, y: number) => Math.min(y, interp(spec.roof, x) - 0.16);
  const eyeY = under(frontX - 0.2, seatY + 0.77);
  switch (mode) {
    case "driver": return { eye: [frontX - 0.2, eyeY, 0.38], look: [frontX + 9.8, eyeY - 0.55, 0.38] };
    case "passenger": return { eye: [frontX - 0.2, eyeY, -0.38], look: [frontX + 9.8, eyeY - 0.6, -0.1] };
    case "rear": {
      const rx = (rows[0] ?? frontX - 0.9) + 0.05;
      const y = under(rx, seatY + 0.8);
      return { eye: [rx, y, 0], look: [rx + 10, y - 0.55, 0] };
    }
    case "dash": return { eye: [dashX - 0.1, seatY + 0.66, 0.02], look: [dashX + 10, seatY + 0.2, 0.02] };
    case "hood": {
      const hx = spec.cowlX + 0.3;
      const y = interp(spec.roof, hx) + 0.2;
      return { eye: [hx, y, 0], look: [hx + 12, y - 0.55, 0] };
    }
    case "wheel": return { eye: [spec.axleF - 0.75, spec.wheelR + 0.18, spec.trackZ + 0.42], look: [spec.axleF + 8, spec.wheelR * 0.6, spec.trackZ + 0.1] };
    case "top": return { eye: [-1.5, 13, 0], look: [3, 0, 0] };
    // Reversing camera above the rear plate, looking back and down.
    case "reverse": return { eye: [-spec.half + 0.02, spec.lamps.tailBarY - 0.04, 0], look: [-spec.half - 6, 0, 0] };
    default: return null;
  }
}
