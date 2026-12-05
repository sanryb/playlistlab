import { describe, it, expect } from "vitest";
import { crossfadeCurves, measureLevels, GAIN_RANGE } from "./audioMix";

const rate = 8000;
function tone(seconds: number, amp: number, silenceBefore = 0, silenceAfter = 0) {
  const total = Math.round((silenceBefore + seconds + silenceAfter) * rate);
  const data = new Float32Array(total);
  const a = Math.round(silenceBefore * rate), b = Math.round((silenceBefore + seconds) * rate);
  for (let i = a; i < b; i++) data[i] = amp * Math.sin((2 * Math.PI * 440 * i) / rate);
  return data;
}

describe("Pomiar nagrania do przejść", () => {
  it("znajduje początek i koniec muzyki mimo ciszy w pliku", () => {
    const l = measureLevels([tone(3, 0.3, 1, 2)], rate);
    expect(Math.abs(l.start - 1) <= 0.05).toBe(true);
    expect(Math.abs(l.end - 4) <= 0.05).toBe(true);
  });
  it("wyrównuje głośność: cichy utwór podgłośniony, głośny ściszony, w granicach", () => {
    const quiet = measureLevels([tone(2, 0.05)], rate).gain,
      loud = measureLevels([tone(2, 0.9)], rate).gain,
      mid = measureLevels([tone(2, 0.17)], rate).gain;
    expect(quiet).toBe(GAIN_RANGE[1]);
    expect(loud < 1 && loud >= GAIN_RANGE[0]).toBe(true);
    expect(Math.abs(mid - 1) < 0.05).toBe(true); // ok. -18 dBFS RMS
  });
  it("sam szum ciszy — bez zmian", () => {
    expect(measureLevels([new Float32Array(rate)], rate)).toEqual({ start: 0, end: 1, gain: 1 });
  });
  it("krzywe przejścia z wyrównaniem głośności", () => {
    const c = crossfadeCurves(5, 0.8, 1.2);
    expect(Math.abs(c.out[0] - 0.8) < 1e-6).toBe(true);
    expect(c.in[0]).toBe(0);
    expect(Math.abs(c.in[4] - 1.2) < 1e-6).toBe(true);
    expect(Math.abs(c.out[4]) < 1e-6).toBe(true);
  });
});
