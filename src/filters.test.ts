import { describe, it, expect } from "vitest";
import { allTags, matchesFilters, noFilters, parseTags } from "./LibraryFilters";
import { demoData } from "./data";

describe("Tagi i filtry biblioteki", () => {
  it("czyści wpisane tagi", () => {
    expect(parseTags(" house, Wieczór,,house , ")).toEqual(["house", "Wieczór"]);
    expect(parseTags("x".repeat(50))[0]).toHaveLength(40);
    expect(parseTags(Array.from({ length: 30 }, (_, i) => "t" + i).join(","))).toHaveLength(20);
  });
  it("filtruje po tagach, zakresie BPM i tonacji (także zgodnych)", () => {
    const tracks = demoData().tracks;
    const ids = (f: Partial<typeof noFilters>) =>
      tracks.filter((t) => matchesFilters(t, { ...noFilters, ...f })).map((t) => t.id);
    expect(allTags(tracks)[0]).toBe("wieczór");
    expect(ids({ tags: ["wieczór"] })).toEqual(["demo-1", "demo-3", "demo-6"]);
    expect(ids({ tags: ["wieczór", "melodic"] })).toEqual(["demo-3"]);
    expect(ids({ bpmMin: "125", bpmMax: "126" })).toEqual(["demo-3", "demo-4"]);
    expect(ids({ key: "8A" })).toEqual(["demo-1"]);
    // 8A + zgodne: 7A (d-moll), 9A (e-moll), 8B (C-dur)
    expect(ids({ key: "8A", compatible: true })).toEqual(["demo-1", "demo-3", "demo-5", "demo-6"]);
    expect(ids({})).toHaveLength(tracks.length);
  });
});
