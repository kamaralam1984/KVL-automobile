"use client";

/**
 * Phase 32 live cabin screens: the centre display and the driver's cluster are canvas
 * textures redrawn a few times a second from the drive state (speed, gear, battery, a
 * stylised route strip and the time). In the studio they show a KVL welcome screen.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { DriveLive } from "@/components/customizer/drive-rig";

function screen(w: number, h: number) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { c, g: c.getContext("2d"), t };
}

function drawCentre(g: CanvasRenderingContext2D, w: number, h: number, d: DriveLive | null) {
  const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, "#0E1620"); grad.addColorStop(1, "#05080B");
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.textAlign = "right"; g.fillStyle = "#8FA3B5"; g.font = "500 15px 'DM Mono', monospace";
  g.fillText(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), w - 14, 22);
  g.textAlign = "left"; g.fillStyle = "#E2B850"; g.font = "800 18px Manrope, Arial"; g.fillText("KVL", 14, 24);
  if (!d) {
    g.textAlign = "center"; g.fillStyle = "#F1DEAE"; g.font = "700 34px Manrope, Arial"; g.fillText("Welcome", w / 2, 78);
    g.fillStyle = "#8FA3B5"; g.font = "500 14px 'DM Sans', Arial"; g.fillText("Concept cabin · simulation", w / 2, 104);
    return;
  }
  // Route strip that scrolls with speed.
  const off = ((performance.now() / 1000) * (d.kmh ?? 0) * 2) % 40;
  g.fillStyle = "#1C2733"; g.fillRect(310, 30, 186, h - 40);
  g.strokeStyle = "#E0C25A"; g.lineWidth = 3; g.setLineDash([14, 20]); g.lineDashOffset = -off;
  g.beginPath(); g.moveTo(403, 30); g.lineTo(403, h - 10); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#E2B850"; g.beginPath(); g.moveTo(403, h - 46); g.lineTo(393, h - 26); g.lineTo(413, h - 26); g.fill();
  g.fillStyle = "#FFFFFF"; g.font = "700 54px 'DM Mono', monospace"; g.fillText(String(Math.round(d.kmh ?? 0)), 14, 88);
  g.fillStyle = "#8FA3B5"; g.font = "500 14px 'DM Mono', monospace"; g.fillText("km/h", 16, 112);
  g.fillStyle = "#2BE36A"; g.font = "700 30px 'DM Mono', monospace"; g.fillText(d.gear ?? "D", 160, 84);
  if (d.soc !== undefined) { g.fillStyle = "#8FA3B5"; g.font = "500 14px 'DM Mono', monospace"; g.fillText(`BATT ${Math.round(d.soc)}%`, 160, 112); }
}

function drawCluster(g: CanvasRenderingContext2D, w: number, h: number, d: DriveLive | null) {
  g.fillStyle = "#05080B"; g.fillRect(0, 0, w, h);
  const kmh = d?.kmh ?? 0, soc = d?.soc ?? 80;
  g.strokeStyle = "#1E2A36"; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h + 20, h * 0.95, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  g.strokeStyle = "#E2B850"; g.beginPath(); g.arc(w / 2, h + 20, h * 0.95, Math.PI * 1.1, Math.PI * (1.1 + 0.8 * Math.min(1, kmh / 160))); g.stroke();
  g.fillStyle = "#FFFFFF"; g.font = "700 46px 'DM Mono', monospace"; g.textAlign = "center"; g.fillText(String(Math.round(kmh)), w / 2, h - 34);
  g.fillStyle = "#8FA3B5"; g.font = "500 14px 'DM Mono', monospace"; g.fillText(d ? `${d.gear ?? "D"} · km/h` : "READY", w / 2, h - 12);
  g.fillStyle = "#1E2A36"; g.fillRect(16, h - 22, 90, 8); g.fillStyle = soc < 20 ? "#FF3B2E" : "#2BE36A"; g.fillRect(16, h - 22, 90 * (soc / 100), 8);
}

export function DashScreens({ live, centre, cluster }: {
  live: React.MutableRefObject<DriveLive> | null;
  centre: { position: [number, number, number]; tilt: number; size: [number, number] };
  cluster: { position: [number, number, number]; tilt: number; size: [number, number] };
}) {
  const A = useMemo(() => screen(512, 128), []), B = useMemo(() => screen(512, 160), []);
  useEffect(() => () => { A.t.dispose(); B.t.dispose(); }, [A, B]);
  const last = useRef(-1);
  useEffect(() => { last.current = -1; }, [live]);
  useFrame((state) => {
    const now = state.clock.elapsedTime;
    if (last.current >= 0 && (!live || now - last.current < 0.25)) return;
    last.current = now;
    const d = live ? live.current : null;
    if (A.g) { drawCentre(A.g, 512, 128, d); A.t.needsUpdate = true; }
    if (B.g) { drawCluster(B.g, 512, 160, d); B.t.needsUpdate = true; }
  });
  const face = (cfg: typeof centre, tex: THREE.Texture) => (
    <group position={cfg.position} rotation={[0, 0, cfg.tilt]}>
      <mesh position={[-0.0085, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={cfg.size} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
  return <>{face(centre, A.t)}{face(cluster, B.t)}</>;
}
