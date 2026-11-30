import type { Track } from "./types";
export const formatTime = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const bpmOf = (track: Track) => track.manualBpm ?? track.bpm;
export const totalDuration = (tracks: Track[]) =>
  tracks.reduce((s, t) => s + t.duration, 0);
export function moveTrack(ids: string[], from: number, to: number): string[] {
  if (from < 0 || from >= ids.length || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}
export function download(text: string, name: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const MAX_FILE_SIZE = 200 * 1024 * 1024;
export function fileProblem(file: Pick<File, "name" | "size">): string | null {
  if (!/\.(mp3|wav)$/i.test(file.name))
    return "Obsługiwane formaty to MP3 i WAV.";
  if (file.size > MAX_FILE_SIZE) return "Plik przekracza limit 200 MB.";
  if (!file.size) return "Plik jest pusty.";
  return null;
}

/** Polish plural for "pozycja": 1 pozycja, 2–4 pozycje, 5+ pozycji (12–14 → pozycji). */
export const positionsLabel = (n: number) =>
  `${n} ${n === 1 ? "pozycja" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "pozycje" : "pozycji"}`;
