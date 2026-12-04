"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Keep production error reporting provider-ready without leaking details to visitors.
    console.error("KVL AUTO STUDIO route error", error);
  }, [error]);

  return (
    <main className="panel panel-pad max-w-2xl mx-auto">
      <div className="flex items-center gap-2 text-[#A65B50]"><AlertTriangle size={18}/><span className="kicker">UNEXPECTED ERROR</span></div>
      <h1 className="page-title mt-3">This view needs another try.</h1>
      <p className="page-subtitle">The page could not be displayed. Your current local demo state may not be recoverable after a refresh.</p>
      <button className="btn btn-primary mt-5" onClick={() => reset()}><RotateCcw size={13}/> Try again</button>
    </main>
  );
}
