import { describe, expect, it, vi } from "vitest";
import { demoData } from "./data";
import {
  planCsv,
  planJson,
  readCsv,
  readPlanJson,
  schedule,
  secondsFromText,
  timeOfDay,
} from "./planning";
import { audioStore } from "./services/storage";

describe("Planer playlist i audycji", () => {
  it("zachowuje BPM, ręczną korektę i energię przy eksporcie oraz odrzuca błędne wartości", () => {
    const d = demoData(),
      tracks = [{ ...d.tracks[0], manualBpm: 130, energy: 0 }];
    const plan = { ...d.playlists[0], trackIds: [tracks[0].id] };
    const json = JSON.parse(planJson(plan, tracks));
    expect(readPlanJson(json).tracks[0]).toMatchObject({
      bpm: 122,
      manualBpm: 130,
      energy: 0,
    });
    expect(readCsv(planCsv(plan, tracks))[0]).toMatchObject({
      bpm: 130,
      energy: 0,
    });
    json.tracks[0].energy = 101;
    expect(() => readPlanJson(json)).toThrow();
    expect(() =>
      readCsv("Tytuł;Czas;BPM;Energia\nTest;3:00;120;101"),
    ).toThrow();
  });
  it("odróżnia minuty i sekundy oraz odrzuca niepoprawny czas", () => {
    expect(secondsFromText("3:45")).toBe(225);
    expect(secondsFromText("60:00")).toBe(3600);
    for (const value of ["3:75", "0:00", "-2:30", "3.5", "3:5"])
      expect(secondsFromText(value)).toBeNull();
  });
  it("przelicza godziny po zmianie kolejności, także przez północ", () => {
    const tracks = demoData().tracks.slice(0, 2);
    expect(schedule(tracks, "18:00").map((p) => p.start)).toEqual([
      "18:00:00",
      "18:04:32",
    ]);
    expect(
      schedule([...tracks].reverse(), "18:00").map((p) => p.start),
    ).toEqual(["18:00:00", "18:05:18"]);
    expect(timeOfDay("23:59", 90)).toBe("00:00:30 (+1 dzień)");
    expect(timeOfDay("18:00", 3600, { short: true })).toBe("19:00");
    expect(timeOfDay("18:00", 3615, { short: true })).toBe("19:00:15");
    expect(timeOfDay("18:00", 15)).toBe("18:00:15");
  });
  it("wczytuje CSV z polskimi nagłówkami i cytowaną treścią", () => {
    const tracks = readCsv(
      'Tytuł;Wykonawca;Czas\r\n"Poranek; w radiu";Anna;3:45\r\n"Wejście ""na żywo""";Jan;1:00',
    );
    expect(tracks.map((t) => t.duration)).toEqual([225, 60]);
    expect(tracks[0].title).toBe("Poranek; w radiu");
    expect(tracks[1].title).toBe('Wejście "na żywo"');
    expect(() => readCsv("Tytuł;Czas\nUtwór;3:90")).toThrow();
  });
  it("zapisuje i odczytuje typy pozycji i czas radiowy w CSV", () => {
    const d = demoData();
    const p = { ...d.playlists[0], mode: "radio" as const, startsAt: "18:00" };
    const tracks = d.tracks
      .slice(0, 2)
      .map((t) => ({ ...t, kind: "jingle" as const, note: "Start; reklamy" }));
    const text = planCsv(p, tracks);
    const restored = readCsv(text);
    expect(restored.map((t) => t.duration)).toEqual(
      tracks.map((t) => t.duration),
    );
    expect(restored[0].kind).toBe("jingle");
    expect(restored[0].note).toBe("Start; reklamy");
    expect(text).toContain("18:04:32");
  });
  it("odtwarza JSON z nowymi identyfikatorami bez utraty kolejności", () => {
    const d = demoData(),
      tracks = d.tracks.slice(0, 2);
    const p = {
      ...d.playlists[0],
      trackIds: tracks.map((t) => t.id).reverse(),
      mode: "radio" as const,
      startsAt: "20:00",
      targetSeconds: 1800,
    };
    const next = readPlanJson(JSON.parse(planJson(p, tracks)));
    expect(next.playlist.id).not.toBe(p.id);
    expect(next.playlist.mode).toBe("radio");
    expect(next.playlist.startsAt).toBe("20:00");
    expect(
      next.playlist.trackIds.map(
        (id) => next.tracks.find((t) => t.id === id)?.title,
      ),
    ).toEqual([tracks[1].title, tracks[0].title]);
    const invalid = JSON.parse(planJson(p, tracks));
    invalid.tracks[0].kind = "unknown";
    expect(() => readPlanJson(invalid)).toThrow();
  });
  it("zapisuje nagrania w IndexedDB, żeby były dostępne po ponownym uruchomieniu", async () => {
    const saved = new Map<string, unknown>();
    const request = (result?: unknown) => ({ result }) as any;
    const fakeDb = {
      close() {},
      transaction() {
        const tx: any = {};
        tx.objectStore = () => ({
          put(value: unknown, key: string) {
            saved.set(key, value);
            const r = request(key);
            queueMicrotask(() => { r.onsuccess?.(); tx.oncomplete?.(); });
            return r;
          },
        });
        return tx;
      },
    };
    const open = vi.fn(() => {
      const r: any = request(fakeDb);
      queueMicrotask(() => r.onsuccess?.());
      return r;
    });
    vi.stubGlobal("indexedDB", { open });
    try {
      const file = new File(["sample"], "sample.wav");
      expect(await audioStore.put("persist-test", file)).toBe(true);
      expect(saved.get("persist-test")).toBe(file);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("gdy zapis w przeglądarce się nie uda, nagranie działa do końca sesji", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        throw new Error("Brak miejsca.");
      },
    });
    try {
      const file = new File(["sample"], "sample.wav");
      expect(await audioStore.put("session-test", file)).toBe(false);
      expect(await audioStore.get("session-test")).toBe(file);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

import { tidyData } from "./tidy";
describe("Porządki po wczytaniu", () => {
  it("kończy zawieszoną analizę i usuwa dawny przykładowy uszkodzony plik", () => {
    const d = demoData();
    d.tracks.push({ id: "demo-8", title: "Broken Signal.wav", artist: "", duration: 0, bpm: null, energy: null, status: "failed", size: 1, filename: "x", demo: true });
    d.tracks[0].status = "pending";
    d.playlists[0].trackIds.push("demo-8");
    const t = tidyData(d);
    expect(t.tracks.some((x) => x.id === "demo-8")).toBe(false);
    expect(t.playlists[0].trackIds.includes("demo-8")).toBe(false);
    expect(t.tracks.every((x) => x.status !== "pending")).toBe(true);
    const clean = demoData();
    expect(tidyData(clean)).toBe(clean); // bez zmian — ten sam obiekt
  });
});
