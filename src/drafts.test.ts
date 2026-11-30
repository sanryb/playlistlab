import { describe, expect, it } from "vitest";
import { readDraft } from "./drafts";
import { demoData } from "./data";

describe("draft recovery", () => {
  const playlist = demoData().playlists[0];
  it("restores an unsaved order including an empty playlist", () => {
    expect(
      readDraft(
        playlist,
        JSON.stringify({ version: playlist.version, ids: [] }),
      ),
    ).toEqual([]);
    const ids = [...playlist.trackIds].reverse();
    expect(
      readDraft(playlist, JSON.stringify({ version: playlist.version, ids })),
    ).toEqual(ids);
  });
  it("rejects drafts from an earlier saved version", () => {
    expect(
      readDraft(
        playlist,
        JSON.stringify({ version: playlist.version - 1, ids: [] }),
      ),
    ).toEqual(playlist.trackIds);
  });
  it("rejects malformed drafts and duplicate track IDs", () => {
    for (const raw of [
      "{",
      "null",
      JSON.stringify({ version: playlist.version, ids: ["a", "a"] }),
      JSON.stringify({ version: playlist.version, ids: [4] }),
    ]) {
      expect(readDraft(playlist, raw)).toEqual(playlist.trackIds);
    }
  });
});
