"use client";

/**
 * Phase 19 compare & share: compare any two configurations (current or saved looks)
 * side by side — a difference table and, on request, two live 3D views — copy a share
 * link that reopens a configuration, and print a spec sheet (or save it as PDF).
 */
import { useId, useMemo, useState } from "react";
import { Box, Link2, Printer } from "lucide-react";
import { StudioViewport } from "@/components/customizer/studio-viewport";
import { VIEW_PRESETS } from "@/components/customizer/camera-presets";
import { BODY_SPECS } from "@/components/customizer/body-specs";
import { estimatePrice, inr } from "@/lib/pricing";
import type { SavedLook } from "@/lib/saved-looks";

const FRONT = { view: "Front" as const, ...VIEW_PRESETS.Front, seq: 0 };

function rows(l: SavedLook): [string, string][] {
  return [
    ["Model", BODY_SPECS[l.model].name],
    ["Paint", `${l.paint.name} (${l.paint.hex})`],
    ["Finish", l.paint.finish],
    ["Wheels", `${l.wheel} · ${l.rim}`],
    ["Interior", l.trim],
    ["Package", l.packageName],
    ["Glass tint", `${Math.round(l.tint)}%`],
    ["Ambient light", l.ambient ?? "Off"],
    ["Demo price", inr(estimatePrice(l))],
  ];
}

function Mini({ look }: { look: SavedLook }) {
  return (
    <div className="h-[240px] overflow-hidden rounded-xl border border-[#D3D2CC] bg-[#E9E8E4]">
      <StudioViewport
        car={{ model: look.model, paintHex: look.paint.hex, finish: look.paint.finish, wheel: look.wheel, rim: look.rim, tint: look.tint, ambient: look.ambient, trim: look.trim, packageName: look.packageName, doorDeg: 0, headlights: false, hazards: false, steerDeg: 0, rolling: false, rideMm: look.packageName === "Performance" ? -15 : 0 }}
        env="Studio" turntable={false} reflections={false} exposure={0} keyLightDeg={40} camera={FRONT} quality="Low"
        modelName={`${BODY_SPECS[look.model].name} — ${look.name}`}
      />
    </div>
  );
}

export function CompareShare({ current, looks, onShareLink, onPrint }: {
  current: SavedLook;
  looks: SavedLook[];
  onShareLink: () => string;
  onPrint: () => void;
}) {
  const ids = useId();
  const all = useMemo(() => [current, ...looks], [current, looks]);
  const [aId, setA] = useState(current.id);
  const [bId, setB] = useState<string>(looks[0]?.id ?? current.id);
  const a = all.find((l) => l.id === aId) ?? current;
  const b = all.find((l) => l.id === bId) ?? looks[0] ?? current;
  const [show3d, setShow3d] = useState(false);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const share = async () => {
    const url = onShareLink();
    setLink(url);
    try { await navigator.clipboard.writeText(url); setCopied("Link copied to the clipboard."); }
    catch { setCopied("Copy the link from the box below."); }
  };

  const ra = rows(a), rb = rows(b);
  const select = "mt-1 block w-full rounded-lg border border-[#D3D2CC] bg-white px-3 py-2 text-xs focus:border-[#A58B62] focus:outline-none";

  return (
    <section className="panel panel-pad" aria-labelledby={`${ids}-t`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker">COMPARE &amp; SHARE / 19</div>
          <h2 id={`${ids}-t`} className="section-title mt-1">Compare, share and print</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => { void share(); }}><Link2 size={13} aria-hidden /> Copy share link</button>
          <button type="button" className="btn" onClick={onPrint}><Printer size={13} aria-hidden /> Spec sheet (print / PDF)</button>
        </div>
      </div>
      {copied && <p role="status" className="mt-2 text-[11px] text-[#47634C]">{copied}</p>}
      {link && (
        <label className="mt-2 block text-[11px] text-[#5F666B]">Share link (opens this configuration in the customizer)
          <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={`${select} font-mono text-[10.5px]`} />
        </label>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="text-[11px] text-[#5F666B]">Configuration A
          <select className={select} value={a.id} onChange={(e) => setA(e.target.value)}>
            {all.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-[#5F666B]">Configuration B
          <select className={select} value={b.id} onChange={(e) => setB(e.target.value)}>
            {all.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
      </div>
      {looks.length === 0 && <p className="mt-2 text-[11px] text-[#80858A]">Save a look (panel above) to compare it with the current configuration.</p>}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-[11.5px]">
          <caption className="sr-only">Differences between configuration A and B</caption>
          <thead><tr className="text-[10px] tracking-[.12em] text-[#737A80]"><th scope="col" className="py-2 font-medium">SPEC</th><th scope="col" className="py-2 font-medium">A · {a.name}</th><th scope="col" className="py-2 font-medium">B · {b.name}</th></tr></thead>
          <tbody>
            {ra.map(([k, va], i) => {
              const vb = rb[i][1], diff = va !== vb;
              return (
                <tr key={k} className="border-t border-[#E4E3DE]">
                  <th scope="row" className="py-2 pr-3 font-medium text-[#5F666B]">{k}</th>
                  <td className={`py-2 pr-3 ${diff ? "font-semibold text-[#20252A]" : "text-[#5F666B]"}`}>{va}</td>
                  <td className={`py-2 ${diff ? "font-semibold text-[#20252A]" : "text-[#5F666B]"}`}>{vb}{diff && <span className="ml-2 rounded bg-[#F3EBDD] px-1.5 py-0.5 text-[9px] tracking-[.1em] text-[#806A47]">DIFFERS</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4">
        <button type="button" className="btn" aria-pressed={show3d} onClick={() => setShow3d((v) => !v)}><Box size={13} aria-hidden /> {show3d ? "Hide 3D compare" : "Show 3D compare"}</button>
        {show3d && (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div><div className="kicker mb-1">A · {a.name}</div><Mini look={a} /></div>
            <div><div className="kicker mb-1">B · {b.name}</div><Mini look={b} /></div>
          </div>
        )}
      </div>
      <p className="mt-3 text-[10.5px] leading-4 text-[#969A95]">Prices are fictional demo estimates. Share links carry only the configuration (no photo) and open on any browser with this app; nothing is uploaded.</p>
    </section>
  );
}
