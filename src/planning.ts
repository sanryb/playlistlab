import type { Playlist, Track } from "./types";
import { defaultProfile } from "./data";
export const kindNames = {
  song: "Utwór",
  talk: "Wejście prowadzącego",
  jingle: "Jingle",
  ad: "Reklama",
  break: "Przerwa",
} as const;
export type ItemKind = keyof typeof kindNames;
export function secondsFromText(value: string): number | null {
  if (!/^\d{1,4}:[0-5]\d$/.test(value)) return null;
  const [m, s] = value.split(":").map(Number);
  const n = m * 60 + s;
  return n > 0 && n <= 86400 ? n : null;
}
/**
 * Godzina emisji: start („18:00”) + przesunięcie w sekundach.
 * Pełny format „18:00:15” (lista pozycji, eksport); short=true pomija „:00”
 * na końcu, żeby pełne godziny wyglądały tak samo jak godzina rozpoczęcia.
 */
export function timeOfDay(
  start: string,
  offset: number,
  { short = false }: { short?: boolean } = {},
): string {
  const [h, m] = start.split(":").map(Number);
  const raw = h * 3600 + m * 60 + Math.round(offset),
    n = raw % 86400;
  const parts = [Math.floor(n / 3600), Math.floor((n % 3600) / 60), n % 60];
  if (short && parts[2] === 0) parts.pop();
  return (
    parts.map((x) => String(x).padStart(2, "0")).join(":") +
    (raw >= 86400 ? " (+1 dzień)" : "")
  );
}
export function schedule(tracks: Track[], start: string) {
  let elapsed = 0;
  return tracks.map((t) => {
    const result = {
      track: t,
      offset: elapsed,
      start: timeOfDay(start, elapsed),
    };
    elapsed += t.duration;
    return result;
  });
}
const cell = (value: unknown) => {
  let text = String(value ?? "");
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
};
export function planCsv(playlist: Playlist, tracks: Track[]) {
  return (
    "\uFEFF" +
    [
      [
        "Typ",
        "Tytuł",
        "Wykonawca",
        "Czas (s)",
        "Początek",
        "Notatka",
        "BPM",
        "Energia",
      ],
      ...schedule(tracks, playlist.startsAt || "18:00").map(
        ({ track: t, start }) => [
          t.kind || "song",
          t.title,
          t.artist,
          t.duration,
          playlist.mode === "radio" ? start : "",
          t.note || "",
          t.manualBpm ?? t.bpm,
          t.energy,
        ],
      ),
    ]
      .map((row) => row.map(cell).join(";"))
      .join("\r\n")
  );
}
export function readCsv(text: string): Track[] {
  const content = text.replace(/^\uFEFF/, "");
  const separator = content.split(/\r?\n/)[0].includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    if (c === '"') {
      if (quoted && content[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === separator || c === "\n" || c === "\r")) {
      row.push(field);
      field = "";
      if (c !== separator) {
        if (c === "\r" && content[i + 1] === "\n") i++;
        if (row.some((x) => x.trim())) rows.push(row);
        row = [];
      }
    } else field += c;
  }
  if (quoted) throw new Error("CSV zawiera niedomknięty cudzysłów.");
  row.push(field);
  if (row.some((x) => x.trim())) rows.push(row);
  if (rows.length < 2 || rows.length > 1001)
    throw new Error("CSV powinien zawierać nagłówek i od 1 do 1000 pozycji.");
  const headers = rows.shift()!.map((s) => s.trim().toLocaleLowerCase("pl"));
  const col = (...names: string[]) =>
    headers.findIndex((h) => names.includes(h));
  const titleCol = col("tytuł", "tytul", "title"),
    durationCol = col("czas (s)", "duration", "sekundy"),
    clockCol = col("czas", "długość", "dlugosc"),
    artistCol = col("wykonawca", "artist"),
    kindCol = col("typ", "type"),
    noteCol = col("notatka", "note");
  if (titleCol < 0 || (durationCol < 0 && clockCol < 0))
    throw new Error(
      "W CSV potrzebne są kolumny Tytuł i Czas (s) albo Czas w formacie mm:ss.",
    );
  return rows.map((r, i) => {
    const duration =
      durationCol >= 0
        ? r[durationCol]?.trim()
          ? Number(r[durationCol])
          : NaN
        : secondsFromText(r[clockCol] || "");
    const title = r[titleCol]?.trim(),
      kind = r[kindCol]?.trim() || "song";
    if (
      !title ||
      title.length > 500 ||
      duration === null ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      duration > 86400 ||
      !Object.hasOwn(kindNames, kind)
    )
      throw new Error("Sprawdź tytuł, typ i czas w wierszu " + (i + 2) + ".");
    const readMetric = (column: number, min: number, max: number) => {
      const text = r[column]?.trim();
      if (!text) return null;
      const value = Number(text.replace(",", "."));
      if (!Number.isFinite(value) || value < min || value > max)
        throw new Error(
          "Nieprawidłowe BPM lub energia w wierszu " + (i + 2) + ".",
        );
      return value;
    };
    return {
      id: crypto.randomUUID(),
      title,
      artist: r[artistCol] || "",
      duration,
      kind: kind as ItemKind,
      note: r[noteCol] || "",
      filename: "",
      size: 0,
      bpm: readMetric(col("bpm"), 30, 300),
      energy: readMetric(col("energia", "energy"), 0, 100),
      status: "ready",
    };
  });
}
export function planJson(playlist: Playlist, tracks: Track[]) {
  return JSON.stringify(
    { format: "playlistlab-plan", version: 1, playlist, tracks },
    null,
    2,
  );
}
export function readPlanJson(raw: unknown): {
  playlist: Playlist;
  tracks: Track[];
} {
  const fail = () => {
    throw new Error("Nieprawidłowy plik planu PlaylistLab.");
  };
  if (!raw || typeof raw !== "object") return fail();
  const d = raw as Record<string, unknown>,
    p = d.playlist as Playlist;
  if (
    d.format !== "playlistlab-plan" ||
    d.version !== 1 ||
    !p ||
    typeof p.title !== "string" ||
    !p.title.trim() ||
    p.title.length > 120 ||
    !Array.isArray(d.tracks) ||
    d.tracks.length > 1000 ||
    !Array.isArray(p.trackIds) ||
    !["playlist", "radio"].includes(p.mode || "playlist") ||
    (p.startsAt && !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.startsAt)) ||
    (p.targetSeconds !== undefined &&
      (!Number.isFinite(p.targetSeconds) ||
        p.targetSeconds <= 0 ||
        p.targetSeconds > 86400))
  )
    return fail();
  const ids = new Map<string, string>();
  const tracks = (d.tracks as Track[]).map((t) => {
    if (
      !t ||
      typeof t.id !== "string" ||
      ids.has(t.id) ||
      typeof t.title !== "string" ||
      !t.title.trim() ||
      t.title.length > 500 ||
      typeof t.artist !== "string" ||
      !Number.isFinite(t.duration) ||
      t.duration <= 0 ||
      t.duration > 86400 ||
      !Object.hasOwn(kindNames, t.kind || "song") ||
      (t.note !== undefined && typeof t.note !== "string")
    )
      return fail();
    const valid = (value: unknown, min: number, max: number) =>
      value == null ||
      (typeof value === "number" &&
        Number.isFinite(value) &&
        value >= min &&
        value <= max);
    if (
      !valid(t.bpm, 30, 300) ||
      !valid(t.manualBpm, 30, 300) ||
      !valid(t.energy, 0, 100)
    )
      return fail();
    const id = crypto.randomUUID();
    ids.set(t.id, id);
    return {
      id,
      title: t.title,
      artist: t.artist,
      duration: t.duration,
      kind: t.kind || "song",
      note: t.note || "",
      filename: typeof t.filename === "string" ? t.filename : "",
      size: 0,
      bpm: t.bpm ?? null,
      manualBpm: t.manualBpm ?? undefined,
      energy: t.energy ?? null,
      status: "ready" as const,
    };
  });
  if (
    p.trackIds.length !== tracks.length ||
    new Set(p.trackIds).size !== tracks.length ||
    !p.trackIds.every((id) => ids.has(id))
  )
    return fail();
  return {
    tracks,
    playlist: {
      id: crypto.randomUUID(),
      title: p.title.trim(),
      description: typeof p.description === "string" ? p.description : "",
      trackIds: p.trackIds.map((id) => ids.get(id)!),
      mode: p.mode || "playlist",
      startsAt: p.startsAt || "18:00",
      targetSeconds: p.targetSeconds || 3600,
      version: 1,
      updated: new Date().toISOString(),
      profile: { ...defaultProfile },
    },
  };
}
