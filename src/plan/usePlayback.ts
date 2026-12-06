import { useState } from "react";
import { useStore } from "../store";
import { audioStore } from "../services/storage";

/**
 * Kolejka odtwarzania planu: który utwór gra, co jest następne i poprzednie.
 * Pozycje bez pliku audio są pomijane przy odtwarzaniu całości.
 */
export function usePlayback() {
  const store = useStore();
  const [previewId, setPreviewId] = useState(""),
    /** Kolejka (cały plan) — pusta, gdy gramy pojedynczy utwór. */
    [queue, setQueue] = useState<string[]>([]),
    /** Pozycje kolejki, które mają zapisany plik (sprawdzane przy starcie). */
    [playable, setPlayable] = useState<string[]>([]);

  /** Które pozycje mają plik audio w tej przeglądarce. */
  async function withFiles(ids: string[]) {
    const found = await Promise.all(
      ids.map((id) => audioStore.get(id).then((f) => !!f, () => false)),
    );
    return ids.filter((_, i) => found[i]);
  }
  /** Odtwórz plan po kolei od wskazanej pozycji (pomija pozycje bez pliku). */
  async function playAll(ids: string[], startId?: string) {
    const files = await withFiles(ids);
    setQueue(ids);
    setPlayable(files);
    const from = startId ? ids.indexOf(startId) : 0;
    const first =
      startId && !files.includes(startId)
        ? startId // kliknięty wiersz bez pliku — pokaż „Wskaż plik”
        : ids.slice(from).find((id) => files.includes(id));
    if (!first) {
      setPreviewId(ids[0] || "");
      store.notify(
        "Żadna pozycja nie ma jeszcze pliku audio. Wskaż pliki (Dodaj → Pliki z komputera), żeby odtworzyć całość.",
      );
      return;
    }
    setPreviewId(first);
  }
  const step = (dir: 1 | -1) => {
    const order = queue.filter((id) => playable.includes(id) || id === previewId);
    const at = order.indexOf(previewId);
    return at < 0 ? undefined : order[at + dir];
  };
  return {
    previewId,
    preview: store.tracks.find((t) => t.id === previewId),
    queue,
    nextId: queue.length ? step(1) : undefined,
    prevId: queue.length ? step(-1) : undefined,
    playAll,
    /** Jeden utwór (bez kolejki). */
    playOne: (id: string) => {
      setQueue([]);
      setPreviewId(id);
    },
    /** Przejście do innej pozycji w kolejce. */
    jump: setPreviewId,
    stop: () => {
      setPreviewId("");
      setQueue([]);
    },
    /** Po podłączeniu pliku pozycja może być grana w kolejce. */
    markPlayable: (id: string) =>
      setPlayable((p) => (p.includes(id) ? p : [...p, id])),
  };
}
