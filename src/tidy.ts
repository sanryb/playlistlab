import type { AppData } from "./types";

/**
 * Porządki po wczytaniu: analiza w tle nie przetrwa zamknięcia aplikacji, więc
 * „analiza nagrania…” po ponownym otwarciu nigdy by się nie skończyła. Usuwamy
 * też dawny przykładowy „uszkodzony plik”, który wyglądał jak błąd aplikacji.
 */
export function tidyData(d: AppData): AppData {
  const dropped = new Set(
    d.tracks.filter((t) => t.demo && t.id === "demo-8" && t.status === "failed").map((t) => t.id),
  );
  if (!dropped.size && !d.tracks.some((t) => t.status === "pending")) return d;
  return {
    tracks: d.tracks
      .filter((t) => !dropped.has(t.id))
      .map((t) => (t.status === "pending" ? { ...t, status: "ready" as const } : t)),
    playlists: dropped.size
      ? d.playlists.map((p) =>
          p.trackIds.some((id) => dropped.has(id))
            ? { ...p, trackIds: p.trackIds.filter((id) => !dropped.has(id)) }
            : p,
        )
      : d.playlists,
  };
}

