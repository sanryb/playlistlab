import type { Track } from "./types";
import { isMusic } from "./playlistOrdering";

export const radioTemplates = [
  {
    id: "empty",
    name: "Pusta audycja",
    detail: "Zaplanuj wszystko po swojemu.",
    items: [],
  },
  {
    id: "morning",
    name: "Poranek",
    detail: "Powitanie, zapowiedź dnia i kontakt ze słuchaczami.",
    items: [
      {
        title: "Jingle otwarcia",
        kind: "jingle",
        duration: 15,
        note: "Wskaż własny jingle przed odsłuchem.",
      },
      {
        title: "Dzień dobry!",
        kind: "talk",
        duration: 90,
        note: "Przywitaj słuchaczy i zapowiedz temat audycji.",
      },
      {
        title: "Co dziś przed nami?",
        kind: "talk",
        duration: 120,
        note: "Przygotuj najważniejsze tematy dnia. Muzykę wstaw pomiędzy wejściami.",
      },
      {
        title: "Pożegnanie",
        kind: "talk",
        duration: 45,
        note: "Podsumuj audycję i zapowiedz kolejne pasmo.",
      },
    ],
  },
  {
    id: "night",
    name: "Nocne pasmo",
    detail: "Krótkie wejścia i dużo miejsca na muzykę.",
    items: [
      {
        title: "Jingle nocnego pasma",
        kind: "jingle",
        duration: 15,
        note: "Wskaż własny plik jingle.",
      },
      {
        title: "Dobry wieczór",
        kind: "talk",
        duration: 60,
        note: "Wprowadź słuchaczy w klimat audycji.",
      },
      {
        title: "Historia utworu",
        kind: "talk",
        duration: 90,
        note: "Zaplanuj krótką opowieść. Muzykę dodaj przed lub po tym wejściu.",
      },
      {
        title: "Do usłyszenia",
        kind: "talk",
        duration: 30,
        note: "Spokojne zakończenie nocnego pasma.",
      },
    ],
  },
  {
    id: "chart",
    name: "Lista przebojów",
    detail: "Zapowiedzi trzech miejsc i finałowe podsumowanie.",
    items: [
      {
        title: "Jingle listy przebojów",
        kind: "jingle",
        duration: 15,
        note: "Wskaż własny jingle.",
      },
      {
        title: "Otwarcie notowania",
        kind: "talk",
        duration: 60,
        note: "Przedstaw zasady i numer notowania.",
      },
      {
        title: "Miejsce 3 — zapowiedź",
        kind: "talk",
        duration: 30,
        note: "Dodaj wybrany utwór po tej zapowiedzi.",
      },
      {
        title: "Miejsce 2 — zapowiedź",
        kind: "talk",
        duration: 30,
        note: "Dodaj wybrany utwór po tej zapowiedzi.",
      },
      {
        title: "Miejsce 1 — zapowiedź",
        kind: "talk",
        duration: 45,
        note: "Zapowiedz zwycięzcę i dodaj utwór po tym wejściu.",
      },
      {
        title: "Podsumowanie notowania",
        kind: "talk",
        duration: 45,
        note: "Podziękuj i zaproś do kolejnej audycji.",
      },
    ],
  },
] as const;
export type RadioTemplateId = (typeof radioTemplates)[number]["id"];
export function templateTracks(id: RadioTemplateId): Track[] {
  const template = radioTemplates.find((t) => t.id === id)!;
  return template.items.map((item) => ({
    ...item,
    id: crypto.randomUUID(),
    artist: "",
    filename: "",
    bpm: null,
    energy: null,
    status: "ready",
    size: 0,
  }));
}

/** Exact subset sum; durations rounded up so a proposal never overruns the gap. */
export function fitMusicToTime(
  library: Track[],
  budget: number,
  excluded: string[] = [],
): Track[] {
  if (!Number.isFinite(budget) || budget < 1) return [];
  const limit = Math.min(86400, Math.floor(budget)),
    seen = new Set(excluded);
  const candidates = library.filter((t) => {
    if (
      seen.has(t.id) ||
      !isMusic(t) ||
      t.status === "failed" ||
      !Number.isFinite(t.duration) ||
      t.duration <= 0 ||
      Math.ceil(t.duration) > limit
    )
      return false;
    seen.add(t.id);
    return true;
  });
  const mask = (1n << BigInt(limit + 1)) - 1n,
    history: bigint[] = [];
  let reachable = 1n;
  for (const track of candidates) {
    history.push(reachable);
    reachable =
      (reachable | (reachable << BigInt(Math.ceil(track.duration)))) & mask;
  }
  let best = limit;
  while (best > 0 && !(reachable & (1n << BigInt(best)))) best--;
  const result: Track[] = [];
  for (let i = candidates.length - 1; i >= 0 && best > 0; i--) {
    if (!(history[i] & (1n << BigInt(best)))) {
      result.push(candidates[i]);
      best -= Math.ceil(candidates[i].duration);
    }
  }
  return result.reverse();
}
