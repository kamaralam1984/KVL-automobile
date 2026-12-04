/** Customizer options shared by the 3D scene, the SVG fallback and the page. */
export type View = "Side" | "Front" | "Rear" | "Top" | "Cabin";
export type StudioEnv = "Studio" | "Showroom" | "Dusk" | "Night" | "City" | "Garage" | "Desert" | "Track";
export const STUDIO_ENVS: StudioEnv[] = ["Studio", "Showroom", "Dusk", "Night", "City", "Garage", "Desert", "Track"];
/** Outdoor scenes follow the time-of-day knob. */
export const OUTDOOR_ENVS: StudioEnv[] = ["City", "Desert", "Track"];
export type Quality = "Auto" | "Low" | "Medium" | "High" | "Ultra";
export type RenderQuality = Exclude<Quality, "Auto">;
export const QUALITIES: Quality[] = ["Auto", "Low", "Medium", "High", "Ultra"];
export type CinematicShot = "Orbit reveal" | "Low sweep" | "Detail pass" | "Top drop";
export const CINEMATIC_SHOTS: CinematicShot[] = ["Orbit reveal", "Low sweep", "Detail pass", "Top drop"];
export type PackageName = "Touring" | "Luxury" | "Performance";
export type Wheel = "Aero" | "Sport" | "Classic";
export type Trim = "Charcoal" | "Ivory" | "Saddle";
export type Finish = "Solid" | "Metallic" | "Pearl" | "Matte" | "Satin";
export const FINISHES: Finish[] = ["Solid", "Metallic", "Pearl", "Satin", "Matte"];
export type RimFinish = "Silver" | "Black" | "Bronze";
export type Paint = { name: string; hex: string; finish: Finish };


export const paints: Paint[] = [
  { name: "Porcelain White", hex: "#E9E8E1", finish: "Solid" },
  { name: "Graphite Grey", hex: "#62696D", finish: "Metallic" },
  { name: "Midnight Blue", hex: "#263C52", finish: "Metallic" },
  { name: "Forest Green", hex: "#40584C", finish: "Metallic" },
  { name: "Champagne Silver", hex: "#B8B5A9", finish: "Metallic" },
  { name: "Carmine Red", hex: "#873F3D", finish: "Pearl" },
  { name: "Obsidian Black", hex: "#25292B", finish: "Metallic" },
  { name: "Sandstone", hex: "#B6A18A", finish: "Solid" },
];
