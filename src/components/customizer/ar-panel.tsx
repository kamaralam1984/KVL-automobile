"use client";

/**
 * Phase 21 AR & 3D export panel: download the configured KVL car as .glb or .usdz,
 * view it in AR on iPhone (Quick Look) or start a WebXR AR session on Android.
 */
import { Box, Download, Smartphone } from "lucide-react";
import { Led, Plate } from "@/components/hardware/panel-parts";

export function ArPanel({ busy, arSupported, quickLook, disabled, status, onGlb, onUsdz, onStartAr }: {
  busy: boolean; arSupported: boolean; quickLook: boolean; disabled: boolean; status: string | null;
  onGlb: () => void; onUsdz: () => void; onStartAr: () => void;
}) {
  return (
    <Plate code="AR-21" title="AR & 3D export" status={<Led color={arSupported || quickLook ? "green" : "amber"} on label={arSupported ? "WEBXR AR READY" : quickLook ? "AR QUICK LOOK" : "AR NEEDS A PHONE"} />}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={onGlb} disabled={busy || disabled}><Download size={13} aria-hidden /> Download 3D model (.glb)</button>
        <button type="button" className="btn" onClick={onUsdz} disabled={busy || disabled}><Box size={13} aria-hidden /> {quickLook ? "View in AR (iPhone)" : "Download for iPhone AR (.usdz)"}</button>
        <button type="button" className="btn btn-primary" onClick={onStartAr} disabled={busy || disabled || !arSupported}><Smartphone size={13} aria-hidden /> Start AR</button>
      </div>
      {status && <p role="status" className="mt-3 text-[11px] text-[#47634C]">{status}</p>}
      <p className="mt-3 text-[11px] leading-5 text-[#80858A]">
        AR places the configured car at real size in your room or driveway through the phone camera. Android: Chrome with ARCore (needs HTTPS) — tap <b>Start AR</b>. iPhone/iPad: Safari opens the .usdz in AR Quick Look. On a computer, download the .glb to open it in any 3D viewer. {disabled ? "Export works for KVL body styles; imported models stay as their original files." : ""}
      </p>
    </Plate>
  );
}
