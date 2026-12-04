"use client";

/**
 * Phase 29 guided tour: spotlights one element at a time with a short explanation.
 * Back / Next / Skip, Esc to close, ←/→ to step. Missing targets are skipped.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { TourStep } from "@/lib/help-content";

type Rect = { top: number; left: number; width: number; height: number };

export function GuidedTour({ steps, onClose }: { steps: TourStep[]; onClose: () => void }) {
  const live = steps.filter((s) => typeof document !== "undefined" && document.querySelector(s.target));
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const step = live[i];

  const measure = useCallback(() => {
    const el = step ? document.querySelector(step.target) : null;
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step]);

  useLayoutEffect(() => {
    const el = step ? document.querySelector(step.target) : null;
    if (el) el.scrollIntoView({ block: "center", behavior: "auto" });
    measure();
    card.current?.focus();
  }, [step, measure]);

  useEffect(() => {
    const on = () => measure();
    window.addEventListener("resize", on); window.addEventListener("scroll", on, true);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setI((n) => Math.min(live.length - 1, n + 1));
      else if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("resize", on); window.removeEventListener("scroll", on, true); window.removeEventListener("keydown", key); };
  }, [measure, onClose, live.length]);

  if (!step || typeof document === "undefined") return null;
  const pad = 8;
  const vh = window.innerHeight, vw = window.innerWidth;
  const below = rect ? rect.top + rect.height + 180 < vh : true;
  const cardTop = rect ? (below ? Math.min(vh - 190, rect.top + rect.height + 14) : Math.max(12, rect.top - 190)) : vh / 2 - 90;
  const cardLeft = rect ? Math.max(12, Math.min(vw - 352, rect.left)) : vw / 2 - 170;

  return createPortal(
    <div className="fixed inset-0 z-[200]" aria-live="polite">
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      {rect && (
        <div className="pointer-events-none absolute rounded-2xl border-2 border-[#E2B850] transition-all duration-200"
          style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: Math.min(rect.height + pad * 2, vh), boxShadow: "0 0 0 9999px rgba(18,20,22,.62)" }} />
      )}
      <div ref={card} role="dialog" aria-modal="true" aria-labelledby="tour-title" tabIndex={-1}
        className="panel panel-pad absolute w-[340px] max-w-[calc(100vw-24px)] outline-none" style={{ top: cardTop, left: cardLeft }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="kicker">TOUR · {i + 1} / {live.length}</div>
            <h2 id="tour-title" className="section-title mt-1">{step.title}</h2>
          </div>
          <button type="button" className="btn !px-2 !py-1" onClick={onClose} aria-label="Close tour"><X size={13} aria-hidden /></button>
        </div>
        <p className="mt-2 text-[12.5px] leading-5">{step.body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" className="btn" onClick={onClose}>Skip tour</button>
          <div className="flex gap-2">
            <button type="button" className="btn" onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0}>Back</button>
            {i < live.length - 1
              ? <button type="button" className="btn btn-primary" onClick={() => setI((n) => n + 1)}>Next</button>
              : <button type="button" className="btn btn-primary" onClick={onClose}>Finish</button>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
