const DB = "playlistlab-audio-v1";
async function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function operation<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("files", mode);
    const req = action(tx.objectStore("files"));
    let result: T;
    req.onsuccess = () => {
      result = req.result;
    };
    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Nie można zapisać pliku."));
    };
  });
}
// New files stay in memory for this session. Previously saved files remain readable.
const sessionFiles = new Map<string, File>();
export const audioStore = {
  put: async (id: string, file: File) => {
    sessionFiles.set(id, file);
  },
  get: async (id: string) =>
    sessionFiles.get(id) ??
    (await operation<File | undefined>("readonly", (s) => s.get(id))),
  remove: async (id: string) => {
    sessionFiles.delete(id);
    await operation("readwrite", (s) => s.delete(id));
  },
};
export async function inspectAudio(file: File): Promise<number> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...bytes);
  const isWav =
    signature.startsWith("RIFF") && signature.slice(8, 12) === "WAVE";
  const isMp3 =
    signature.startsWith("ID3") ||
    (bytes[0] === 255 && (bytes[1] & 224) === 224);
  if (/\.wav$/i.test(file.name) ? !isWav : !isMp3)
    throw new Error("Zawartość pliku nie odpowiada formatowi MP3/WAV.");
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = () => {
      clearTimeout(timer);
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error("Nie udało się odczytać długości nagrania."));
    }, 10000);
    audio.onloadedmetadata = () => {
      const duration = audio.duration;
      done();
      if (!Number.isFinite(duration) || duration <= 0)
        reject(new Error("Nieprawidłowy czas nagrania."));
      else if (duration > 86400)
        reject(new Error("Plik przekracza długość 24 godzin."));
      else resolve(duration);
    };
    audio.onerror = () => {
      done();
      reject(new Error("Nie można odtworzyć tego pliku."));
    };
    audio.src = url;
  });
}
