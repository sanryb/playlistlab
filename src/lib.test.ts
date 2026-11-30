import { describe, expect, it } from "vitest";
import { fileProblem, moveTrack, positionsLabel } from "./lib";
describe("playlist operations", () => {
  it("does not lose tracks when reordering", () => {
    expect(moveTrack(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveTrack(["a"], 0, -1)).toEqual(["a"]);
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
    expect(
      [0, 1, 2, 4, 5, 12, 14, 22, 25, 101, 104].map(positionsLabel),
    ).toEqual([
      "0 pozycji",
      "1 pozycja",
      "2 pozycje",
      "4 pozycje",
      "5 pozycji",
      "12 pozycji",
      "14 pozycji",
      "22 pozycje",
      "25 pozycji",
      "101 pozycji",
      "104 pozycje",
    ]);
  });
});
