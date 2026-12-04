"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { CarSceneProps } from "@/components/customizer/car-scene";
import { SvgVehiclePreview } from "@/components/customizer/svg-preview";
import { useSettingsStore } from "@/store/settings-store";

const CarScene = dynamic(() => import("@/components/customizer/car-scene"), {
  ssr: false,
  loading: () => <ViewportMessage text="Loading 3D studio…" />,
});

type Support = "checking" | "webgl" | "none";

function detectWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Resolves the effective reduced-motion choice: studio setting first, then the OS. */
function useReducedMotion() {
  const pref = useSettingsStore((s) => s.motion);
  const [os, setOs] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setOs(mq.matches);
    const on = (e: MediaQueryListEvent) => setOs(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return pref === "reduced" || (pref === "system" && os);
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function ViewportMessage({ text }: { text: string }) {
  return <div className="grid h-full w-full place-items-center font-mono text-[11px] tracking-[.12em] text-[#737A80]" role="status">{text}</div>;
}

/**
 * Chooses the real-time 3D scene when WebGL is available, otherwise the flat SVG
 * illustration — clearly labelled as such.
 */
export function StudioViewport(props: Omit<CarSceneProps, "reducedMotion"> & { onModeChange?: (mode: "3d" | "2d") => void; modelName: string }) {
  const { onModeChange, modelName, ...sceneProps } = props;
  const reducedMotion = useReducedMotion();
  const [support, setSupport] = useState<Support>("checking");

  useEffect(() => {
    const ok = detectWebGL();
    setSupport(ok ? "webgl" : "none");
    onModeChange?.(ok ? "3d" : "2d");
  }, [onModeChange]);

  const v = sceneProps.camera.view;
  const view2d = v === "Cabin" || v === null ? "Side" : v;
  const fallback = (
    <div className="flex h-full w-full flex-col items-center justify-center p-4">
      <div className="w-full max-w-[720px]">
        <SvgVehiclePreview paint={sceneProps.car.paintHex} wheel={sceneProps.car.wheel} view={view2d} trim={sceneProps.car.trim} />
      </div>
      <p className="mt-2 text-center text-[11px] text-[#80858A]">3D needs WebGL, which is unavailable here — showing the flat 2D illustration instead.</p>
    </div>
  );

  if (support === "checking") return <ViewportMessage text="Checking graphics support…" />;
  if (support === "none") return fallback;

  return (
    <SceneBoundary fallback={fallback}>
      <div
        className="h-full w-full cursor-grab active:cursor-grabbing"
        role="img"
        aria-label={`Interactive 3D view of the ${modelName}${v ? ` in ${v.toLowerCase()} view` : ""}: ${sceneProps.car.finish.toLowerCase()} paint, ${sceneProps.car.wheel} wheels, ${sceneProps.car.trim} interior, ${sceneProps.car.packageName} package, ${sceneProps.env.toLowerCase()} lighting${sceneProps.car.doorDeg > 2 ? ", doors open" : ""}${sceneProps.car.headlights ? ", headlights on" : ""}. Drag to orbit, scroll or pinch to zoom, or use the studio console below.`}
      >
        <CarScene {...sceneProps} reducedMotion={reducedMotion} />
      </div>
    </SceneBoundary>
  );
}
