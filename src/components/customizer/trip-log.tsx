"use client";

/**
 * Phase 29 trip log: headline stats, two single-series bar charts (distance per drive,
 * best lap per track session) with hover tooltips, and the full table as the accessible
 * data view. Everything comes from simulated test drives stored in this browser.
 */
import { useId, useState } from "react";
import { Route, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { BODY_SPECS } from "@/components/customizer/body-specs";
import { fmtLap } from "@/components/customizer/track";
import { avgKmh, type Trip } from "@/lib/trip-log";

const INK = "#2E3236", MARK = "#3A4046", GRID = "rgba(46,50,54,.18)";

/** Single-series vertical bars: rounded data ends, 2px gaps, recessive grid, hover tooltip. */
function Bars({ title, data, unit, fmt }: { title: string; data: { label: string; value: number; note: string }[]; unit: string; fmt: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 520, H = 170, pad = { l: 40, r: 8, t: 12, b: 26 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const nice = Math.pow(10, Math.floor(Math.log10(max))) * (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 10 : max / Math.pow(10, Math.floor(Math.log10(max))) > 2 ? 5 : 2);
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, bw = data.length ? Math.min(34, iw / data.length - 2) : 0;
  const x = (i: number) => pad.l + (i + 0.5) * (iw / Math.max(1, data.length)) - bw / 2;
  const y = (v: number) => pad.t + ih - (v / nice) * ih;
  const r = (n: number) => Math.round(n * 10) / 10;
  return (
    <figure className="m-0 min-w-0">
      <figcaption className="control-label mb-1">{title}</figcaption>
      {data.length === 0 ? <p className="text-[11px] text-[#3D4246]">No data yet.</p> : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${fmt(d.value)}`).join(", ")}`}>
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={pad.l} x2={W - pad.r} y1={r(y(nice * f))} y2={r(y(nice * f))} stroke={GRID} strokeWidth="1" />
                <text x={pad.l - 6} y={r(y(nice * f)) + 3} textAnchor="end" fontSize="9" fill={INK} fontFamily="DM Mono, monospace">{fmt(nice * f)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const h = Math.max(2, pad.t + ih - y(d.value));
              const top = pad.t + ih - h;
              return (
                <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d.label}: ${fmt(d.value)} ${unit}`}>
                  <rect x={r(x(i) - 3)} y={pad.t} width={r(bw + 6)} height={ih} fill="transparent" />
                  <path d={`M${r(x(i))} ${r(pad.t + ih)} V${r(top + 4)} Q${r(x(i))} ${r(top)} ${r(x(i) + 4)} ${r(top)} H${r(x(i) + bw - 4)} Q${r(x(i) + bw)} ${r(top)} ${r(x(i) + bw)} ${r(top + 4)} V${r(pad.t + ih)} Z`} fill={MARK} opacity={hover === null || hover === i ? 1 : 0.55} />
                  <text x={r(x(i) + bw / 2)} y={H - 10} textAnchor="middle" fontSize="9" fill={INK} fontFamily="DM Mono, monospace">{d.label}</text>
                </g>
              );
            })}
            <line x1={pad.l} x2={W - pad.r} y1={pad.t + ih} y2={pad.t + ih} stroke={INK} strokeWidth="1" />
          </svg>
          {hover !== null && data[hover] && (
            <div role="status" className="pointer-events-none absolute top-0 rounded-md bg-[#1E2225] px-2 py-1 text-[10.5px] text-white shadow" style={{ left: `${Math.min(80, (x(hover) / W) * 100)}%` }}>
              <b>{fmt(data[hover].value)} {unit}</b> · {data[hover].note}
            </div>
          )}
        </div>
      )}
    </figure>
  );
}

export function TripLog({ trips, onClear }: { trips: Trip[]; onClear: () => void }) {
  const ids = useId();
  const [confirm, setConfirm] = useState(false);
  const total = trips.reduce((n, t) => n + t.distanceM, 0);
  const top = trips.reduce((n, t) => Math.max(n, t.topKmh), 0);
  const laps = trips.filter((t) => t.bestLap > 0);
  const best = laps.reduce((n, t) => (n === 0 || t.bestLap < n ? t.bestLap : n), 0);
  const recent = trips.slice(0, 12).reverse();
  const date = (s: string) => (s ? new Date(s).toLocaleDateString(undefined, { day: "2-digit", month: "short" }) : "—");

  return (
    <section className="panel panel-pad" aria-labelledby={`${ids}-t`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker">TRIP LOG / 29</div>
          <h2 id={`${ids}-t`} className="section-title mt-1 flex items-center gap-2"><Route size={16} aria-hidden /> Your test drives</h2>
        </div>
        <button type="button" className="btn" onClick={() => setConfirm(true)} disabled={trips.length === 0}><Trash2 size={13} aria-hidden /> Clear trip log</button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Drives", String(trips.length)], ["Total distance", `${(total / 1000).toFixed(2)} km`], ["Top speed", `${Math.round(top)} km/h`], ["Best lap", fmtLap(best)]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-[#F7F7F3] p-3"><div className="kicker">{k}</div><div className="metric mt-1 text-xl">{v}</div></div>
        ))}
      </div>

      {trips.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-[#D3D2CC] p-4 text-[11px] text-[#737A80]">No drives yet. Start a test drive; when you exit, the trip is saved here.</p>
      ) : (
        <>
          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <Bars title="Distance per drive (last 12)" unit="m" fmt={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)))}
              data={recent.map((t, i) => ({ label: `#${trips.length - recent.length + i + 1}`, value: t.distanceM, note: `${BODY_SPECS[t.model].name} · ${t.env} · ${date(t.at)}` }))} />
            <Bars title="Best lap per track session" unit="s" fmt={(v) => v.toFixed(0)}
              data={laps.slice(0, 12).reverse().map((t, i) => ({ label: `#${i + 1}`, value: t.bestLap, note: `${fmtLap(t.bestLap)} · ${BODY_SPECS[t.model].name} · ${t.laps} laps` }))} />
          </div>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[11.5px]">
              <caption className="sr-only">All saved test drives</caption>
              <thead><tr className="text-[10px] tracking-[.12em]"><th className="py-2">DATE</th><th>MODEL</th><th>ROUTE</th><th className="text-right">DISTANCE</th><th className="text-right">TIME</th><th className="text-right">TOP</th><th className="text-right">AVG</th><th className="text-right">LAPS / BEST</th></tr></thead>
              <tbody>
                {trips.map((t) => (
                  <tr key={t.id} className="border-t border-[#E4E3DE]">
                    <td className="py-2">{date(t.at)}</td><td>{BODY_SPECS[t.model].name}</td><td>{t.env}{t.auto ? " · auto" : ""}</td>
                    <td className="text-right tabular-nums">{(t.distanceM / 1000).toFixed(2)} km</td>
                    <td className="text-right tabular-nums">{Math.floor(t.seconds / 60)}:{String(Math.round(t.seconds % 60)).padStart(2, "0")}</td>
                    <td className="text-right tabular-nums">{Math.round(t.topKmh)} km/h</td>
                    <td className="text-right tabular-nums">{Math.round(avgKmh(t))} km/h</td>
                    <td className="text-right tabular-nums">{t.laps ? `${t.laps} / ${fmtLap(t.bestLap)}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="mt-3 text-[10.5px] leading-4 text-[#969A95]">Figures come from the visual driving simulation, not a real vehicle. Saved only in this browser and included in Settings → Full backup.</p>

      <ConfirmDialog open={confirm} title="Clear the trip log?" description={`All ${trips.length} saved drives will be removed from this browser. This cannot be undone.`}
        confirmLabel="Clear trip log" onConfirm={() => { onClear(); setConfirm(false); }} onCancel={() => setConfirm(false)} />
    </section>
  );
}
