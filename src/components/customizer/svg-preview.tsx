"use client";

import type { Trim, View, Wheel } from "@/components/customizer/options";

/** Original flat SVG illustration — used only when WebGL is unavailable. */


function WheelArt({ x, y, wheel, paint }: { x: number; y: number; wheel: Wheel; paint: string }) {
  const spokes = wheel === "Sport" ? 10 : wheel === "Classic" ? 5 : 6;
  return <g transform={`translate(${x} ${y})`}>
    <circle r="29" fill="#171B1D" stroke="#444A4B" strokeWidth="2"/>
    <circle r="21" fill="#8B9292" stroke="#C6C9C5" strokeWidth="2"/>
    <circle r="16" fill="#343B3E"/>
    {Array.from({ length: spokes }, (_, i) => <g key={i} transform={`rotate(${i * 360 / spokes})`}>
      <path d={wheel === "Aero" ? "M-2 -4 L-5 -15 Q0 -19 5 -15 L2 -4Z" : "M-2 -4 L-4 -17 L0 -20 L4 -17 L2 -4Z"} fill={wheel === "Classic" ? "#D7D7D0" : "#B9BFBC"} stroke="#707879" strokeWidth=".7"/>
    </g>)}
    <circle r="5" fill={paint} stroke="#D5D7D2" strokeWidth="1"/>
  </g>;
}

