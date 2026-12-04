"use client";

/** Phase 33 challenge UI: picker with best scores, live banner, and the result card. */
import { Medal as MedalIcon, RotateCcw, Trophy, X } from "lucide-react";
import { CHALLENGES, type ChallengeId, type ChallengeState, type Medal } from "@/components/customizer/challenges";

const MEDAL: Record<Exclude<Medal, null>, { label: string; color: string }> = {
  gold: { label: "Gold", color: "#E2B850" }, silver: { label: "Silver", color: "#C9CCCE" }, bronze: { label: "Bronze", color: "#B9814A" },
};

export function ChallengePicker({ best, onStart, disabled }: { best: Partial<Record<ChallengeId, number>>; onStart: (id: ChallengeId) => void; disabled: boolean }) {
  return (
    <div className="mt-4">
      <div className="control-label mb-2 flex items-center gap-2"><Trophy size={14} aria-hidden /> Challenges &amp; driving school</div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(CHALLENGES) as ChallengeId[]).map((id) => (
          <button key={id} type="button" disabled={disabled} onClick={() => onStart(id)}
            className="rounded-xl border border-[#D3D2CC] bg-white/50 p-3 text-left transition hover:bg-white/80 disabled:opacity-50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold">{CHALLENGES[id].title}</span>
              <span className="font-mono text-[10px] tracking-[.1em]">{CHALLENGES[id].env.toUpperCase()}</span>
            </div>
            <p className="mt-1 text-[11px] leading-4">{CHALLENGES[id].goal}</p>
            <div className="mt-2 font-mono text-[10.5px]">BEST {best[id] !== undefined ? `${best[id]} / 100` : "—"}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ChallengeBanner({ st }: { st: ChallengeState }) {
  const pts = st.penalties.reduce((n, p) => n + p.points, 0);
  const last = st.penalties[st.penalties.length - 1];
  return (
    <div className="pointer-events-none rounded-xl bg-black/60 px-3 py-1.5 text-center text-white">
      <div className="font-mono text-[10px] tracking-[.14em] text-[#F1DEAE]">{CHALLENGES[st.id].title.toUpperCase()} · {st.elapsed.toFixed(1)} S · PENALTIES {pts}</div>
      <div className="text-[11.5px]">{st.message}</div>
      {last && st.elapsed - last.at < 3 && <div role="alert" className="text-[11px] font-semibold text-[#FF8A7E]">{last.text} (−{last.points})</div>}
    </div>
  );
}

export function ChallengeResult({ st, best, onRetry, onClose }: { st: ChallengeState; best?: number; onRetry: () => void; onClose: () => void }) {
  const m = st.medal ? MEDAL[st.medal] : null;
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 grid place-items-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-labelledby="ch-result">
      <div className="panel panel-pad w-full max-w-sm">
        <div className="flex items-start justify-between">
          <div>
            <div className="kicker">{CHALLENGES[st.id].title.toUpperCase()} · RESULT</div>
            <h2 id="ch-result" className="section-title mt-1">{st.id === "test" ? (st.passed ? "Passed" : "Not passed") : m ? `${m.label} medal` : "Finished"}</h2>
          </div>
          <button type="button" className="btn !px-2 !py-1" onClick={onClose} aria-label="Close result"><X size={13} aria-hidden /></button>
        </div>
        <div className="mt-3 flex items-center gap-4">
          <span className="grid h-16 w-16 place-items-center rounded-full border-2" style={{ borderColor: m?.color ?? "#80858A", background: "rgba(0,0,0,.06)" }}>
            <MedalIcon size={28} color={m?.color ?? "#80858A"} aria-hidden />
          </span>
          <div>
            <div className="metric text-3xl">{st.score}<span className="text-sm"> / 100</span></div>
            <div className="text-[11.5px]">{st.message}{best !== undefined ? ` · Best ${best}` : ""}</div>
          </div>
        </div>
        {st.penalties.length > 0 && (
          <ul className="mt-3 max-h-28 overflow-auto text-[11.5px]">
            {st.penalties.map((p, i) => <li key={i} className="flex justify-between border-t border-[#D3D2CC] py-1"><span>{p.text}</span><span className="font-mono">−{p.points}</span></li>)}
          </ul>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Close</button>
          <button type="button" className="btn btn-primary" onClick={onRetry}><RotateCcw size={13} aria-hidden /> Retry</button>
        </div>
        <p className="mt-3 text-[10.5px]">Simulation scoring for practice only — not a driving licence test.</p>
      </div>
    </div>
  );
}
