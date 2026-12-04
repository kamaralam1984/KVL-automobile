/**
 * Phase 25 full backup: every "kvl-" entry this app keeps in localStorage (settings,
 * garage, finance, maintenance, saved looks) in one JSON file, and a validated restore.
 * Imported 3D model files (IndexedDB, possibly hundreds of MB) are not included.
 */
export const BACKUP_APP = "kvl-auto-studio";
export const BACKUP_VERSION = 2;
const MAX_BYTES = 5 * 1024 * 1024;

export type Backup = { app: typeof BACKUP_APP; version: number; exportedAt: string; data: Record<string, string> };

export function createBackup(): Backup {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("kvl-")) data[k] = localStorage.getItem(k) ?? "";
  }
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

/** Parses and validates a backup file; throws a readable error if it is not one. */
export function parseBackup(text: string): Backup {
  if (text.length > MAX_BYTES) throw new Error("The file is too large to be a KVL backup.");
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("The file is not valid JSON."); }
  const r = raw as Partial<Backup>;
  if (!r || r.app !== BACKUP_APP || typeof r.data !== "object" || r.data === null) throw new Error("This is not a KVL AUTO STUDIO backup file.");
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(r.data)) {
    if (!/^kvl-[a-z0-9-]{1,40}$/.test(k) || typeof v !== "string") continue;
    try { JSON.parse(v); } catch { continue; } // every stored value is JSON
    data[k] = v;
  }
  if (Object.keys(data).length === 0) throw new Error("The backup contains no KVL data.");
  return { app: BACKUP_APP, version: Number(r.version) || 1, exportedAt: typeof r.exportedAt === "string" ? r.exportedAt.slice(0, 40) : "", data };
}

/** Replaces this browser's KVL data with the backup (stores sanitise values on load). */
export function applyBackup(b: Backup) {
  const old: string[] = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith("kvl-")) old.push(k); }
  old.forEach((k) => localStorage.removeItem(k));
  Object.entries(b.data).forEach(([k, v]) => localStorage.setItem(k, v));
}

export const backupSummary = (b: Backup) => Object.keys(b.data).map((k) => k.replace(/^kvl-/, "")).join(", ");
