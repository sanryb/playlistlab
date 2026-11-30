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
    expect(orderPlaylist(tracks, "sleep").map((t) => t.energy)).toEqual([
      82, 65, 61, 46, 32,
    ]);
    expect(orderPlaylist(tracks, "morning").map((t) => t.energy)).toEqual([
      32, 46, 61, 65, 82,
    ]);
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
      const equal = tracks.map((t) => ({ ...t, energy: 50, bpm: 120 }));
      expect(orderPlaylist(equal, profile).map((t) => t.id)).toEqual(
        equal.map((t) => t.id),
      );
    }
  });
});
