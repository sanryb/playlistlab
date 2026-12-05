import { describe, it, expect } from "vitest";
import { fadeGains, fadeLength } from "./crossfade";

describe("Przejścia między utworami", () => {
  it("krzywa equal-power: start, połowa, koniec", () => {
    expect(fadeGains(0)).toEqual({ out: 1, in: 0 });
    const mid = fadeGains(0.5);
    expect(Math.abs(mid.out ** 2 + mid.in ** 2 - 1) < 1e-9).toBe(true);
    expect(Math.abs(mid.out - mid.in) < 1e-9).toBe(true);
    expect(fadeGains(1).in).toBe(1);
    expect(fadeGains(2).in).toBe(1); // poza zakresem — przycięte
  });
  it("przejście nie dłuższe niż połowa krótszego utworu", () => {
    expect(fadeLength(6, 200, 180)).toBe(6);
    expect(fadeLength(10, 12, 300)).toBe(6);
    expect(fadeLength(10, 300, 8)).toBe(4);
    expect(fadeLength(6, 200)).toBe(6);
    expect(fadeLength(0, 200, 200)).toBe(0);
  });
});
