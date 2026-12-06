import type { Track } from "./types";
import { bpmOf } from "./lib";
import { camelot, harmonicOrder, harmonicRefine } from "./harmonic";

export const orderProfiles = [
  {
    id: "bpm-up",
    name: "BPM rosnąco",
    icon: "↗",
    detail: "Od wolniejszych do szybszych utworów.",
    metric: "bpm",
  },
  {
    id: "bpm-down",
    name: "BPM malejąco",
    icon: "↘",
    detail: "Od szybszych do wolniejszych utworów.",
    metric: "bpm",
  },
  {
    id: "climax",
    name: "Punkt kulminacyjny",
    icon: "⌃",
    detail: "Energia rośnie do środka playlisty, a potem opada.",
    metric: "energy",
  },
  {
    id: "sleep",
    name: "Pod sen",
    icon: "☾",
    detail: "Coraz mniej energii, najspokojniejszy finał.",
    metric: "energy",
  },
  {
    id: "running",
    name: "Bieganie",
    icon: "↟",
    detail: "Rozgrzewka, energiczny środek i wyciszenie na koniec.",
    metric: "energy",
  },
  {
    id: "night",
    name: "Nocny klimat",
    icon: "✦",
    detail: "Łagodne zejście energii w drugiej połowie.",
    metric: "energy",
  },
  {
    id: "morning",
    name: "Poranek",
    icon: "☀",
    detail: "Spokojny start i stopniowy wzrost energii.",
    metric: "energy",
  },
  {
    id: "harmonic",
    name: "Harmonicznie",
    icon: "◎",
    detail:
      "Kolejne utwory w zgodnych tonacjach (koło Camelota) i podobnym tempie — płynne przejścia jak u DJ-a.",
    metric: "key",
  },
] as const;
export type OrderProfile = (typeof orderProfiles)[number]["id"];
export const isMusic = (track: Track) => !track.kind || track.kind === "song";
export type Metric = (typeof orderProfiles)[number]["metric"];
export function validMetric(track: Track, metric: Metric) {
  if (metric === "key") return camelot(track.key)?.number ?? null;
  const value = metric === "bpm" ? bpmOf(track) : track.energy;
  return value != null &&
    Number.isFinite(value) &&
    (metric === "bpm"
      ? value >= 30 && value <= 300
      : value >= 0 && value <= 100)
    ? value
    : null;
}
function target(profile: OrderProfile, i: number, length: number) {
  const x = length <= 1 ? 0 : i / (length - 1);
  if (profile === "climax") return 1 - Math.abs(2 * x - 1);
  if (profile === "running")
    return x <= 0.25 ? 0.3 + x * 2.8 : x <= 0.75 ? 1 : 1 - (x - 0.75) * 3.2;
  if (profile === "night")
    return x < 0.4 ? 0.65 - x * 0.2 : (0.57 * (1 - x)) / 0.6;
  return profile === "sleep" || profile === "bpm-down" ? 1 - x : x;
}
/**
 * Jak bardzo mogą się różnić sąsiednie utwory, żeby zamienić je miejscami dla
 * lepszych przejść tonacji (koło Camelota) bez psucia kształtu „klimatu”.
 */
export const HARMONIC_TOLERANCE = { bpm: 3, energy: 10 } as const;
/** Profile „klimatu”, które przy podobnej energii dobierają zgodne tonacje. */
export const usesCamelot = (profile: OrderProfile) =>
  profile !== "bpm-up" && profile !== "bpm-down";

/** Unknown values and spoken/radio segments remain in their exact slots. */
export function orderPlaylist(tracks: Track[], profile: OrderProfile): Track[] {
  if (profile === "harmonic") return harmonicOrder(tracks);
  const shaped = orderByShape(tracks, profile);
  // „BPM rosnąco/malejąco” to ścisłe sortowanie — obiecuje równy porządek tempa.
  if (!usesCamelot(profile)) return shaped;
  const metric = orderProfiles.find((p) => p.id === profile)!.metric as
    | "bpm"
    | "energy";
  return harmonicRefine(shaped, (a, b) => {
    const va = validMetric(a, metric),
      vb = validMetric(b, metric);
    return (
      va !== null && vb !== null && Math.abs(va - vb) <= HARMONIC_TOLERANCE[metric]
    );
  });
}

function orderByShape(tracks: Track[], profile: OrderProfile): Track[] {
  const metric = orderProfiles.find((p) => p.id === profile)!.metric;
  const slots = tracks
    .map((track, index) => ({
      track,
      index,
      value: validMetric(track, metric),
    }))
    .filter(
      (item): item is { track: Track; index: number; value: number } =>
        isMusic(item.track) && item.value !== null,
    );
  const ascending = [...slots].sort(
    (a, b) => a.value - b.value || a.index - b.index,
  );
  const positions = slots
    .map((item, index) => ({
      index: item.index,
      target: target(profile, index, slots.length),
    }))
    .sort((a, b) => a.target - b.target || a.index - b.index);
  const result = [...tracks];
  // Preserve the current order within equal-value groups, making every profile idempotent.
  for (let first = 0; first < ascending.length; ) {
    let end = first + 1;
    while (
      end < ascending.length &&
      ascending[end].value === ascending[first].value
    )
      end++;
    const destinations = positions
      .slice(first, end)
      .map((p) => p.index)
      .sort((a, b) => a - b);
    destinations.forEach((index, offset) => {
      result[index] = ascending[first + offset].track;
    });
    first = end;
  }
  return result;
}
