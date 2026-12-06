import { describe, it, expect } from "vitest";
import { demoData } from "./data";
import { orderPlaylist } from "./playlistOrdering";
import { bpmOf } from "./lib";

describe("Układanie playlist", () => {
  it("sortuje BPM w obie strony, respektując ręczne tempo i nie zmieniając wejścia", () => {
    const tracks = demoData()
      .tracks.slice(0, 6)
      .map((t) => ({ ...t }));
    tracks[0].manualBpm = 140;
    const before = tracks.map((t) => t.id);
    expect(orderPlaylist(tracks, "bpm-up").map(bpmOf)).toEqual([
      124, 124, 125, 126, 128, 140,
    ]);
    expect(orderPlaylist(tracks, "bpm-down").map(bpmOf)).toEqual([
      140, 128, 126, 125, 124, 124,
    ]);
    expect(tracks.map((t) => t.id)).toEqual(before);
  });
  it("buduje kulminację w środku oraz spokojny finał pod sen", () => {
    const tracks = demoData().tracks.slice(0, 5);
    const peak = orderPlaylist(tracks, "climax").map((t) => t.energy!);
    expect(peak[2]).toBe(82);
    expect(peak[0]).toBeLessThan(peak[1]);
    expect(peak[3]).toBeGreaterThan(peak[4]);
    // Pod sen: malejąca energia; 65 i 61 są blisko, więc o kolejności decyduje tonacja.
    const sleep = orderPlaylist(tracks, "sleep").map((t) => t.energy);
    expect(sleep[0]).toBe(82);
    expect(sleep.slice(3)).toEqual([46, 32]);
    expect([...sleep.slice(1, 3)].sort()).toEqual([61, 65]);
    const morning = orderPlaylist(tracks, "morning").map((t) => t.energy);
    expect(morning.slice(0, 2)).toEqual([32, 46]);
    expect(morning[4]).toBe(82);
    expect([...morning.slice(2, 4)].sort()).toEqual([61, 65]);
  });
  it("zachowuje miejsca radia i brakujących danych, także energię równą zero", () => {
    const [a, b, c, d] = demoData().tracks;
    const tracks = [
      { ...a, energy: 100 },
      { ...b, kind: "talk" as const },
      { ...c, energy: null },
      { ...d, energy: 0 },
    ];
    const sorted = orderPlaylist(tracks, "morning");
    expect(sorted.map((t) => t.id)).toEqual([d.id, b.id, c.id, a.id]);
    expect(orderPlaylist([], "running")).toEqual([]);
    expect(orderPlaylist([tracks[2]], "night")).toEqual([tracks[2]]);
  });
  it("profile klimatu biorą pod uwagę koło Camelota przy podobnych wartościach", () => {
    const t = (id: string, energy: number, key: string) => ({
      ...demoData().tracks[0], id, title: id, energy, key, bpm: 124, manualBpm: undefined,
    });
    // Rosnąca energia; 60 i 62 są blisko — kolejność między nimi wybiera tonacja.
    const list = [t("a", 30, "a-moll"), t("c", 60, "fis-moll"), t("b", 62, "e-moll"), t("d", 80, "h-moll")];
    const morning = orderPlaylist(list, "morning").map((x) => x.id);
    expect(morning[0]).toBe("a");
    expect(morning[3]).toBe("d");
    // Sam kształt dałby 8A → 11A → 9A → 10A (zgrzyt); z kołem Camelota 8A → 9A → 11A → 10A.
    expect(morning).toEqual(["a", "b", "c", "d"]);
    // Duża różnica energii — kształt ważniejszy niż tonacja.
    const far = [t("x", 20, "a-moll"), t("y", 90, "a-moll"), t("z", 50, "fis-moll")];
    expect(orderPlaylist(far, "morning").map((x) => x.id)).toEqual(["x", "z", "y"]);
    // Powtórne ułożenie nic nie zmienia.
    const once = orderPlaylist(list, "climax");
    expect(orderPlaylist(once, "climax").map((x) => x.id)).toEqual(once.map((x) => x.id));
  });
  it("żaden profil nie dodaje ani nie usuwa pozycji", () => {
    const tracks = demoData().tracks;
    for (const profile of [
      "running",
      "night",
      "climax",
      "sleep",
      "morning",
      "bpm-up",
      "bpm-down",
    ] as const) {
      expect(
        orderPlaylist(tracks, profile)
          .map((t) => t.id)
          .sort(),
      ).toEqual(tracks.map((t) => t.id).sort());
      const once = orderPlaylist(tracks, profile);
      expect(orderPlaylist(once, profile).map((t) => t.id)).toEqual(
        once.map((t) => t.id),
      );
      // Bez tonacji i przy równych wartościach kolejność się nie zmienia.
      const equal = tracks.map((t) => ({ ...t, energy: 50, bpm: 120, key: undefined }));
      expect(orderPlaylist(equal, profile).map((t) => t.id)).toEqual(
        equal.map((t) => t.id),
      );
    }
  });
});
