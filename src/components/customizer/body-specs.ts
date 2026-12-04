/**
 * Original KVL body styles (Phase 11). Each style is a set of side-view and plan-view
 * profiles fed to the same lofting generator, plus the positions of lamps, badges and
 * cabin furniture. All designs are original KVL concepts — none copies a production car.
 *
 * Pure data, no three.js: the page imports the list without pulling in the 3D bundle.
 * Axes: +X forward, +Y up, +Z right. Units: metres.
 */

export type BodyStyleId = "coupe" | "sedan" | "hatch" | "suv" | "pickup" | "van";

type Curve = [number, number][];

export type BodySpec = {
  id: BodyStyleId;
  name: string;
  segment: string;
  seats: number;
  /** Illustrative demo base price, INR. */
  basePrice: number;
  half: number;
  axleF: number;
  axleR: number;
  wheelR: number;
  trackZ: number;
  archR: number;
  archY: number;
  /** Opening doors per side, front first, as [rear edge x, hinge (front) edge x]. */
  doors: [number, number][];
  cowlX: number;
  headerX: number;
  backlightTopX: number;
  backlightX: number;
  quarterEndX: number;
  noseStart: number;
  tailStart: number;
  noseY: number;
  tailY: number;
  lowerP: number;
  roof: Curve;
  belt: Curve;
  floor: Curve;
  halfW: Curve;
  upperP: Curve;
  inset: Curve;
  /** Extra loft stations (sharp steps such as a pickup cab back). */
  dense?: number[];
  lamps: {
    frontBarY: number;
    headPodY: number;
    intake: [number, number];
    diffuser: [number, number];
    tailLens: [number, number];
    tailBarY: number;
    badgeFrontY: number;
    badgeRearY: number;
    mirrorX: number;
    finX: number;
    /** Deck-lid spoiler height for the Performance package, or null for none. */
    spoilerY: number | null;
    chrome: [number, number];
  };
  interior: {
    seatY: number;
    frontX: number;
    rows: number[];
    dashX: number;
    bulkheadX: number;
    parcelShelf: boolean;
  };
  /** Orbit target height for the camera. */
  targetY: number;
};

const coupe: BodySpec = {
  id: "coupe", name: "KVL-E GT", segment: "Electric grand tourer coupé", seats: 4, basePrice: 2850000,
  half: 2.38, axleF: 1.43, axleR: -1.47, wheelR: 0.355, trackZ: 0.82, archR: 0.425, archY: 0.355,
  doors: [[-0.62, 0.9]],
  cowlX: 0.97, headerX: 0.12, backlightTopX: -0.98, backlightX: -1.8, quarterEndX: -1.42,
  noseStart: 2.02, tailStart: -2.1, noseY: 0.55, tailY: 0.66, lowerP: 3.4,
  roof: [[-2.38, 0.93], [-2.2, 1.0], [-2.0, 1.045], [-1.75, 1.12], [-1.35, 1.265], [-0.95, 1.355], [-0.4, 1.4], [0.05, 1.385], [0.45, 1.24], [0.97, 0.965], [1.5, 0.875], [2.0, 0.8], [2.25, 0.74], [2.38, 0.7]],
  belt: [[-2.38, 0.76], [-2.2, 0.85], [-1.8, 0.905], [-1.0, 0.9], [0, 0.875], [0.97, 0.82], [1.6, 0.745], [2.1, 0.665], [2.38, 0.62]],
  floor: [[-2.38, 0.4], [-2.2, 0.3], [-1.9, 0.22], [-1.0, 0.175], [1.0, 0.175], [1.9, 0.2], [2.2, 0.27], [2.38, 0.34]],
  halfW: [[-2.38, 0.88], [-2.1, 0.93], [-1.5, 0.958], [-0.4, 0.938], [0.6, 0.938], [1.45, 0.958], [2.0, 0.93], [2.25, 0.89], [2.38, 0.86]],
  upperP: [[-2.38, 3.0], [-1.9, 3.0], [-1.5, 2.4], [0.5, 2.3], [1.05, 2.9], [2.38, 3.3]],
  inset: [[-2.38, 0], [-1.95, 0], [-1.6, 0.12], [0.4, 0.13], [1.05, 0.04], [1.3, 0], [2.38, 0]],
  lamps: {
    frontBarY: 0.695, headPodY: 0.635, intake: [0.29, 0.44], diffuser: [0.42, 0.56], tailLens: [0.835, 0.905], tailBarY: 0.87,
    badgeFrontY: 0.55, badgeRearY: 0.73, mirrorX: 0.8, finX: -1.35, spoilerY: 0.985, chrome: [0.85, -1.7],
  },
  interior: { seatY: 0.36, frontX: -0.3, rows: [-1.18], dashX: 0.62, bulkheadX: -1.58, parcelShelf: true },
  targetY: 0.62,
};