export function SvgVehiclePreview({ paint, wheel, view, trim }: { paint: string; wheel: Wheel; view: View; trim: Trim }) {
  const glass = "#263238";
  if (view === "Front") return <svg viewBox="0 0 620 330" className="w-full h-full" role="img" aria-label="Front view vehicle illustration">
    <ellipse cx="310" cy="276" rx="190" ry="24" fill="#20252A" opacity=".12"/>
    <path d="M170 240 Q172 170 220 133 Q250 108 310 108 Q370 108 400 133 Q448 170 450 240 L428 266 L192 266Z" fill={paint} stroke="#62696A" strokeWidth="3"/>
    <path d="M222 144 Q246 119 310 119 Q374 119 398 144 L423 218 L197 218Z" fill={glass} stroke="#AAB0AE" strokeWidth="3"/>
    <path d="M310 121 V215" stroke="#899292" strokeWidth="2"/>
    <path d="M183 225 Q310 209 437 225 L430 253 Q310 267 190 253Z" fill={paint} stroke="#62696A" strokeWidth="2"/>
    <path d="M205 228 Q310 220 415 228" stroke="#E8E7DF" strokeWidth="4" opacity=".8"/>
    <rect x="174" y="204" width="36" height="18" rx="8" fill="#F3E9CF"/><rect x="410" y="204" width="36" height="18" rx="8" fill="#F3E9CF"/>
    <path d="M256 257 H364" stroke="#252A2D" strokeWidth="7" strokeLinecap="round"/>
    <rect x="284" y="243" width="52" height="8" rx="4" fill="#252A2D"/>
    <WheelArt x={194} y={258} wheel={wheel} paint={paint}/><WheelArt x={426} y={258} wheel={wheel} paint={paint}/>
    <path d="M226 174 Q310 165 394 174" stroke="#E5E3DB" strokeWidth="2" opacity=".45"/>
  </svg>;
  if (view === "Rear") return <svg viewBox="0 0 620 330" className="w-full h-full" role="img" aria-label="Rear view vehicle illustration">
    <ellipse cx="310" cy="276" rx="190" ry="24" fill="#20252A" opacity=".12"/>
    <path d="M170 240 Q172 170 220 133 Q250 108 310 108 Q370 108 400 133 Q448 170 450 240 L428 266 L192 266Z" fill={paint} stroke="#62696A" strokeWidth="3"/>
    <path d="M222 144 Q246 119 310 119 Q374 119 398 144 L423 218 L197 218Z" fill={glass} stroke="#AAB0AE" strokeWidth="3"/>
    <path d="M310 121 V215" stroke="#899292" strokeWidth="2"/>
    <path d="M183 225 Q310 209 437 225 L430 253 Q310 267 190 253Z" fill={paint} stroke="#62696A" strokeWidth="2"/>
    <rect x="176" y="218" width="66" height="20" rx="7" fill="#8B3937"/><rect x="378" y="218" width="66" height="20" rx="7" fill="#8B3937"/>
    <path d="M255 258 H365" stroke="#252A2D" strokeWidth="8" strokeLinecap="round"/>
    <rect x="284" y="240" width="52" height="9" rx="4" fill="#252A2D"/>
    <WheelArt x={194} y={258} wheel={wheel} paint={paint}/><WheelArt x={426} y={258} wheel={wheel} paint={paint}/>
  </svg>;
  if (view === "Top") return <svg viewBox="0 0 620 330" className="w-full h-full" role="img" aria-label="Top view vehicle illustration">
    <ellipse cx="310" cy="165" rx="105" ry="150" fill="#20252A" opacity=".1"/>
    <path d="M250 22 Q310 2 370 22 L405 75 L405 253 L370 308 Q310 328 250 308 L215 253 L215 75Z" fill={paint} stroke="#62696A" strokeWidth="3"/>
    <path d="M244 75 Q310 53 376 75 L382 130 L238 130Z" fill={glass} stroke="#AAB0AE" strokeWidth="3"/>
    <path d="M238 140 H382 V223 H238Z" fill={trim==="Ivory"?"#D8D0BE":trim==="Saddle"?"#87664D":"#3D4446"} stroke="#777E7C" strokeWidth="2"/>
    <path d="M244 232 Q310 246 376 232 L365 277 Q310 297 255 277Z" fill={glass} stroke="#AAB0AE" strokeWidth="3"/>
    <path d="M310 75 V255" stroke="#FFFFFF" opacity=".2" strokeWidth="2"/>
    {[80,245].map(y=><g key={y}><rect x="195" y={y} width="32" height="54" rx="12" fill="#252A2D"/><rect x="393" y={y} width="32" height="54" rx="12" fill="#252A2D"/></g>)}
    <path d="M260 35 H360" stroke="#E9E8E1" opacity=".6" strokeWidth="4"/>
  </svg>;
  return <svg viewBox="0 0 720 330" className="w-full h-full" role="img" aria-label="Side view vehicle illustration">
    <defs><linearGradient id="bodyShade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".3"/><stop offset=".5" stopColor="#FFFFFF" stopOpacity="0"/><stop offset="1" stopColor="#111111" stopOpacity=".16"/></linearGradient></defs>
    <ellipse cx="360" cy="270" rx="280" ry="25" fill="#20252A" opacity=".12"/>
    <path d="M82 225 Q100 190 162 179 L235 163 Q273 100 337 91 L452 91 Q510 102 557 169 L625 189 Q649 201 650 229 L638 253 L94 253Z" fill={paint} stroke="#60696B" strokeWidth="2.5"/>
    <path d="M253 158 Q288 105 342 102 L448 102 Q491 111 531 166Z" fill={glass} stroke="#A8B0AE" strokeWidth="2.5"/>
    <path d="M389 103 L391 163 M252 160 L535 167" stroke="#899393" strokeWidth="2"/>
    <path d="M99 220 Q360 207 638 220 L638 246 Q360 261 95 246Z" fill="url(#bodyShade)"/>
    <path d="M110 224 H625" stroke="#F3F1E9" strokeWidth="2" opacity=".45"/>
    <path d="M549 178 L621 194" stroke="#F4EBD7" strokeWidth="5" strokeLinecap="round"/>
    <path d="M84 215 L128 210" stroke="#8B3937" strokeWidth="7" strokeLinecap="round"/>
    <rect x="335" y="177" width="42" height="4" rx="2" fill="#E4E2D9" opacity=".8"/>
    <path d="M421 178 H470" stroke="#E4E2D9" strokeWidth="3" opacity=".8"/>
    <path d="M185 183 L180 198 M559 184 L570 198" stroke="#60696B" strokeWidth="2"/>
    <WheelArt x={208} y={248} wheel={wheel} paint={paint}/><WheelArt x={555} y={248} wheel={wheel} paint={paint}/>
    <path d="M127 253 H633" stroke="#303639" strokeWidth="4" opacity=".7"/>
  </svg>;
}

