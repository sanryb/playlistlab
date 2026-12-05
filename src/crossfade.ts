/**
 * Głośność obu utworów w trakcie przejścia (p = 0…1). Krzywa „equal power”:
 * suma mocy stała, więc w połowie przejścia nie ma dziury w głośności.
 */
export function fadeGains(p: number) {
  const x = Math.min(1, Math.max(0, p));
  return { out: Math.cos((x * Math.PI) / 2), in: Math.sin((x * Math.PI) / 2) };
}

/** Długość przejścia dla danego utworu — nie dłużej niż połowa krótszego. */
export function fadeLength(fade: number, outDuration: number, inDuration?: number) {
  const limit = Math.min(outDuration, inDuration ?? Infinity) / 2;
  return Math.max(0, Math.min(fade, Number.isFinite(limit) ? limit : fade));
}
