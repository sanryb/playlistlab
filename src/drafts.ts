import type { Playlist } from "./types";

export function readDraft(playlist: Playlist, raw: string | null): string[] {
  try {
    const draft = JSON.parse(raw || "null");
    if (
      draft?.version === playlist.version &&
      Array.isArray(draft.ids) &&
      draft.ids.length <= 100 &&
      draft.ids.every((id: unknown) => typeof id === "string") &&
      new Set(draft.ids).size === draft.ids.length
    )
      return draft.ids;
  } catch {
    /* Invalid or obsolete drafts never replace saved data. */
  }
  return playlist.trackIds;
}
