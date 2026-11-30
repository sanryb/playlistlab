import type { EnergyProfile, Track } from "./types";
export const formatTime = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const bpmOf = (track: Track) => track.manualBpm ?? track.bpm;
export const totalDuration = (tracks: Track[]) =>
  tracks.reduce((s, t) => s + t.duration, 0);
export const averageBpm = (tracks: Track[]) => {
  const values = tracks.map(bpmOf).filter((n): n is number => n !== null);
  return values.length
    ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
    : null;
};
export const profileNames = {
  rising: "Narastająca energia",
  steady: "Stała energia",
  wave: "Fala",
};
export function targetAt(profile: EnergyProfile, position: number): number {
  const t = Math.max(0, Math.min(1, position));
  if (profile.kind === "steady") return profile.peak;
  if (profile.kind === "rising")
    return profile.start + (profile.end - profile.start) * t;
  return t <= 0.6
    ? profile.start + ((profile.peak - profile.start) * t) / 0.6
    : profile.peak + ((profile.end - profile.peak) * (t - 0.6)) / 0.4;
}
export function moveTrack(ids: string[], from: number, to: number): string[] {
  if (from < 0 || from >= ids.length || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}
function cosineDistance(a: number[], b: number[]): number | null {
  if (a.length !== b.length || !a.length) return null;
  const aa = Math.hypot(...a),
    bb = Math.hypot(...b);
  if (!aa || !bb) return null;
  return Math.max(
    0,
    Math.min(1, (1 - a.reduce((s, n, i) => s + n * b[i], 0) / (aa * bb)) / 2),
  );
}
/** Uses only features actually present. Audio embeddings are supplied by the backend. */
export function suggestOrder(
  tracks: Track[],
  audioWeight = 0.7,
  profile?: EnergyProfile,
): Track[] {
  if (tracks.length < 2) return [...tracks];
  const remaining = [...tracks];
  const result: Track[] = [];
  if (!profile || profile.lockFirst) result.push(remaining.shift()!);
  while (remaining.length) {
    const previous = result.at(-1);
    const position = result.length / Math.max(1, tracks.length - 1);
    const costs = remaining.map((track, index) => {
      let sum = 0,
        weight = 0;
      if (previous) {
        const a = bpmOf(previous),
          b = bpmOf(track);
        if (a !== null && b !== null) {
          sum += (1 - audioWeight) * Math.min(Math.abs(a - b) / 40, 1);
          weight += 1 - audioWeight;
        }
        if (previous.embedding && track.embedding) {
          const d = cosineDistance(previous.embedding, track.embedding);
          if (d !== null) {
            sum += audioWeight * d;
            weight += audioWeight;
          }
        }
      }
      if (profile && track.energy !== null) {
        sum += Math.abs(track.energy - targetAt(profile, position)) / 100;
        weight++;
      }
      return { index, cost: weight ? sum / weight : Number.POSITIVE_INFINITY };
    });
    costs.sort((a, b) => a.cost - b.cost || a.index - b.index);
    result.push(remaining.splice(costs[0].index, 1)[0]);
  }
  return result;
}
const csvField = (value: string | number | null) => {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};
export function exportText(tracks: Track[], format: "csv" | "m3u8") {
  if (format === "csv")
    return (
      "\uFEFF" +
      [
        ["Pozycja", "Plik", "Tytuł", "Wykonawca", "Czas (s)", "BPM"],
        ...tracks.map((t, i) => [
          i + 1,
          t.filename,
          t.title,
          t.artist,
          t.duration,
          bpmOf(t),
        ]),
      ]
        .map((row) => row.map(csvField).join(","))
        .join("\r\n")
    );
  return (
    "#EXTM3U\n" +
    tracks
      .map(
        (t) =>
          `#EXTINF:${Math.round(t.duration)},${t.artist.replace(/[\r\n]/g, " ")} - ${t.title.replace(/[\r\n]/g, " ")}\n${t.filename.replace(/[\r\n]/g, "")}`,
      )
      .join("\n") +
    "\n"
  );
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