const sedan: BodySpec = {
  id: "sedan", name: "KVL Sedan", segment: "Four-door executive saloon", seats: 5, basePrice: 2450000,
  half: 2.45, axleF: 1.46, axleR: -1.5, wheelR: 0.35, trackZ: 0.82, archR: 0.42, archY: 0.35,
  doors: [[-0.28, 0.92], [-1.3, -0.36]],
  cowlX: 0.98, headerX: 0.22, backlightTopX: -0.86, backlightX: -1.62, quarterEndX: -1.36,
  noseStart: 2.09, tailStart: -2.17, noseY: 0.56, tailY: 0.7, lowerP: 3.4,
  roof: [[-2.45, 0.93], [-2.25, 0.99], [-1.95, 1.035], [-1.62, 1.06], [-1.3, 1.24], [-0.86, 1.41], [-0.3, 1.455], [0.22, 1.43], [0.58, 1.25], [0.98, 0.99], [1.6, 0.895], [2.1, 0.81], [2.35, 0.75], [2.45, 0.71]],
  belt: [[-2.45, 0.79], [-2.2, 0.885], [-1.6, 0.93], [-1.0, 0.92], [0, 0.9], [0.98, 0.84], [1.6, 0.765], [2.15, 0.675], [2.45, 0.63]],
  floor: [[-2.45, 0.41], [-2.25, 0.3], [-1.95, 0.22], [-1.0, 0.18], [1.0, 0.18], [1.95, 0.2], [2.25, 0.27], [2.45, 0.34]],
  halfW: [[-2.45, 0.88], [-2.15, 0.925], [-1.5, 0.95], [-0.4, 0.94], [0.6, 0.94], [1.46, 0.952], [2.05, 0.93], [2.3, 0.89], [2.45, 0.86]],
  upperP: [[-2.45, 3.0], [-1.75, 3.0], [-1.4, 2.4], [0.5, 2.3], [1.05, 2.9], [2.45, 3.3]],
  inset: [[-2.45, 0], [-1.78, 0], [-1.45, 0.12], [0.4, 0.13], [1.05, 0.04], [1.3, 0], [2.45, 0]],
  lamps: {
    frontBarY: 0.705, headPodY: 0.645, intake: [0.3, 0.45], diffuser: [0.43, 0.57], tailLens: [0.87, 0.935], tailBarY: 0.9,
    badgeFrontY: 0.56, badgeRearY: 0.77, mirrorX: 0.82, finX: -0.78, spoilerY: 0.975, chrome: [0.86, -1.42],
  },
  interior: { seatY: 0.37, frontX: -0.06, rows: [-0.98], dashX: 0.68, bulkheadX: -1.42, parcelShelf: true },
  targetY: 0.64,
};

const hatch: BodySpec = {
  id: "hatch", name: "KVL Hatch", segment: "Compact five-door hatchback", seats: 5, basePrice: 1250000,
  half: 2.05, axleF: 1.27, axleR: -1.27, wheelR: 0.34, trackZ: 0.79, archR: 0.41, archY: 0.34,
  doors: [[-0.2, 0.78], [-1.08, -0.28]],
  cowlX: 0.82, headerX: 0.1, backlightTopX: -1.72, backlightX: -2.05, quarterEndX: -1.5,
  noseStart: 1.72, tailStart: -1.92, noseY: 0.56, tailY: 0.78, lowerP: 3.4,
  roof: [[-2.05, 1.0], [-1.98, 1.2], [-1.86, 1.38], [-1.72, 1.47], [-1.3, 1.52], [-0.6, 1.535], [0.1, 1.5], [0.45, 1.3], [0.82, 1.01], [1.3, 0.91], [1.75, 0.82], [2.05, 0.71]],
  belt: [[-2.05, 0.88], [-1.85, 0.965], [-1.0, 0.95], [0, 0.92], [0.82, 0.86], [1.4, 0.77], [2.05, 0.65]],
  floor: [[-2.05, 0.43], [-1.85, 0.27], [-1.45, 0.19], [1.3, 0.19], [1.8, 0.22], [2.05, 0.34]],
  halfW: [[-2.05, 0.85], [-1.8, 0.895], [-1.27, 0.915], [0, 0.9], [1.27, 0.915], [1.8, 0.895], [2.05, 0.84]],
  upperP: [[-2.05, 2.6], [-1.6, 2.4], [0.4, 2.3], [0.9, 2.9], [2.05, 3.3]],
  inset: [[-2.05, 0.08], [-1.6, 0.12], [0.4, 0.13], [0.9, 0.04], [1.1, 0], [2.05, 0]],
  lamps: {
    frontBarY: 0.73, headPodY: 0.67, intake: [0.31, 0.45], diffuser: [0.42, 0.54], tailLens: [0.93, 1.0], tailBarY: 0.965,
    badgeFrontY: 0.57, badgeRearY: 0.84, mirrorX: 0.68, finX: -1.45, spoilerY: null, chrome: [0.72, -1.45],
  },
  interior: { seatY: 0.38, frontX: -0.08, rows: [-0.9], dashX: 0.56, bulkheadX: -1.32, parcelShelf: false },
  targetY: 0.66,
};

