import { describe, it, expect } from "vitest";
import { camelot, camelotKeys, harmonicOrder, tempoGap, transition, transitions } from "./harmonic";
import type { Track } from "./types";

const t = (id: string, key?: string, bpm: number | null = 124, kind?: Track["kind"]): Track => ({
  id, title: id, artist: "", filename: "", duration: 200, bpm, energy: 50,
  status: "ready", size: 0, key, kind,
});

describe("Miksowanie harmoniczne", () => {
  it("zamienia polskie nazwy tonacji na kody Camelota", () => {
    expect(camelot("a-moll")?.code).toBe("8A");
    expect(camelot("C-dur")?.code).toBe("8B");
    expect(camelot("Fis-dur")?.code).toBe("2B");
    expect(camelot("gis-moll")?.code).toBe("1A");
    expect(camelot("B-dur")?.code).toBe("6B"); // B = B♭
    expect(camelot("H-dur")?.code).toBe("1B");
    expect(camelot("es-moll")?.code).toBe("2A");
    expect(camelot("nieznana")).toBeNull();
    expect(camelot(undefined)).toBeNull();
    expect(camelotKeys).toHaveLength(24);
    expect(new Set(camelotKeys.map((k) => k.code)).size).toBe(24);
    camelotKeys.forEach((k) => expect(camelot(k.key)?.code).toBe(k.code));
  });
  it("ocenia przejścia: sąsiednie zgodne, odległe zgrzytają, 12 ↔ 1 to sąsiedzi", () => {
    expect(transition(t("a", "a-moll"), t("b", "C-dur")).level).toBe("smooth");
    expect(transition(t("a", "a-moll"), t("b", "e-moll")).level).toBe("smooth");
    expect(transition(t("a", "cis-moll"), t("b", "gis-moll")).level).toBe("smooth");
    expect(transition(t("a", "a-moll"), t("b", "h-moll")).level).toBe("ok");
    expect(transition(t("a", "a-moll"), t("b", "fis-moll")).level).toBe("clash");
    expect(transition(t("a"), t("b", "a-moll")).level).toBe("unknown");
    const slow = transition(t("a", "a-moll", 100), t("b", "a-moll", 128));
    expect(slow.level).toBe("ok");
    expect(slow.label).toContain("tempo");
  });
  it("traktuje podwójne tempo jak zgodne", () => {
    expect(tempoGap(70, 140)).toBe(0);
    expect(Math.round(tempoGap(120, 126))).toBe(5);
  });
  it("liczy zgrzyty tylko między utworami muzycznymi", () => {
    const list = [t("1", "a-moll"), t("j", undefined, null, "jingle"), t("2", "fis-moll"), t("3", "fis-moll")];
    const s = transitions(list);
    expect(s.rated).toBe(2);
    expect(s.clashes).toBe(1);
    expect(s.good).toBe(1);
  });
  it("układa harmonicznie, zostawia pierwszy utwór i pozycje bez tonacji na miejscu", () => {
    const list = [t("a", "a-moll"), t("x", "fis-moll"), t("talk", undefined, null, "talk"), t("b", "e-moll"), t("c", "h-moll"), t("n", undefined)];
    const before = list.map((x) => x.id);
    const ordered = harmonicOrder(list).map((x) => x.id);
    expect(ordered[0]).toBe("a");
    expect(ordered[2]).toBe("talk");
    expect(ordered[5]).toBe("n");
    expect(ordered.slice(0, 2).concat(ordered.slice(3, 5))).toEqual(["a", "b", "c", "x"]);
    expect(list.map((x) => x.id)).toEqual(before);
    expect(transitions(harmonicOrder(list)).clashes).toBeLessThan(transitions(list).clashes);
    // Już dobra kolejność się nie zmienia.
    const good = harmonicOrder(list);
    expect(harmonicOrder(good).map((x) => x.id)).toEqual(good.map((x) => x.id));
  });
});
