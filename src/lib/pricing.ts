/**
 * Illustrative demo price for a KVL configuration (not a market quote). Shared by the
 * customizer summary, the compare view and the spec sheet so they always agree.
 */
import { BODY_SPECS, type BodyStyleId } from "@/components/customizer/body-specs";
import { paints, type PackageName, type Paint, type RimFinish, type Trim, type Wheel } from "@/components/customizer/options";

export type PricedConfig = { model: BodyStyleId; paint: Paint; rim: RimFinish; wheel: Wheel; trim: Trim; packageName: PackageName };

export function estimatePrice(c: PricedConfig) {
  const preset = paints.findIndex((p) => p.hex === c.paint.hex && p.finish === c.paint.finish);
  return BODY_SPECS[c.model].basePrice
    + (preset < 0 ? 65000 : preset * 18500)
    + (c.rim === "Silver" ? 0 : 22000)
    + (c.wheel === "Sport" ? 42000 : c.wheel === "Classic" ? 12000 : 0)
    + (c.trim === "Ivory" ? 18000 : c.trim === "Saddle" ? 28000 : 0)
    + (c.packageName === "Performance" ? 125000 : c.packageName === "Luxury" ? 95000 : 0);
}

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
