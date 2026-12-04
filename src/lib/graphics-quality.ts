/**
 * Phase 16 graphics quality: per-level render settings and an "Auto" choice based on the
 * device (software renderer, touch/phone, CPU cores, memory). No three.js import, so the
 * page can use it without loading the 3D bundle.
 */
import type { Quality, RenderQuality } from "@/components/customizer/options";

export type QualitySettings = {
  dpr: [number, number];
  shadowMap: number;
  reflections: boolean;
  reflectorRes: number;
  contactRes: number;
  envRes: number;
  label: string;
};

export const QUALITY_SETTINGS: Record<RenderQuality, QualitySettings> = {
  Low: { dpr: [1, 1], shadowMap: 1024, reflections: false, reflectorRes: 256, contactRes: 256, envRes: 128, label: "1× pixels, light shadows, no floor reflection" },
  Medium: { dpr: [1, 1.5], shadowMap: 2048, reflections: true, reflectorRes: 384, contactRes: 384, envRes: 256, label: "1.5× pixels, standard shadows" },
  High: { dpr: [1, 2], shadowMap: 2048, reflections: true, reflectorRes: 512, contactRes: 512, envRes: 256, label: "Retina pixels, full reflections" },
  Ultra: { dpr: [1, 2], shadowMap: 4096, reflections: true, reflectorRes: 1024, contactRes: 1024, envRes: 512, label: "Retina, 4K shadow map, sharp reflections" },
};

type NavigatorHints = Navigator & { deviceMemory?: number };

/** Best guess for this device; never picks Ultra on its own. */
export function detectQuality(): RenderQuality {
  if (typeof window === "undefined") return "Medium";
  let renderer = "";
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return "Low";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch { return "Low"; }
  if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) return "Low";
  const nav = navigator as NavigatorHints;
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 8;
  const touch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  if (touch || cores <= 4 || memory <= 4) return "Medium";
  return "High";
}

export function resolveQuality(q: Quality, detected: RenderQuality): RenderQuality {
  return q === "Auto" ? detected : q;
}
