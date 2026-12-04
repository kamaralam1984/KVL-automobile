"use client";

/**
 * Phase 18 cinematic film: pick a camera shot and length, then play it — optionally
 * recording the 3D view to a WebM video in the browser (MediaRecorder).
 */
import { useId } from "react";
import { Clapperboard, Square } from "lucide-react";
import { Led, Plate, PushKey, ToggleSwitch } from "@/components/hardware/panel-parts";
import { CINEMATIC_SHOTS, type CinematicShot } from "@/components/customizer/options";

export function CinematicPanel({ shot, onShot, seconds, onSeconds, record, onRecord, canRecord, playing, onPlay, onStop, status, disabled }: {
  shot: CinematicShot; onShot: (s: CinematicShot) => void;
  seconds: number; onSeconds: (n: number) => void;
  record: boolean; onRecord: (v: boolean) => void; canRecord: boolean;
  playing: boolean; onPlay: () => void; onStop: () => void;
  status: string | null; disabled: boolean;
}) {
  const ids = useId();
  return (
    <Plate code="CIN-18" title="Cinematic film" status={<Led color={playing ? (record ? "red" : "green") : "amber"} on label={playing ? (record ? "RECORDING" : "PLAYING") : "READY"} />}>
      <div className="flex flex-wrap items-end gap-5">
        <div>
          <div className="control-label mb-2" id={`${ids}-shot`}>Camera shot</div>
          <div role="group" aria-labelledby={`${ids}-shot`} className="flex flex-wrap gap-2">
            {CINEMATIC_SHOTS.map((s) => (
              <PushKey key={s} tone="light" pressed={shot === s} lamp="amber" onClick={() => onShot(s)} disabled={playing} className="!min-w-[78px] !text-[10px]">{s.toUpperCase()}</PushKey>
            ))}
          </div>
        </div>
        <div>
          <div className="control-label mb-2" id={`${ids}-len`}>Length</div>
          <div role="group" aria-labelledby={`${ids}-len`} className="flex gap-2">
            {[6, 10, 15].map((n) => (
              <PushKey key={n} tone="light" pressed={seconds === n} lamp="white" onClick={() => onSeconds(n)} disabled={playing} className="!min-w-[52px] !text-[10px]">{n}S</PushKey>
            ))}
          </div>
        </div>
        <div inert={!canRecord || playing} className={!canRecord ? "opacity-40" : ""}>
          <ToggleSwitch label="Record video" checked={record && canRecord} onChange={onRecord} led="red" onLabel="REC" offLabel="OFF" />
        </div>
        {playing
          ? <button type="button" className="btn" onClick={onStop}><Square size={13} aria-hidden /> Stop</button>
          : <button type="button" className="btn btn-primary" onClick={onPlay} disabled={disabled}><Clapperboard size={13} aria-hidden /> Play film</button>}
      </div>
      {status && <p role="status" className="mt-3 text-[11px] text-[#47634C]">{status}</p>}
      <p className="mt-3 text-[11px] leading-5 text-[#80858A]">
        The camera flies a preset path while the doors open and the lights come on. With “Record video” on, the 3D view is saved as a WebM file when the film ends{canRecord ? "" : " — this browser cannot record the canvas"}. Dragging the view is paused while a film plays.{disabled ? " Films need the 3D view (WebGL)." : ""}
      </p>
    </Plate>
  );
}
