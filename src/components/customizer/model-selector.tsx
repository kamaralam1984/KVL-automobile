"use client";

/**
 * Model bay (Phase 11): pick one of the original KVL body styles, or a .glb model the
 * user imported into this browser. Imported files keep their own brand names and logos;
 * the importer confirms they are licensed to use them. Nothing leaves the browser.
 */
import { useId, useState } from "react";
import { Box, FileUp, RotateCw, Trash2 } from "lucide-react";
import { BODY_SPECS, BODY_STYLE_IDS, type BodySpec, type BodyStyleId } from "@/components/customizer/body-specs";
import { MODEL_LIMITS, type ImportedModelMeta } from "@/lib/model-library";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Led } from "@/components/hardware/panel-parts";

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Side silhouette drawn from the body's own roof and floor profiles. */
function Silhouette({ spec }: { spec: BodySpec }) {
  const W = 120, H = 46, s = 22, cx = W / 2, base = H - 4;
  const X = (x: number) => r1(cx + x * s);
  const Y = (y: number) => r1(base - y * s);
  const top = spec.roof.map(([x, y]) => `${X(x)},${Y(y)}`);
  const bottom = [...spec.floor].reverse().map(([x, y]) => `${X(x)},${Y(y)}`);
  const path = `M${top.join(" L")} L${bottom.join(" L")} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-11 w-full" aria-hidden>
      <path d={path} fill="#C9CBC7" stroke="#5F666B" strokeWidth="1" strokeLinejoin="round" />
      {[spec.axleF, spec.axleR].map((ax) => (
        <circle key={ax} cx={X(ax)} cy={Y(spec.wheelR)} r={r1(spec.wheelR * s)} fill="#2E3336" stroke="#E9E8E4" strokeWidth="1.2" />
      ))}
    </svg>
  );
}

const fmtSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export type ModelSelection = { kind: "kvl"; id: BodyStyleId } | { kind: "import"; id: string };

export function ModelSelector({ selection, library, libraryError, importState, onSelect, onImport, onUpdate, onDelete }: {
  selection: ModelSelection;
  library: ImportedModelMeta[];
  libraryError: string | null;
  importState: { state: "idle" | "loading" | "ready" | "error"; message?: string };
  onSelect: (s: ModelSelection) => void;
  onImport: (file: File, info: { name: string; maker: string; licence: string }) => Promise<void>;
  onUpdate: (m: ImportedModelMeta) => void;
  onDelete: (id: string) => void;
}) {
  const ids = useId();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [maker, setMaker] = useState("");
  const [licence, setLicence] = useState("");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formOk, setFormOk] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ImportedModelMeta | null>(null);
  const [fileKey, setFileKey] = useState(0);

  const active = selection.kind === "import" ? library.find((m) => m.id === selection.id) ?? null : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null); setFormOk(null);
    if (!file) { setFormError("Choose a .glb file."); return; }
    if (!name.trim()) { setFormError("Give the model a name."); return; }
    if (!licence.trim()) { setFormError("Note where the file comes from and its licence."); return; }
    if (!rights) { setFormError("Confirm that you have the right to use this model."); return; }
    setBusy(true);
    try {
      await onImport(file, { name, maker, licence });
      setFormOk(`${name.trim()} added to your library.`);
      setFile(null); setName(""); setMaker(""); setLicence(""); setRights(false); setFileKey((k) => k + 1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Import failed.");
    } finally { setBusy(false); }
  };

  const field = "mt-1 w-full rounded-lg border border-[#D3D2CC] bg-white px-3 py-2 text-xs text-[#20252A] focus:border-[#A58B62] focus:outline-none";

  return (
    <section className="panel panel-pad" aria-labelledby={`${ids}-title`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker">MODEL BAY / 11</div>
          <h2 id={`${ids}-title`} className="section-title mt-1">Choose a model</h2>
        </div>
        <Led color="amber" on label="KVL CONCEPT RANGE · ORIGINAL DESIGNS" />
      </div>

      <div role="group" aria-label="KVL body styles" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {BODY_STYLE_IDS.map((id) => {
          const spec = BODY_SPECS[id];
          const on = selection.kind === "kvl" && selection.id === id;
          return (
            <button key={id} type="button" aria-pressed={on} onClick={() => onSelect({ kind: "kvl", id })}
              className={`rounded-xl border p-2 text-left transition-colors ${on ? "border-[#A58B62] bg-[#F8F6F1]" : "border-[#E1E1DB] hover:bg-[#F8F8F5]"}`}>
              <Silhouette spec={spec} />
              <div className="mt-1 text-[11px] font-semibold text-[#20252A]">{spec.name}</div>
              <div className="text-[9.5px] leading-4 text-[#737A80]">{spec.segment} · {spec.seats} seats</div>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <div className="flex items-center justify-between">
            <h3 className="control-label">Your imported models</h3>
            <span className="kicker">{library.length} / {MODEL_LIMITS.maxModels}</span>
          </div>
          {libraryError && <p role="alert" className="mt-2 text-[11px] text-[#B6534D]">{libraryError}</p>}
          {library.length === 0 && !libraryError && (
            <p className="mt-2 rounded-xl border border-dashed border-[#D3D2CC] p-4 text-[11px] leading-5 text-[#737A80]">
              No imported models yet. Add a licensed .glb file (for example from a manufacturer press kit or a marketplace licence) with the form. Its own brand name and logo are shown as they are in the file.
            </p>
          )}
          <ul className="mt-2 space-y-2">
            {library.map((m) => {
              const on = selection.kind === "import" && selection.id === m.id;
              return (
                <li key={m.id} className={`flex items-center gap-2 rounded-xl border p-2 ${on ? "border-[#A58B62] bg-[#F8F6F1]" : "border-[#E1E1DB]"}`}>
                  <button type="button" aria-pressed={on} onClick={() => onSelect({ kind: "import", id: m.id })} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <Box size={16} className="shrink-0 text-[#A58B62]" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold">{m.maker ? `${m.maker} · ` : ""}{m.name}</span>
                      <span className="block truncate text-[9.5px] text-[#737A80]">{m.fileName} · {fmtSize(m.size)} · {m.licence}</span>
                    </span>
                  </button>
                  <button type="button" className="btn !px-2" aria-label={`Remove ${m.name}`} onClick={() => setToDelete(m)}><Trash2 size={13} aria-hidden /></button>
                </li>
              );
            })}
          </ul>

          {active && (
            <div className="mt-3 rounded-xl border border-[#D3D2CC] bg-white/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#5F666B]" role="status">
                  {importState.state === "loading" && "Loading model…"}
                  {importState.state === "ready" && "Model loaded. Camera, lighting, ride height and turntable controls apply."}
                  {importState.state === "error" && <span className="text-[#B6534D]">Could not read this file: {importState.message}</span>}
                </span>
                <button type="button" className="btn" onClick={() => onUpdate({ ...active, yawDeg: (active.yawDeg + 90) % 360 })}>
                  <RotateCw size={13} aria-hidden /> Turn 90° ({active.yawDeg}°)
                </button>
              </div>
              <label htmlFor={`${ids}-len`} className="mt-3 flex items-center justify-between text-[11px] text-[#5F666B]">
                <span>Length (scale to)</span><span className="metric">{active.lengthM.toFixed(2)} m</span>
              </label>
              <input id={`${ids}-len`} type="range" className="mt-1 w-full accent-[#A58B62]" min={MODEL_LIMITS.minLength} max={MODEL_LIMITS.maxLength} step={0.05}
                value={active.lengthM} onChange={(e) => onUpdate({ ...active, lengthM: Number(e.target.value) })} />
              <p className="mt-1 text-[10px] text-[#80858A]">Use “Turn 90°” if the nose does not face the FRONT preset.</p>
            </div>
          )}
        </div>

        <form onSubmit={submit} className="rounded-xl border border-[#D3D2CC] bg-white/35 p-4" aria-labelledby={`${ids}-imp`}>
          <h3 id={`${ids}-imp`} className="control-label flex items-center gap-2"><FileUp size={14} aria-hidden /> Import a licensed model (.glb)</h3>
          <label className="mt-3 block text-[11px] text-[#5F666B]" htmlFor={`${ids}-file`}>File (.glb, up to {MODEL_LIMITS.maxBytes / 1024 / 1024} MB)</label>
          <input key={fileKey} id={`${ids}-file`} type="file" accept=".glb,model/gltf-binary" className={`${field} file:mr-3 file:rounded-md file:border-0 file:bg-[#EDEBE6] file:px-2 file:py-1 file:text-[11px]`}
            onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); if (f && !name) setName(f.name.replace(/\.glb$/i, "").slice(0, 80)); }} />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-[11px] text-[#5F666B]">Model name
              <input className={field} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Model name and year" />
            </label>
            <label className="block text-[11px] text-[#5F666B]">Manufacturer (optional)
              <input className={field} value={maker} maxLength={60} onChange={(e) => setMaker(e.target.value)} placeholder="Brand as in the file" />
            </label>
          </div>
          <label className="mt-3 block text-[11px] text-[#5F666B]">Source and licence
            <input className={field} value={licence} maxLength={160} onChange={(e) => setLicence(e.target.value)} placeholder="e.g. press kit, marketplace licence, own scan" />
          </label>
          <label className="mt-3 flex items-start gap-2 text-[11px] leading-4 text-[#5F666B]">
            <input type="checkbox" className="mt-0.5 accent-[#A58B62]" checked={rights} onChange={(e) => setRights(e.target.checked)} />
            I own this file or have a licence to use it. Brand names and logos in it belong to their owners.
          </label>
          {formError && <p role="alert" className="mt-3 text-[11px] text-[#B6534D]">{formError}</p>}
          {formOk && <p role="status" className="mt-3 text-[11px] text-[#47634C]">{formOk}</p>}
          <button type="submit" className="btn btn-primary mt-4" disabled={busy}>{busy ? "Saving…" : "Add to my library"}</button>
          <p className="mt-3 text-[10px] leading-4 text-[#969A95]">Files are stored only in this browser (IndexedDB) and never uploaded. Draco- and Meshopt-compressed .glb files are supported; .gltf files with separate textures are not.</p>
        </form>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Remove this model?"
        description={toDelete ? `“${toDelete.name}” and its file will be deleted from this browser. This cannot be undone.` : ""}
        confirmLabel="Remove model"
        onConfirm={() => { if (toDelete) onDelete(toDelete.id); setToDelete(null); }}
        onCancel={() => setToDelete(null)}
      />
    </section>
  );
}