const suv: BodySpec = {
  id: "suv", name: "KVL SUV", segment: "Seven-seat family SUV", seats: 7, basePrice: 3150000,
  half: 2.42, axleF: 1.45, axleR: -1.42, wheelR: 0.39, trackZ: 0.86, archR: 0.47, archY: 0.39,
  doors: [[-0.2, 0.96], [-1.26, -0.28]],
  cowlX: 1.0, headerX: 0.26, backlightTopX: -1.98, backlightX: -2.42, quarterEndX: -2.0,
  noseStart: 2.12, tailStart: -2.27, noseY: 0.8, tailY: 1.0, lowerP: 3.8,
  roof: [[-2.42, 1.08], [-2.35, 1.46], [-2.22, 1.66], [-1.95, 1.715], [-0.5, 1.745], [0.26, 1.72], [0.62, 1.5], [1.0, 1.21], [1.6, 1.14], [2.1, 1.07], [2.42, 0.97]],
  belt: [[-2.42, 1.03], [-2.2, 1.09], [-1.5, 1.11], [0, 1.09], [1.0, 1.04], [1.7, 0.99], [2.42, 0.89]],
  floor: [[-2.42, 0.56], [-2.2, 0.41], [-1.9, 0.34], [1.9, 0.34], [2.2, 0.41], [2.42, 0.51]],
  halfW: [[-2.42, 0.9], [-2.2, 0.95], [-1.42, 0.975], [0, 0.96], [1.45, 0.975], [2.1, 0.95], [2.42, 0.9]],
  upperP: [[-2.42, 3.4], [-1.9, 3.0], [0.6, 2.8], [1.1, 3.0], [2.42, 3.4]],
  inset: [[-2.42, 0.05], [-2.2, 0.08], [0.5, 0.09], [1.1, 0.03], [1.3, 0], [2.42, 0]],
  lamps: {
    frontBarY: 0.97, headPodY: 0.91, intake: [0.48, 0.7], diffuser: [0.52, 0.66], tailLens: [1.11, 1.19], tailBarY: 1.15,
    badgeFrontY: 0.81, badgeRearY: 0.98, mirrorX: 0.86, finX: -1.75, spoilerY: null, chrome: [0.88, -2.1],
  },
  interior: { seatY: 0.56, frontX: 0.02, rows: [-0.9, -1.72], dashX: 0.74, bulkheadX: -2.2, parcelShelf: false },
  targetY: 0.82,
};

