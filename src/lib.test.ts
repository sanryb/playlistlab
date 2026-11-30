import { describe, expect, it } from "vitest";
import {
  exportText,
  fileProblem,
  moveTrack,
  positionsLabel,
  suggestOrder,
  targetAt,
} from "./lib";
import { demoData, defaultProfile } from "./data";
describe("playlist operations", () => {
  it("does not lose tracks when reordering", () => {
    expect(moveTrack(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveTrack(["a"], 0, -1)).toEqual(["a"]);
  });
  it("keeps the locked starting track and produces a permutation", () => {
    const tracks = demoData().tracks.slice(0, 6);
    const result = suggestOrder(tracks, 0.7, defaultProfile);
    expect(result[0].id).toBe(tracks[0].id);
    expect(result.map((t) => t.id).sort()).toEqual(
      tracks.map((t) => t.id).sort(),
    );
  });
  it("handles missing features without making up scores", () => {
    const tracks = demoData().tracks.slice(6);
    expect(suggestOrder(tracks)).toEqual(tracks);
  });
  it("targets start peak and end correctly", () => {
    expect(targetAt(defaultProfile, 0)).toBe(32);
    expect(targetAt(defaultProfile, 0.6)).toBe(82);
    expect(targetAt(defaultProfile, 1)).toBe(42);
  });
  it("exports CSV safely and keeps M3U paths free of injected lines", () => {
    const t = {
      ...demoData().tracks[0],
      title: "=1+1",
      filename: "song\n#EXTINF:0,bad.mp3",
    };
    expect(exportText([t], "csv")).toContain("'=1+1");
    expect(
      exportText([t], "m3u8")
        .split("\n")
        .filter((x) => x.startsWith("#EXTINF:")),
    ).toHaveLength(1);
  });
  it("validates size and type boundaries", () => {
    expect(
      fileProblem({ name: "song.mp3", size: 200 * 1024 * 1024 }),
    ).toBeNull();
    expect(
      fileProblem({ name: "song.mp3", size: 200 * 1024 * 1024 + 1 }),
    ).toContain("200 MB");
    expect(fileProblem({ name: "image.png", size: 1 })).not.toBeNull();
  });
});

describe("positionsLabel", () => {
  it("odmienia słowo pozycja po polsku", () => {
    expect([0, 1, 2, 4, 5, 12, 14, 22, 25, 101, 104].map(positionsLabel)).toEqual([
      "0 pozycji", "1 pozycja", "2 pozycje", "4 pozycje", "5 pozycji", "12 pozycji",
      "14 pozycji", "22 pozycje", "25 pozycji", "101 pozycji", "104 pozycje",
    ]);
  });
});
