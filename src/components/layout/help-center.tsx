"use client";

/**
 * Phase 29 help: a "?" key in the top bar opens tips for the current page and can start
 * its guided tour; on a first visit to a page with a tour, a small banner offers it.
 */
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CircleHelp, Compass, X } from "lucide-react";
import { GuidedTour } from "@/components/ui/guided-tour";
import { TIPS, TOURS } from "@/lib/help-content";

const SEEN_KEY = "kvl-tour-seen";
const readSeen = (): string[] => { try { const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 40) : []; } catch { return []; } };
const markSeen = (path: string) => { try { const s = readSeen(); if (!s.includes(path)) localStorage.setItem(SEEN_KEY, JSON.stringify([...s, path])); } catch { /* storage unavailable */ } };

export function HelpButton() {
  const path = usePathname() ?? "/";
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [touring, setTouring] = useState(false);
  const [offer, setOffer] = useState(false);
  const tour = TOURS[path];
  const tips = TIPS[path] ?? [];

  useEffect(() => { setOffer(!!TOURS[path] && !readSeen().includes(path)); setTouring(false); }, [path]);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  // "?" opens help from anywhere (not while typing).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "?" || (e.target as HTMLElement | null)?.closest?.("input, select, textarea, [contenteditable]")) return;
      e.preventDefault(); setOpen(true);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const startTour = () => { setOpen(false); setOffer(false); markSeen(path); setTouring(true); };

  return (
    <>
      <button type="button" data-tour="help" className="btn !h-8 !w-8 !rounded-full !p-0" aria-label="Help and tour (?)" onClick={() => setOpen(true)}><CircleHelp size={15} aria-hidden /></button>

      {offer && !touring && (
        <div role="status" className="fixed bottom-5 right-5 z-[150] flex max-w-[340px] items-center gap-3 rounded-2xl border border-[#A9893F] bg-[#20252A] p-3 text-[12px] text-[#F1DEAE] shadow-xl">
          <Compass size={18} aria-hidden className="shrink-0" />
          <span className="flex-1">New here? Take a one-minute tour of this page.</span>
          <button type="button" className="btn btn-primary !py-1.5 text-[11px]" onClick={startTour}>Start tour</button>
          <button type="button" className="text-[#C9CCCE] hover:text-white" aria-label="Dismiss tour offer" onClick={() => { setOffer(false); markSeen(path); }}><X size={14} aria-hidden /></button>
        </div>
      )}

      <dialog ref={dialog} className="dialog" aria-labelledby="help-title" onCancel={(e) => { e.preventDefault(); setOpen(false); }} onClick={(e) => { if (e.target === dialog.current) setOpen(false); }}>
        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="help-title" className="section-title flex items-center gap-2"><CircleHelp size={16} aria-hidden /> Help for this page</h2>
            <button type="button" className="btn !px-2 !py-1" onClick={() => setOpen(false)} aria-label="Close help"><X size={13} aria-hidden /></button>
          </div>
          {tips.length > 0
            ? <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] leading-6">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
            : <p className="mt-3 text-[13px]">Use the controls on this page; every value is simulated in your browser.</p>}
          <p className="mt-3 text-[12px] text-[#3D4246]">Knobs: drag, scroll or use arrow keys (Shift = fine). Press ? on any page to open this help.</p>
          <div className="mt-5 flex justify-end gap-2">
            {tour && <button type="button" className="btn btn-primary" onClick={startTour}><Compass size={13} aria-hidden /> Start the tour</button>}
            <button type="button" className="btn" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      </dialog>

      {touring && tour && <GuidedTour steps={tour} onClose={() => setTouring(false)} />}
    </>
  );
}
