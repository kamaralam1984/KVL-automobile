"use client";

import type { CSSProperties, ReactNode } from "react";

export type LedColor = "green" | "amber" | "red" | "white" | "blue";

const LED_VAR: Record<LedColor, string> = {
  green: "var(--led-green)",
  amber: "var(--led-amber)",
  red: "var(--led-red)",
  white: "var(--led-white)",
  blue: "var(--led-blue)",
};

/**
 * Indicator lamp. Status is always repeated in `label` text, so colour is never the
 * only signal (WCAG 1.4.1).
 */
export function Led({ color = "green", on, blink = false, size = 10, label, labelClassName }: {
  color?: LedColor; on: boolean; blink?: boolean; size?: number; label?: ReactNode; labelClassName?: string;
}) {
  const lamp = (
    <span className="hw-led" data-on={on} data-blink={blink} style={{ width: size, height: size, ["--led-color" as string]: LED_VAR[color] } as CSSProperties} aria-hidden>
      <span className="hw-led-lens" />
    </span>
  );
  if (!label) return lamp;
  return (
    <span className="inline-flex items-center gap-2.5">
      {lamp}
      <span className={labelClassName ?? "font-mono text-[11px] tracking-[.08em] text-[#3B4043]"}>{label}</span>
    </span>
  );
}

/** Panel plate with corner screws and an optional engraved title strip. */
export function Plate({ title, code, status, children, className = "", screws = true, as: Tag = "section" }: {
  title?: string; code?: string; status?: ReactNode; children: ReactNode; className?: string; screws?: boolean; as?: "section" | "div" | "article";
}) {
  return (
    <Tag className={`panel ${className}`}>
      {screws && (
        <>
          <span className="hw-screw left-2.5 top-2.5" style={{ ["--screw-rot" as string]: "20deg" } as CSSProperties} aria-hidden />
          <span className="hw-screw right-2.5 top-2.5" style={{ ["--screw-rot" as string]: "65deg" } as CSSProperties} aria-hidden />
          <span className="hw-screw bottom-2.5 left-2.5" style={{ ["--screw-rot" as string]: "110deg" } as CSSProperties} aria-hidden />
          <span className="hw-screw bottom-2.5 right-2.5" style={{ ["--screw-rot" as string]: "5deg" } as CSSProperties} aria-hidden />
        </>
      )}
      {(title || status) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-7 pt-6">
          <div className="flex items-center gap-3">
            {code && <span className="hw-plate-label">{code}</span>}
            {title && <h2 className="section-title">{title}</h2>}
          </div>
          {status}
        </div>
      )}
      <div className={title || status ? "px-7 pb-7 pt-5" : "p-7"}>{children}</div>
    </Tag>
  );
}

/** Bat-handle toggle switch. role="switch" with ON/OFF legends and optional pilot LED. */
export function ToggleSwitch({ label, checked, onChange, led, onLabel = "ON", offLabel = "OFF", hideLabel = false }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; led?: LedColor; onLabel?: string; offLabel?: string; hideLabel?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-col items-center gap-1">
        <span className="hw-toggle-legend" aria-hidden>{onLabel}</span>
        <button type="button" role="switch" aria-checked={checked} aria-label={label} className="hw-toggle" onClick={() => onChange(!checked)}>
          <span className="hw-toggle-plate" />
          <span className="hw-toggle-nut" />
          <span className="hw-toggle-bat" />
        </button>
        <span className="hw-toggle-legend" aria-hidden>{offLabel}</span>
      </div>
      {(!hideLabel || led) && (
        <div className="flex flex-col gap-1.5">
          {!hideLabel && <span className="control-label">{label}</span>}
          {led && <Led color={led} on={checked} label={checked ? onLabel : offLabel} />}
        </div>
      )}
    </div>
  );
}

/** Illuminated key. Latching keys expose aria-pressed; momentary keys use `lit` for the lamp. */
export function PushKey({ children, pressed, lit, onClick, label, lamp = "amber", tone = "dark", className = "", disabled, onPointerDown, onPointerUp }: {
  children: ReactNode; pressed?: boolean; lit?: boolean; onClick?: () => void; label?: string; lamp?: LedColor;
  tone?: "dark" | "light"; className?: string; disabled?: boolean;
  onPointerDown?: () => void; onPointerUp?: () => void;
}) {
  return (
    <button
      type="button"
      className={`hw-key ${tone === "light" ? "hw-key-light" : ""} ${className}`}
      aria-pressed={pressed}
      aria-label={label}
      data-lit={lit}
      disabled={disabled}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ ["--lamp" as string]: LED_VAR[lamp] } as CSSProperties}
    >
      <span className="hw-key-lamp" aria-hidden />
      <span className="mt-1.5">{children}</span>
    </button>
  );
}

