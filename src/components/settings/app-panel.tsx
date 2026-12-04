"use client";

/**
 * Phase 24–25 settings: interface language, install as an app (PWA), and a full
 * backup / restore of everything this browser keeps for KVL AUTO STUDIO.
 */
import { useEffect, useRef, useState } from "react";
import { DatabaseBackup, Download, Languages, MonitorSmartphone, Upload } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useSettingsStore, type Contrast, type Language } from "@/store/settings-store";
import { applyBackup, backupSummary, createBackup, parseBackup, type Backup } from "@/lib/backup";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function AppPanel({ className = "" }: { className?: string }) {
  const language = useSettingsStore((s) => s.language);
  const contrast = useSettingsStore((s) => s.contrast);
  const update = useSettingsStore((s) => s.update);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInstalled(window.matchMedia?.("(display-mode: standalone)").matches ?? false);
    const onPrompt = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setInstall(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  const doInstall = async () => {
    if (!install) return;
    await install.prompt();
    const r = await install.userChoice;
    setMsg({ tone: "ok", text: r.outcome === "accepted" ? "Installing KVL AUTO STUDIO…" : "Install cancelled." });
    setInstall(null);
  };

  const exportAll = () => {
    const b = createBackup();
    const blob = new Blob([JSON.stringify(b, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `kvl-auto-studio-backup-${b.exportedAt.slice(0, 10)}.json`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    setMsg({ tone: "ok", text: `Backup saved (${Object.keys(b.data).length} data sets: ${backupSummary(b) || "none yet"}).` });
  };

  const pick = async (f: File | undefined) => {
    if (!f) return;
    try { setPending(parseBackup(await f.text())); }
    catch (e) { setMsg({ tone: "error", text: e instanceof Error ? e.message : "Could not read the file." }); }
    finally { if (fileRef.current) fileRef.current.value = ""; }
  };

  return (
    <section className={`panel panel-pad ${className}`} aria-labelledby="app-title">
      <div className="flex items-center gap-2">
        <MonitorSmartphone size={17} className="text-[#A58B62]" aria-hidden />
        <h2 id="app-title" className="section-title">Language, app &amp; backup</h2>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[200px] flex-1">
          <div className="flex items-center gap-2 text-[13px] font-semibold"><Languages size={14} aria-hidden /> Interface language</div>
          <div className="field-hint mt-0.5">Switches every page between English and Hindi. Saved in this browser.</div>
        </div>
        <div data-no-translate>
          <Segmented<Language> label="Interface language" value={language} options={[{ value: "en", label: "English" }, { value: "hi", label: "हिंदी" }]} onChange={(v) => update("language", v)} />
        </div>
      </div>

      <div className="divider" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[200px] flex-1">
          <div className="text-[13px] font-semibold">Contrast</div>
          <div className="field-hint mt-0.5">High contrast swaps the gold metal for plain light panels with black text and strong outlines.</div>
        </div>
        <Segmented<Contrast> label="Contrast" value={contrast} options={[{ value: "standard", label: "Standard" }, { value: "high", label: "High" }]} onChange={(v) => update("contrast", v)} />
      </div>

      <div className="divider" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[200px] flex-1">
          <div className="text-[13px] font-semibold">Install as an app</div>
          <div className="field-hint mt-0.5">{installed ? "Running as an installed app." : install ? "Adds KVL AUTO STUDIO to your home screen or desktop; it also opens offline." : "Use your browser menu (Install app / Add to Home Screen). Offline use works after the first visit on the deployed HTTPS site."}</div>
        </div>
        <button type="button" className="btn" onClick={() => { void doInstall(); }} disabled={!install}><Download size={14} aria-hidden /> Install app</button>
      </div>

      <div className="divider" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[200px] flex-1">
          <div className="flex items-center gap-2 text-[13px] font-semibold"><DatabaseBackup size={14} aria-hidden /> Full backup</div>
          <div className="field-hint mt-0.5">Settings, garage, finance, maintenance and saved looks in one file. Imported 3D model files are not included.</div>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={exportAll}><Download size={14} aria-hidden /> Export all data</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}><Upload size={14} aria-hidden /> Restore backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="Choose a backup file" onChange={(e) => { void pick(e.target.files?.[0]); }} />
        </div>
      </div>
      {msg && <p role={msg.tone === "error" ? "alert" : "status"} className={`mt-3 text-[12px] ${msg.tone === "error" ? "text-[#B6534D]" : "text-[#47634C]"}`}>{msg.text}</p>}

      <ConfirmDialog
        open={pending !== null}
        title="Restore this backup?"
        description={pending ? `This replaces all KVL data in this browser with the backup from ${pending.exportedAt ? new Date(pending.exportedAt).toLocaleString() : "an unknown date"} (${backupSummary(pending)}). The page will reload. This cannot be undone.` : ""}
        confirmLabel="Restore backup"
        onConfirm={() => { if (pending) { applyBackup(pending); window.location.reload(); } setPending(null); }}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
