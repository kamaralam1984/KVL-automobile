import type { Metadata } from "next";
import "./globals.css";
import "./hardware.css";
import "./metal.css";
import { AppShell } from "@/components/layout/app-shell";
import { StoreHydration } from "@/components/providers/store-hydration";
import { LanguageLayer } from "@/components/providers/language-layer";
import { PwaRegister } from "@/components/providers/pwa-register";

export const metadata: Metadata = {
  title: {
    default: "KVL AUTO STUDIO",
    template: "%s | KVL AUTO STUDIO",
  },
  description: "A precision automotive studio for vehicle controls, simulation, configuration and ownership planning.",
  applicationName: "KVL AUTO STUDIO",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><StoreHydration /><LanguageLayer /><PwaRegister /><AppShell>{children}</AppShell></body></html>;
}
