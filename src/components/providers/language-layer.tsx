"use client";

/**
 * Phase 24 interface language. When Hindi is chosen, every visible English UI string
 * (text, aria-label, placeholder, title) that has an entry in the Hindi dictionary is
 * swapped in place, and a MutationObserver keeps new or re-rendered text translated.
 * Switching back to English restores the originals. Content marked
 * data-no-translate (and user-typed values) is never touched.
 */
import { useEffect } from "react";
import { useSettingsStore } from "@/store/settings-store";

const ATTRS = ["aria-label", "placeholder", "title"] as const;
const SKIP = "script,style,textarea,code,pre,[data-no-translate]";

type TextRec = { orig: string; set: string };

export function LanguageLayer() {
  const language = useSettingsStore((s) => s.language);
  const hydrated = useSettingsStore((s) => s.hydrated);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.lang = language;
    if (language !== "hi") return;
    let cancelled = false;
    let observer: MutationObserver | null = null;
    const texts = new Map<Text, TextRec>();
    const attrs = new Map<Element, Map<string, TextRec>>();

    // Wait until the page has fully loaded and React has hydrated every boundary:
    // translating server HTML before hydration would cause hydration mismatches.
    const settled = new Promise<void>((resolve) => {
      const idle = () => {
        const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
        if (ric) ric(() => resolve(), { timeout: 1200 }); else window.setTimeout(resolve, 400);
      };
      if (document.readyState === "complete") window.setTimeout(idle, 250);
      else window.addEventListener("load", () => window.setTimeout(idle, 250), { once: true });
    });
    void Promise.all([import("@/lib/i18n/hi"), settled]).then(([{ HI }]) => {
      if (cancelled) return;
      const dict = new Map(Object.entries(HI));
      const lookup = (raw: string) => {
        const core = raw.replace(/\s+/g, " ").trim();
        if (!core) return null;
        const hit = dict.get(core);
        if (!hit) return null;
        const lead = raw.match(/^\s*/)?.[0] ?? "", trail = raw.match(/\s*$/)?.[0] ?? "";
        return lead + hit + trail;
      };
      const doText = (n: Text) => {
        const p = n.parentElement;
        if (!p || p.closest(SKIP)) return;
        const rec = texts.get(n);
        const cur = n.nodeValue ?? "";
        if (rec && cur === rec.set) return; // our own write
        const tr = lookup(cur);
        if (tr === null) { if (rec) texts.delete(n); return; }
        texts.set(n, { orig: cur, set: tr });
        n.nodeValue = tr;
      };
      const doAttrs = (el: Element) => {
        if (el.closest(SKIP)) return;
        for (const a of ATTRS) {
          const cur = el.getAttribute(a);
          if (cur === null) continue;
          let m = attrs.get(el);
          const rec = m?.get(a);
          if (rec && cur === rec.set) continue;
          const tr = lookup(cur);
          if (tr === null) { m?.delete(a); continue; }
          if (!m) { m = new Map(); attrs.set(el, m); }
          m.set(a, { orig: cur, set: tr });
          el.setAttribute(a, tr);
        }
      };
      const walk = (root: Node) => {
        if (root.nodeType === Node.TEXT_NODE) { doText(root as Text); return; }
        if (root.nodeType !== Node.ELEMENT_NODE) return;
        doAttrs(root as Element);
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        let n: Node | null;
        while ((n = w.nextNode())) { if (n.nodeType === Node.TEXT_NODE) doText(n as Text); else doAttrs(n as Element); }
      };
      walk(document.body);
      observer = new MutationObserver((list) => {
        for (const m of list) {
          if (m.type === "characterData") doText(m.target as Text);
          else if (m.type === "attributes") doAttrs(m.target as Element);
          else m.addedNodes.forEach(walk);
        }
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      texts.forEach((r, n) => { if (n.isConnected && n.nodeValue === r.set) n.nodeValue = r.orig; });
      attrs.forEach((m, el) => m.forEach((r, a) => { if (el.isConnected && el.getAttribute(a) === r.set) el.setAttribute(a, r.orig); }));
    };
  }, [language, hydrated]);

  return null;
}
