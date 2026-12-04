"use client";

/**
 * Phase 13 photo mode and saved looks. "Take photo" downloads a PNG of the live 3D view;
 * "Save look" stores the whole configuration with a thumbnail in this browser.
 */
import { useId, useState } from "react";
import { Camera, Download, FolderOpen, Save, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LOOKS_LIMIT, type SavedLook } from "@/lib/saved-looks";

export function LooksGallery({ looks, canCapture, onPhoto, onSave, onLoad, onDelete, notice }: {
  looks: SavedLook[];
  canCapture: boolean;
  onPhoto: () => void;
  onSave: (name: string) => void;
  onLoad: (l: SavedLook) => void;
  onDelete: (id: string) => void;
  notice: { tone: "ok" | "error"; text: string } | null;
}) {
  const ids = useId();
  const [name, setName] = useState("");
  const [toDelete, setToDelete] = useState<SavedLook | null>(null);
  const full = looks.length >= LOOKS_LIMIT;

  return (
    <section className="panel panel-pad" aria-labelledby={`${ids}-t`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker">PHOTO MODE &amp; SAVED LOOKS / 13</div>
          <h2 id={`${ids}-t`} className="section-title mt-1">Capture and keep configurations</h2>
        </div>
        <span className="kicker">{looks.length} / {LOOKS_LIMIT} SAVED · THIS BROWSER ONLY</span>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <button type="button" className="btn btn-primary" onClick={onPhoto} disabled={!canCapture}>
          <Camera size={13} aria-hidden /> Take photo (PNG)
        </button>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); onSave(name); setName(""); }}>
          <label className="text-[11px] text-[#5F666B]">Look name
            <input className="mt-1 block w-56 rounded-lg border border-[#D3D2CC] bg-white px-3 py-2 text-xs focus:border-[#A58B62] focus:outline-none" value={name} maxLength={60} placeholder="e.g. Night drive, bronze wheels" onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="submit" className="btn" disabled={full}><Save size={13} aria-hidden /> Save look</button>
        </form>
      </div>
      {!canCapture && <p className="mt-2 text-[11px] text-[#80858A]">Photos need the 3D view (WebGL). Looks can still be saved, without a thumbnail.</p>}
      {full && <p className="mt-2 text-[11px] text-[#80858A]">The gallery is full — remove a look to save another.</p>}
      {notice && <p role={notice.tone === "error" ? "alert" : "status"} className={`mt-2 text-[11px] ${notice.tone === "error" ? "text-[#B6534D]" : "text-[#47634C]"}`}>{notice.text}</p>}

      {looks.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-[#D3D2CC] p-4 text-[11px] text-[#737A80]">No saved looks yet. Set up the car and the studio, then press “Save look”.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {looks.map((l) => (
            <li key={l.id} className="overflow-hidden rounded-xl border border-[#E1E1DB] bg-white/50">
              {l.thumb
                // eslint-disable-next-line @next/next/no-img-element -- local data URL thumbnail
                ? <img src={l.thumb} alt={`Thumbnail of ${l.name}`} className="aspect-[16/10] w-full object-cover" />
                : <div className="grid aspect-[16/10] place-items-center bg-[#EDEBE6] text-[10px] text-[#80858A]">No photo</div>}
              <div className="p-2">
                <div className="truncate text-[11px] font-semibold">{l.name}</div>
                <div className="truncate text-[9.5px] text-[#737A80]">{l.paint.name} · {l.paint.finish} · {l.wheel}</div>
                <div className="mt-2 flex gap-1.5">
                  <button type="button" className="btn !px-2 !py-1 text-[10px]" onClick={() => onLoad(l)} aria-label={`Load ${l.name}`}><FolderOpen size={12} aria-hidden /> Load</button>
                  {l.thumb && <a className="btn !px-2 !py-1 text-[10px]" href={l.thumb} download={`${l.name.replace(/[^a-z0-9]+/gi, "-")}.jpg`} aria-label={`Download thumbnail of ${l.name}`}><Download size={12} aria-hidden /></a>}
                  <button type="button" className="btn !px-2 !py-1 text-[10px]" onClick={() => setToDelete(l)} aria-label={`Delete ${l.name}`}><Trash2 size={12} aria-hidden /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this saved look?"
        description={toDelete ? `“${toDelete.name}” will be removed from this browser. This cannot be undone.` : ""}
        confirmLabel="Delete look"
        onConfirm={() => { if (toDelete) onDelete(toDelete.id); setToDelete(null); }}
        onCancel={() => setToDelete(null)}
      />
    </section>
  );
}
