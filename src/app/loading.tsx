export default function Loading() {
  return (
    <main className="panel panel-pad" aria-live="polite" aria-busy="true">
      <div className="kicker">KVL AUTO STUDIO</div>
      <div className="mt-4 h-2 w-40 rounded-full bg-[#E7E6E0] overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-[#A58B62] animate-pulse" />
      </div>
      <p className="text-xs text-[#737A80] mt-3">Preparing studio view…</p>
    </main>
  );
}
