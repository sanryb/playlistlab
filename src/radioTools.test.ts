import { describe, it, expect } from "vitest";
import { demoData } from "./data";
import { fitMusicToTime, templateTracks, radioTemplates } from "./radioTools";
import { totalDuration } from "./lib";

describe("Narzędzia radiowe", () => {
  it("dobiera lepszy zestaw niż pojedynczy najdłuższy utwór i nie przekracza czasu", () => {
    const base = demoData().tracks[0];
    const tracks = [
      { ...base, id: "a", duration: 360 },
      { ...base, id: "b", duration: 240 },
      { ...base, id: "c", duration: 180 },
    ];
    expect(fitMusicToTime(tracks, 420).map((t) => t.id)).toEqual(["b", "c"]);
    expect(totalDuration(fitMusicToTime(tracks, 400))).toBe(360);
  });
  it("pomija powtórki, pozycje radiowe, błędne czasy i utwory już w planie", () => {
    const base = demoData().tracks[0];
    const tracks = [
      { ...base, id: "a", duration: 120 },
      { ...base, id: "a", duration: 120 },
      { ...base, id: "talk", kind: "talk" as const, duration: 60 },
      { ...base, id: "zero", duration: 0 },
      { ...base, id: "bad", duration: NaN },
      { ...base, id: "b", duration: 120 },
    ];
    expect(fitMusicToTime(tracks, 600, ["b"]).map((t) => t.id)).toEqual(["a"]);
    expect(fitMusicToTime(tracks, 0)).toEqual([]);
    expect(fitMusicToTime(tracks, 119)).toEqual([]);
    expect(fitMusicToTime(tracks, NaN)).toEqual([]);
  });
  it("bezpiecznie dobiera długości z ułamkiem sekundy", () => {
    const tracks = demoData()
      .tracks.slice(0, 2)
      .map((t, i) => ({ ...t, duration: 100.6 + i }));
    expect(totalDuration(fitMusicToTime(tracks, 202))).toBeLessThanOrEqual(202);
    expect(fitMusicToTime(tracks, 203)).toHaveLength(2);
  });
  it("szablony tworzą niezależne edytowalne pozycje bez plików i z prawidłowymi czasami", () => {
    for (const template of radioTemplates) {
      const a = templateTracks(template.id),
        b = templateTracks(template.id);
      expect(a.length).toBe(template.items.length);
      expect(
        a.every(
          (t) => t.duration > 0 && t.filename === "" && t.kind !== "song",
        ),
      ).toBe(true);
      expect(a.some((t) => b.some((other) => other.id === t.id))).toBe(false);
    }
  });
});
