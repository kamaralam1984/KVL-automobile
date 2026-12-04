/**
 * Local library of user-imported 3D car models (.glb), kept in this browser's IndexedDB.
 * Nothing is uploaded anywhere. The person importing a file confirms they have the right
 * to use it; manufacturer names and logos stay exactly as they are in their file.
 */

export type ImportedModelMeta = {
  id: string;
  name: string;
  maker: string;
  licence: string;
  fileName: string;
  size: number;
  addedAt: string;
  /** Turn applied so the model's nose points forward, degrees (multiple of 90). */
  yawDeg: number;
  /** Overall length the model is scaled to, metres. */
  lengthM: number;
};

export const MODEL_LIMITS = { maxBytes: 150 * 1024 * 1024, maxModels: 24, minLength: 2.5, maxLength: 7 } as const;

const DB_NAME = "kvl-model-library";
const META = "meta";
const FILES = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("This browser has no IndexedDB storage.")); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" });
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open the model library."));
  });
}

function done(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Model library write failed."));
    tx.onabort = () => reject(tx.error ?? new Error("Model library write was aborted."));
  });
}

const clampText = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Validates a stored record; returns null for anything malformed. */
export function sanitizeMeta(v: unknown): ImportedModelMeta | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const id = clampText(r.id, 64);
  const name = clampText(r.name, 80);
  if (!id || !name) return null;
  const yaw = Number(r.yawDeg);
  const len = Number(r.lengthM);
  return {
    id, name,
    maker: clampText(r.maker, 60),
    licence: clampText(r.licence, 160),
    fileName: clampText(r.fileName, 120),
    size: Number.isFinite(Number(r.size)) ? Math.max(0, Number(r.size)) : 0,
    addedAt: clampText(r.addedAt, 40),
    yawDeg: Number.isFinite(yaw) ? (((Math.round(yaw / 90) * 90) % 360) + 360) % 360 : 0,
    lengthM: Number.isFinite(len) ? Math.min(MODEL_LIMITS.maxLength, Math.max(MODEL_LIMITS.minLength, len)) : 4.6,
  };
}

export async function listModels(): Promise<ImportedModelMeta[]> {
  const db = await open();
  try {
    const tx = db.transaction(META, "readonly");
    const req = tx.objectStore(META).getAll();
    const rows = await new Promise<unknown[]>((res, rej) => { req.onsuccess = () => res(req.result as unknown[]); req.onerror = () => rej(req.error); });
    return rows.map(sanitizeMeta).filter((m): m is ImportedModelMeta => m !== null).sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  } finally { db.close(); }
}

export async function getModelFile(id: string): Promise<Blob | null> {
  const db = await open();
  try {
    const tx = db.transaction(FILES, "readonly");
    const req = tx.objectStore(FILES).get(id);
    const v = await new Promise<unknown>((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
    return v instanceof Blob ? v : null;
  } finally { db.close(); }
}

/** Checks the GLB magic number so non-model files are refused before parsing. */
export async function isGlb(file: Blob) {
  if (file.size < 20) return false;
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return head[0] === 0x67 && head[1] === 0x6c && head[2] === 0x54 && head[3] === 0x46; // "glTF"
}

export async function addModel(file: File, info: { name: string; maker: string; licence: string }): Promise<ImportedModelMeta> {
  if (file.size > MODEL_LIMITS.maxBytes) throw new Error(`File is larger than ${MODEL_LIMITS.maxBytes / 1024 / 1024} MB.`);
  if (!(await isGlb(file))) throw new Error("This is not a binary glTF (.glb) file.");
  const existing = await listModels();
  if (existing.length >= MODEL_LIMITS.maxModels) throw new Error(`The library holds at most ${MODEL_LIMITS.maxModels} models. Remove one first.`);
  const meta = sanitizeMeta({
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `m${Date.now()}${Math.round(Math.random() * 1e6)}`,
    name: info.name, maker: info.maker, licence: info.licence,
    fileName: file.name, size: file.size, addedAt: new Date().toISOString(), yawDeg: 0, lengthM: 4.6,
  });
  if (!meta) throw new Error("Please give the model a name.");
  const db = await open();
  try {
    const tx = db.transaction([META, FILES], "readwrite");
    tx.objectStore(META).put(meta);
    tx.objectStore(FILES).put(file, meta.id);
    await done(tx);
  } finally { db.close(); }
  return meta;
}

export async function updateModel(meta: ImportedModelMeta) {
  const clean = sanitizeMeta(meta);
  if (!clean) return;
  const db = await open();
  try {
    const tx = db.transaction(META, "readwrite");
    tx.objectStore(META).put(clean);
    await done(tx);
  } finally { db.close(); }
}

export async function deleteModel(id: string) {
  const db = await open();
  try {
    const tx = db.transaction([META, FILES], "readwrite");
    tx.objectStore(META).delete(id);
    tx.objectStore(FILES).delete(id);
    await done(tx);
  } finally { db.close(); }
}
