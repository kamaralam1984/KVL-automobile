"use client";

/**
 * Phase 35 voice control: listens with the browser's speech recognition (Chrome, Edge,
 * Safari) in English (en-IN) or Hindi (hi-IN) and turns short phrases into studio actions.
 * Off until the user turns it on. Note: in Chrome/Edge the audio is processed by the
 * browser vendor's speech service, so the UI says so before starting.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceAction =
  | "startDrive" | "stopDrive" | "lightsOn" | "lightsOff" | "doorsOpen" | "doorsClose"
  | "autoOn" | "autoOff" | "rainOn" | "rainOff" | "hazardsOn" | "hazardsOff" | "camera"
  | "gearR" | "gearD" | "gearP" | "gearN" | "leftInd" | "rightInd" | "indOff"
  | "routeCity" | "routeTrack" | "routeDesert" | "routeGarage" | "brakesOn" | "brakesOff";

/** Phrase patterns (English, Hinglish, Hindi) → action. First match wins. */
const RULES: [RegExp, VoiceAction][] = [
  [/(stop|exit|end|band|bandh|बंद)\s*(the\s*)?(drive|driving|ड्राइव)|(drive|ड्राइव)\s*(band|बंद)/i, "stopDrive"],
  [/(start|begin|shuru|chalu|चालू|शुरू)\s*(the\s*)?(drive|driving|ड्राइव)|(drive|ड्राइव|gaadi|gadi|गाड़ी)\s*(shuru|chalao|chalu|शुरू|चलाओ)/i, "startDrive"],
  [/(auto\s*pilot|autopilot|auto mode|ऑटोपायलट|ऑटो)\s*(off|band|बंद)|(band|बंद)\s*(auto|ऑटो)/i, "autoOff"],
  [/(auto\s*pilot|autopilot|auto mode|ऑटोपायलट|ऑटो)/i, "autoOn"],
  [/(light|lights|headlight|headlights|batti|लाइट|बत्ती)\s*(off|band|bujhao|बंद|बुझाओ)/i, "lightsOff"],
  [/(light|lights|headlight|headlights|batti|लाइट|बत्ती)\s*(on|jalao|chalu|जलाओ|चालू)|(turn on|switch on)\s*(the\s*)?(light|headlight)/i, "lightsOn"],
  [/(close|band|बंद)\s*(the\s*)?(door|doors|darwaza|darwaja|दरवाज़ा|दरवाजा)|(door|doors|darwaza|darwaja|दरवाज़ा|दरवाजा)\s*(band|close|बंद)/i, "doorsClose"],
  [/(open|kholo|खोलो)\s*(the\s*)?(door|doors|darwaza|darwaja|दरवाज़ा|दरवाजा)|(door|doors|darwaza|darwaja|दरवाज़ा|दरवाजा)\s*(open|kholo|खोलो)/i, "doorsOpen"],
  [/(rain|barish|baarish|बारिश)\s*(off|band|stop|बंद)/i, "rainOff"],
  [/(rain|barish|baarish|बारिश)/i, "rainOn"],
  [/(hazard|hazards|हैज़र्ड|खतरा)\s*(off|band|बंद)/i, "hazardsOff"],
  [/(hazard|hazards|हैज़र्ड)/i, "hazardsOn"],
  [/(brake light|brake lights|ब्रेक लाइट)\s*(off|band|बंद)/i, "brakesOff"],
  [/(brake light|brake lights|ब्रेक लाइट)/i, "brakesOn"],
  [/(left|baya|baayan|bayan|बायाँ|बाएं|बाएँ)\s*(indicator|इंडिकेटर)/i, "leftInd"],
  [/(right|daya|daayan|dayan|दायाँ|दाएं|दाएँ)\s*(indicator|इंडिकेटर)/i, "rightInd"],
  [/(indicator|इंडिकेटर)\s*(off|band|बंद)/i, "indOff"],
  [/(reverse|piche|peeche|pichhe|रिवर्स|पीछे)/i, "gearR"],
  [/(park|पार्क)/i, "gearP"],
  [/(neutral|न्यूट्रल)/i, "gearN"],
  [/(drive gear|forward|aage|आगे|ड्राइव गियर)/i, "gearD"],
  [/(camera|कैमरा)/i, "camera"],
  [/(city|shahar|sheher|शहर|सिटी)/i, "routeCity"],
  [/(track|ट्रैक|race)/i, "routeTrack"],
  [/(desert|registan|रेगिस्तान|डेज़र्ट)/i, "routeDesert"],
  [/(garage|गैराज)/i, "routeGarage"],
];

export function parseVoice(text: string): VoiceAction | null {
  const t = text.trim().toLowerCase();
  for (const [re, a] of RULES) if (re.test(t)) return a;
  return null;
}

type Rec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };

export function voiceSupported() {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function useVoice(lang: "en" | "hi", onAction: (a: VoiceAction, heard: string) => void) {
  const [on, setOn] = useState(false);
  const [heard, setHeard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const cb = useRef(onAction);
  cb.current = onAction;
  const want = useRef(false);

  const stop = useCallback(() => { want.current = false; setOn(false); rec.current?.abort(); rec.current = null; }, []);
  const start = useCallback(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) { setError("This browser has no speech recognition. Try Chrome or Edge."); return; }
    const r = new Ctor();
    r.lang = lang === "hi" ? "hi-IN" : "en-IN";
    r.continuous = true; r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res.isFinal) continue;
        const text = res[0].transcript;
        setHeard(text);
        const a = parseVoice(text);
        if (a) cb.current(a, text);
      }
    };
    r.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { setError("Microphone permission was denied."); want.current = false; setOn(false); } };
    r.onend = () => { if (want.current) { try { r.start(); } catch { /* restarting too fast */ } } };
    rec.current = r; want.current = true; setError(null);
    try { r.start(); setOn(true); } catch { setError("Could not start listening."); }
  }, [lang]);

  useEffect(() => () => { want.current = false; rec.current?.abort(); }, []);
  useEffect(() => { if (on) { stop(); start(); } // restart in the new language
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
  return { on, heard, error, start, stop };
}
