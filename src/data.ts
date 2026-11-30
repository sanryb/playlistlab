import type { AppData, EnergyProfile } from "./types";
export const defaultProfile: EnergyProfile = {
  kind: "wave",
  start: 32,
  peak: 82,
  end: 42,
  lockFirst: true,
};
export function demoData(): AppData {
  const rows: [string, string, number, number, number][] = [
    ["Midnight Current", "Nova District", 272, 122, 32],
    ["Velvet Orbit", "Luma & Co.", 318, 124, 46],
    ["Afterglow", "Soft Signal", 286, 125, 61],
    ["Low Tide", "Parallel Lines", 362, 126, 82],
    ["Neon Steps", "Nocturne Club", 340, 124, 65],
    ["Last Train Home", "Echo Avenue", 247, 128, 42],
  ];
  const tracks = rows.map(([title, artist, duration, bpm, energy], i) => ({
    id: `demo-${i + 1}`,
    title,
    artist,
    duration,
    bpm,
    energy,
    status: "ready" as const,
    size: i === 1 ? 56832819 : 10905190,
    filename: `${title}.${i === 1 ? "wav" : "mp3"}`,
    demo: true,
  }));
  return {
    tracks: [
      ...tracks,
      {
        id: "demo-7",
        title: "Silver Haze",
        artist: "Mono Garden",
        duration: 232,
        bpm: null,
        energy: null,
        status: "pending",
        size: 9227468,
        filename: "Silver Haze.mp3",
        demo: true,
      },
      {
        id: "demo-8",
        title: "Broken Signal.wav",
        artist: "Nie można odczytać pliku",
        duration: 0,
        bpm: null,
        energy: null,
        status: "failed",
        size: 400,
        filename: "Broken Signal.wav",
        demo: true,
        error: "Nie można odczytać pliku.",
      },
    ],
    playlists: [
      {
        id: "after-hours",
        title: "After hours",
        description: "Wieczorny flow i elektroniczne brzmienia.",
        trackIds: tracks.map((t) => t.id),
        version: 1,
        updated: new Date(Date.now() - 1 * 3_600_000).toISOString(),
        profile: { ...defaultProfile },
      },
      {
        id: "morning",
        title: "Poranny flow",
        description: "Spokojnie na dobry początek.",
        trackIds: tracks.slice(0, 3).map((t) => t.id),
        version: 1,
        updated: new Date(Date.now() - 2 * 3_600_000).toISOString(),
        profile: { ...defaultProfile, kind: "rising" },
      },
      {
        id: "weekend",
        title: "Weekendowy puls",
        description: "Rytm weekendu.",
        trackIds: tracks.slice(0, 4).map((t) => t.id),
        version: 1,
        updated: new Date(Date.now() - 3 * 3_600_000).toISOString(),
        profile: { ...defaultProfile, kind: "steady" },
      },
    ],
  };
}
