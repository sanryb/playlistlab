import type { Track } from "./types";
import { bpmOf } from "./lib";

/**
 * Miksowanie harmoniczne — koło Camelota.
 * Tonacje z analizy mają polskie nazwy: „C-dur”, „a-moll”, „Fis-dur”, „gis-moll”
 * (B = B♭, H = B). Dur to litera B na kole, moll — litera A.
 */
const MAJOR: Record<string, number> = {
  H: 1, Fis: 2, Ges: 2, Cis: 3, Des: 3, As: 4, Gis: 4, Es: 5, Dis: 5,
  B: 6, Ais: 6, F: 7, C: 8, G: 9, D: 10, A: 11, E: 12,
};
const MINOR: Record<string, number> = {
  gis: 1, as: 1, es: 2, dis: 2, b: 3, ais: 3, f: 4, c: 5, g: 6, d: 7,
  a: 8, e: 9, h: 10, fis: 11, ges: 11, cis: 12, des: 12,
};

export type Camelot = { number: number; letter: "A" | "B"; code: string };

export function camelot(key?: string | null): Camelot | null {
  const m = key?.trim().match(/^([A-Ha-h](?:is|es|s)?)[\s-]*(dur|moll)$/i);
  if (!m) return null;
  const minor = m[2].toLowerCase() === "moll";
  const name = minor
    ? m[1].toLowerCase()
    : m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  const number = (minor ? MINOR : MAJOR)[name];
  if (!number) return null;
  const letter = minor ? "A" : "B";
  return { number, letter, code: number + letter };
}

/** Wszystkie 24 tonacje w kolejności koła Camelota (do list wyboru). */
export const camelotKeys: { key: string; code: string }[] = Array.from(
  { length: 12 },
  (_, i) => i + 1,
).flatMap((n) => [
  {
    key: Object.entries(MINOR).find(([, v]) => v === n)![0] + "-moll",
    code: n + "A",
  },
  {
    key: Object.entries(MAJOR).find(([, v]) => v === n)![0] + "-dur",
    code: n + "B",
  },
]);

/** Odległość na kole: 0 = ta sama tonacja, 1 = sąsiednia/równoległa, więcej = zgrzyt. */
function keyDistance(a: Camelot, b: Camelot) {
  const diff = Math.abs(a.number - b.number),
    steps = Math.min(diff, 12 - diff);
  return steps + (a.letter === b.letter ? 0 : 1);
}

/** Różnica tempa w %, z uwzględnieniem połowy i podwójnego tempa (np. 70 ↔ 140). */
export function tempoGap(a: number, b: number) {
  return Math.min(
    ...[b, b * 2, b / 2].map((x) => Math.abs(a - x) / Math.max(a, x)),
  ) * 100;
}

export type Transition = {
  level: "smooth" | "ok" | "clash" | "unknown";
  label: string;
};

/** Ocena przejścia między dwoma utworami (tonacja + tempo). */
export function transition(from: Track, to: Track): Transition {
  const a = camelot(from.key),
    b = camelot(to.key);
  const ba = bpmOf(from),
    bb = bpmOf(to);
  const gap = ba && bb ? tempoGap(ba, bb) : null;
  if (!a || !b)
    return { level: "unknown", label: "Brak tonacji — nie można ocenić" };
  const d = keyDistance(a, b);
  const tempo =
    gap !== null && gap > 8 ? ` · tempo różni się o ${Math.round(gap)}%` : "";
  if (d === 0)
    return {
      level: tempo ? "ok" : "smooth",
      label: `Ta sama tonacja (${a.code})${tempo}`,
    };
  if (d === 1)
    return {
      level: tempo ? "ok" : "smooth",
      label: `Zgodne tonacje ${a.code} → ${b.code}${tempo}`,
    };
  if (d === 2 && a.letter === b.letter)
    return {
      level: "ok",
      label: `Mocniejsze przejście ${a.code} → ${b.code}${tempo}`,
    };
  return {
    level: "clash",
    label: `Tonacje mogą zgrzytać: ${a.code} → ${b.code}${tempo}`,
  };
}

const isSong = (t: Track) => !t.kind || t.kind === "song";

