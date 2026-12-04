"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSettingsStore } from "@/store/settings-store";
import { HelpButton } from "@/components/layout/help-center";
import { CarFront, CircleGauge, SlidersHorizontal, Zap, Route, Wallet, Wrench, GitCompareArrows, Warehouse, Settings, Gauge, LayoutDashboard } from "lucide-react";
const groups=[{label:"STUDIO",items:[["Overview","/",LayoutDashboard],["Digital Dashboard","/dashboard",Gauge],["Peripheral Bench","/knob-playground",SlidersHorizontal]]},{label:"VEHICLE LAB",items:[["Engine Studio","/engine",CircleGauge],["EV Control","/ev",Zap],["3D Customizer","/customizer",CarFront],["Driving Simulator","/driving",Route]]},{label:"OWNERSHIP",items:[["Finance","/finance",Wallet],["Maintenance","/maintenance",Wrench],["Compare","/compare",GitCompareArrows],["My Garage","/garage",Warehouse]]} ] as const;
export function AppShell({children}:{children:React.ReactNode}){
 const path=usePathname();
 const language=useSettingsStore((s)=>s.language);
 const setLanguage=useSettingsStore((s)=>s.update);
 return <div className="shell"><aside className="sidebar">
  <Link href="/" className="brand no-underline text-inherit"><div className="brand-mark">KVL</div><div><div className="brand-name">AUTO STUDIO</div><div className="brand-sub">PRECISION IN MOTION</div></div></Link>
  <nav aria-label="Studio modules" className="nav-root flex flex-col gap-7">{groups.map(g=><div className="nav-group" key={g.label}><div className="nav-label">{g.label}</div>{g.items.map(([label,href,Icon])=><Link key={href} href={href} aria-current={path===href?"page":undefined} className={`nav-link ${path===href?"active":""}`}><Icon size={16} strokeWidth={1.7}/>{label}</Link>)}</div>)}<Link href="/settings" className={`nav-link nav-mobile-only ${path==="/settings"?"active":""}`}><Settings size={16} strokeWidth={1.7}/>Settings</Link></nav>
  <div className="nav-foot mt-auto flex flex-col gap-2"><Link href="/settings" className={`nav-link ${path==="/settings"?"active":""}`}><Settings size={16}/>Settings</Link><div className="sidebar-foot"><div className="flex items-center gap-2"><span className="status-dot"/><span className="text-[10px] font-bold">STUDIO MODE</span></div><p className="text-[9px] text-[#858A87] leading-relaxed mt-2 mb-0">Local simulation environment · No vehicle connected</p></div></div>
 </aside><main className="main"><header className="topbar"><div><div className="eyebrow">KVL / AUTOMOTIVE SYSTEMS</div><div className="text-[11px] text-[#737A80] mt-1">Engineering your drive experience</div></div><div className="flex items-center gap-3"><HelpButton /><div role="group" aria-label="Language / भाषा" data-tour="language" data-no-translate className="flex overflow-hidden rounded-full border border-[#DCDDD8] bg-white text-[11px] font-semibold">{([["en","EN"],["hi","हिंदी"]] as const).map(([v,l])=><button key={v} type="button" lang={v} aria-pressed={language===v} onClick={()=>setLanguage("language",v)} className={`px-3 py-1.5 ${language===v?"bg-[#20252A] text-white":"text-[#5F666B] hover:bg-[#F4F3EF]"}`}>{l}</button>)}</div><div className="w-8 h-8 rounded-full border border-[#DCDDD8] bg-white grid place-items-center text-[10px] font-bold">KA</div></div></header>{children}</main></div>
}