/** Emergency-stop style mushroom button. Used only to stop a *simulation*. */
export function EStopButton({ onPress, label = "Stop simulation", disabled }: { onPress: () => void; label?: string; disabled?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" className="hw-estop" onClick={onPress} aria-label={label} disabled={disabled}>
        <span className="hw-estop-collar">
          <svg viewBox="0 0 92 92" aria-hidden>
            <defs><path id="estop-arc" d="M 14 46 A 32 32 0 0 1 78 46" /></defs>
            <text fontSize="7.5" fontWeight="800" fontFamily="DM Mono, monospace" letterSpacing="1.6" fill="#3A2C05">
              <textPath href="#estop-arc" startOffset="50%" textAnchor="middle">SIM STOP</textPath>
            </text>
          </svg>
        </span>
        <span className="hw-estop-head" />
      </button>
      <span className="control-label">{label}</span>
    </div>
  );
}

export type IgnitionPosition = "OFF" | "ACC" | "ON" | "START";
const IGN_POSITIONS: IgnitionPosition[] = ["OFF", "ACC", "ON", "START"];
const IGN_ANGLE: Record<IgnitionPosition, number> = { OFF: -60, ACC: -20, ON: 20, START: 60 };

/**
 * Ignition key switch. START is momentary: it calls onStart and springs back to ON,
 * just like a real barrel. Arrow keys move between positions.
 */
export function IgnitionSwitch({ position, onChange, onStart }: {
  position: IgnitionPosition; onChange: (p: IgnitionPosition) => void; onStart?: () => void;
}) {
  const go = (p: IgnitionPosition) => {
    if (p === "START") {
      onChange("START");
      onStart?.();
      window.setTimeout(() => onChange("ON"), 450);
    } else onChange(p);
  };
  const idx = IGN_POSITIONS.indexOf(position);
  const labelPos: Record<IgnitionPosition, string> = { OFF: "-left-3 top-[34px]", ACC: "left-[24px] -top-1", ON: "right-[30px] -top-1", START: "-right-6 top-[34px]" };

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="hw-ignition"
        role="slider"
        tabIndex={0}
        aria-label="Ignition key (simulated)"
        aria-valuemin={0}
        aria-valuemax={3}
        aria-valuenow={idx}
        aria-valuetext={position}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); go(IGN_POSITIONS[Math.min(3, idx + 1)]); }
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); go(IGN_POSITIONS[Math.max(0, idx - 1)]); }
        }}
      >
        <div className="hw-ignition-bezel" />
        <div className="hw-ignition-barrel" />
        <div className="hw-ignition-key" style={{ transform: `rotate(${IGN_ANGLE[position]}deg)`, ["--key-lamp" as string]: position === "OFF" ? 0 : 1 } as CSSProperties} />
        {IGN_POSITIONS.map((p) => (
          <button key={p} type="button" tabIndex={-1} className={`hw-ignition-pos ${labelPos[p]}`} data-active={position === p} onClick={() => go(p)}>
            {p}
          </button>
        ))}
      </div>
      <span className="control-label">Ignition</span>
    </div>
  );
}

/** Circular connector. Shows link state honestly: the studio never has a vehicle connected. */
export function ConnectorPort({ pins = 5, connected = false }: { pins?: number; connected?: boolean }) {
  return (
    <span className="hw-port" aria-hidden>
      <span className="hw-port-socket">
        {Array.from({ length: pins }, (_, i) => {
          const a = (i / pins) * Math.PI * 2 - Math.PI / 2;
          return <span key={i} className="hw-port-pin" style={{ left: `calc(50% + ${(Math.cos(a) * 9).toFixed(2)}px - 2px)`, top: `calc(50% + ${(Math.sin(a) * 9).toFixed(2)}px - 2px)`, opacity: connected ? 1 : 0.55 }} />;
        })}
      </span>
    </span>
  );
}