/** Podsumowanie przejść między kolejnymi utworami muzycznymi. */
export function transitions(tracks: Track[]) {
  const songs = tracks.filter(isSong);
  const list = songs.slice(1).map((t, i) => ({
    from: songs[i],
    to: t,
    ...transition(songs[i], t),
  }));
  const rated = list.filter((x) => x.level !== "unknown");
  return {
    list,
    rated: rated.length,
    good: rated.filter((x) => x.level !== "clash").length,
    clashes: rated.filter((x) => x.level === "clash").length,
  };
}

function cost(a: Track, b: Track) {
  const ka = camelot(a.key)!,
    kb = camelot(b.key)!;
  const ba = bpmOf(a),
    bb = bpmOf(b);
  const d = keyDistance(ka, kb);
  const keyCost = d <= 1 ? d : d === 2 && ka.letter === kb.letter ? 2 : 4 + d;
  return keyCost + (ba && bb ? tempoGap(ba, bb) / 4 : 0);
}

/**
 * Kolejność dla płynnych przejść: pierwszy utwór zostaje na miejscu, dalej
 * zawsze najbliższy harmonicznie (z remisem rozstrzyganym tempem i obecną
 * kolejnością). Utwory bez tonacji i pozycje radiowe zostają na swoich miejscach.
 */
export function harmonicOrder(tracks: Track[]): Track[] {
  const slots = tracks
    .map((t, index) => ({ t, index }))
    .filter(({ t }) => isSong(t) && camelot(t.key));
  if (slots.length < 3) return [...tracks];
  const rest = slots.slice(1).map((s) => s.t);
  const path = [slots[0].t];
  while (rest.length) {
    const last = path[path.length - 1];
    let best = 0;
    for (let i = 1; i < rest.length; i++)
      if (cost(last, rest[i]) < cost(last, rest[best]) - 1e-9) best = i;
    path.push(rest.splice(best, 1)[0]);
  }
  // Nie pogarszamy: jeśli obecna kolejność ma mniejszy koszt, zostaje.
  const total = (list: Track[]) =>
    list.slice(1).reduce((s, t, i) => s + cost(list[i], t), 0);
  if (total(path) >= total(slots.map((s) => s.t))) return [...tracks];
  const result = [...tracks];
  slots.forEach((s, i) => (result[s.index] = path[i]));
  return result;
}


/** Koszt przejścia tylko po tonacji (0 = ta sama/sąsiednia, dużo = zgrzyt; brak tonacji = 0). */
export function keyCost(a: Track, b: Track) {
  const ka = camelot(a.key),
    kb = camelot(b.key);
  if (!ka || !kb) return 0;
  const d = keyDistance(ka, kb);
  return d <= 1 ? d : d === 2 && ka.letter === kb.letter ? 2 : 4 + d;
}

/**
 * Dopracowanie kolejności z profilu „klimatu”: sąsiednie utwory zamieniają się
 * miejscami, gdy `canSwap` pozwala (np. podobna energia) i zmniejsza to
 * zgrzyty tonacji. Kształt przebiegu zostaje, poprawiają się przejścia.
 */
export function harmonicRefine(
  tracks: Track[],
  canSwap: (a: Track, b: Track) => boolean,
): Track[] {
  const result = [...tracks];
  const chain = result.map((_, i) => i).filter((i) => isSong(result[i]));
  const link = (x: number, y: number) =>
    x < 0 || y >= chain.length ? 0 : keyCost(result[chain[x]], result[chain[y]]);
  for (let pass = 0; pass < chain.length; pass++) {
    let improved = false;
    for (let k = 0; k < chain.length - 1; k++) {
      const i = chain[k],
        j = chain[k + 1];
      if (!camelot(result[i].key) || !camelot(result[j].key)) continue;
      if (!canSwap(result[i], result[j])) continue;
      const before = link(k - 1, k) + link(k, k + 1) + link(k + 1, k + 2);
      [result[i], result[j]] = [result[j], result[i]];
      const after = link(k - 1, k) + link(k, k + 1) + link(k + 1, k + 2);
      if (after < before - 1e-9) improved = true;
      else [result[i], result[j]] = [result[j], result[i]];
    }
    if (!improved) break;
  }
  return result;
}