const pickup: BodySpec = {
  id: "pickup", name: "KVL Pickup", segment: "Crew-cab pickup (tonneau cover)", seats: 5, basePrice: 2650000,
  half: 2.7, axleF: 1.65, axleR: -1.75, wheelR: 0.4, trackZ: 0.88, archR: 0.48, archY: 0.4,
  doors: [[0.02, 1.02], [-0.98, -0.06]],
  cowlX: 1.12, headerX: 0.42, backlightTopX: -1.0, backlightX: -1.13, quarterEndX: -0.99,
  noseStart: 2.42, tailStart: -2.6, noseY: 0.86, tailY: 0.86, lowerP: 4.0,
  roof: [[-2.7, 1.14], [-2.6, 1.19], [-1.24, 1.21], [-1.15, 1.55], [-1.07, 1.8], [-0.9, 1.84], [0.42, 1.83], [0.76, 1.55], [1.12, 1.29], [1.7, 1.23], [2.4, 1.13], [2.7, 1.02]],
  belt: [[-2.7, 1.05], [-2.5, 1.11], [-1.2, 1.13], [0, 1.11], [1.12, 1.09], [1.8, 1.05], [2.7, 0.93]],
  floor: [[-2.7, 0.56], [-2.5, 0.43], [-2.2, 0.41], [2.2, 0.41], [2.5, 0.46], [2.7, 0.56]],
  halfW: [[-2.7, 0.95], [-2.4, 0.97], [0, 0.97], [2.3, 0.97], [2.7, 0.92]],
  upperP: [[-2.7, 4.0], [-1.25, 4.0], [-1.0, 3.0], [0.4, 2.8], [1.2, 3.2], [2.7, 3.6]],
  inset: [[-2.7, 0], [-1.2, 0], [-1.05, 0.08], [0.4, 0.09], [1.2, 0.02], [1.4, 0], [2.7, 0]],
  dense: [-1.24, -1.2, -1.16, -1.12, -1.08],
  lamps: {
    frontBarY: 1.04, headPodY: 0.985, intake: [0.56, 0.81], diffuser: [0.56, 0.68], tailLens: [0.93, 1.01], tailBarY: 0.97,
    badgeFrontY: 0.89, badgeRearY: 0.8, mirrorX: 1.0, finX: -0.75, spoilerY: null, chrome: [1.0, -0.95],
  },
  interior: { seatY: 0.62, frontX: 0.34, rows: [-0.62], dashX: 0.88, bulkheadX: -1.0, parcelShelf: false },
  targetY: 0.9,
};

const van: BodySpec = {
  id: "van", name: "KVL Van", segment: "Eight-seat people mover / MPV", seats: 8, basePrice: 2950000,
  half: 2.5, axleF: 1.72, axleR: -1.48, wheelR: 0.36, trackZ: 0.86, archR: 0.43, archY: 0.36,
  doors: [[0.56, 1.36], [-0.9, 0.46]],
  cowlX: 1.45, headerX: 0.8, backlightTopX: -2.3, backlightX: -2.5, quarterEndX: -2.15,
  noseStart: 2.18, tailStart: -2.4, noseY: 0.64, tailY: 1.05, lowerP: 3.8,
  roof: [[-2.5, 1.22], [-2.45, 1.74], [-2.3, 1.91], [-1.0, 1.955], [0.5, 1.95], [0.86, 1.85], [1.45, 1.21], [2.0, 1.07], [2.35, 0.99], [2.5, 0.91]],
  belt: [[-2.5, 1.0], [-2.3, 1.06], [-1.0, 1.065], [1.2, 1.03], [1.6, 0.985], [2.2, 0.88], [2.5, 0.8]],
  floor: [[-2.5, 0.5], [-2.3, 0.33], [-2.0, 0.27], [2.0, 0.27], [2.3, 0.33], [2.5, 0.45]],
  halfW: [[-2.5, 0.93], [-2.3, 0.96], [0, 0.97], [2.0, 0.96], [2.3, 0.93], [2.5, 0.88]],
  upperP: [[-2.5, 4.0], [1.0, 4.0], [1.5, 3.2], [2.5, 3.4]],
  inset: [[-2.5, 0.03], [1.0, 0.04], [1.5, 0], [2.5, 0]],
  lamps: {
    frontBarY: 0.85, headPodY: 0.79, intake: [0.4, 0.6], diffuser: [0.46, 0.6], tailLens: [1.01, 1.09], tailBarY: 1.05,
    badgeFrontY: 0.68, badgeRearY: 1.25, mirrorX: 1.32, finX: -2.0, spoilerY: null, chrome: [1.3, -2.1],
  },
  interior: { seatY: 0.5, frontX: 0.86, rows: [-0.15, -1.15], dashX: 1.24, bulkheadX: -2.2, parcelShelf: false },
  targetY: 0.95,
};

/** Gold LED lettering on both front doors of every KVL body. */
export const DOOR_LETTERING = "YUSUF";

export const BODY_SPECS: Record<BodyStyleId, BodySpec> = { coupe, sedan, hatch, suv, pickup, van };
export const BODY_STYLE_IDS: BodyStyleId[] = ["coupe", "sedan", "hatch", "suv", "pickup", "van"];
