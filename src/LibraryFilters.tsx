import { useState } from "react";
import type { Track } from "./types";
import { bpmOf } from "./lib";
import { camelot, camelotKeys } from "./harmonic";

/** „house, Wieczór,  house” → ["house", "Wieczór"] (najwyżej 20 tagów po 40 znaków). */
export const parseTags = (text: string) =>
  [
    ...new Set(
      text
        .split(",")
        .map((t) => t.trim().slice(0, 40))
        .filter(Boolean),
    ),
  ].slice(0, 20);

export type Filters = {
  tags: string[];
  bpmMin: string;
  bpmMax: string;
  /** Kod Camelota, np. „8A”. */
  key: string;
  /** Także tonacje zgodne z wybraną (sąsiednie na kole). */
  compatible: boolean;
};
export const noFilters: Filters = {
  tags: [],
  bpmMin: "",
  bpmMax: "",
  key: "",
  compatible: false,
};
export const activeFilters = (f: Filters) =>
  f.tags.length + (f.bpmMin || f.bpmMax ? 1 : 0) + (f.key ? 1 : 0);

/** Wszystkie tagi z biblioteki, od najczęściej używanych. */
export function allTags(tracks: Track[]) {
  const count = new Map<string, number>();
  for (const t of tracks)
    for (const tag of t.tags || []) count.set(tag, (count.get(tag) || 0) + 1);
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pl"))
    .map(([tag]) => tag);
}

function keyMatches(track: Track, code: string, compatible: boolean) {
  const k = camelot(track.key);
  if (!k) return false;
  if (k.code === code) return true;
  if (!compatible) return false;
  const n = Number(code.slice(0, -1)),
    letter = code.slice(-1);
  const near = (x: number) => ((x + 11) % 12) + 1;
  return (
    (k.letter === letter && (k.number === near(n - 1) || k.number === near(n + 1))) ||
    (k.number === n && k.letter !== letter)
  );
}

export function matchesFilters(track: Track, f: Filters) {
  if (f.tags.some((tag) => !(track.tags || []).includes(tag))) return false;
  const bpm = bpmOf(track);
  const min = f.bpmMin ? Number(f.bpmMin) : null,
    max = f.bpmMax ? Number(f.bpmMax) : null;
  if ((min !== null || max !== null) && !bpm) return false;
  if (min !== null && bpm! < min) return false;
  if (max !== null && bpm! > max) return false;
  if (f.key && !keyMatches(track, f.key, f.compatible)) return false;
  return true;
}

export function LibraryFilters({
  tracks,
  filters,
  onChange,
}: {
  tracks: Track[];
  filters: Filters;
  onChange: (f: Filters) => void;
}) {
  const tags = allTags(tracks),
    active = activeFilters(filters);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  // Na telefonie filtry są schowane pod przyciskiem, żeby lista była od razu widoczna.
  const [open, setOpen] = useState(false);
  return (
    <div
      className={"ux-filters" + (open ? " is-open" : "")}
      role="group"
      aria-label="Filtry biblioteki"
    >
      <button
        type="button"
        className="ux-filters-toggle"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Filtry{active ? ` (${active})` : ""} <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      <div className="ux-filter-tags">
        <span className="ux-filter-label">Tagi</span>
        {tags.length ? (
          tags.map((tag) => {
            const on = filters.tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                className="ux-chip"
                aria-pressed={on}
                onClick={() =>
                  set({
                    tags: on
                      ? filters.tags.filter((x) => x !== tag)
                      : [...filters.tags, tag],
                  })
                }
              >
                #{tag}
              </button>
            );
          })
        ) : (
          <small className="ux-muted">
            Brak tagów — dodasz je w opisie utworu („Więcej szczegółów”).
          </small>
        )}
      </div>
      <div className="ux-filter-row">
        <label>
          BPM od
          <input
            type="number"
            min="30"
            max="300"
            inputMode="numeric"
            placeholder="—"
            value={filters.bpmMin}
            onChange={(e) => set({ bpmMin: e.target.value })}
          />
        </label>
        <label>
          do
          <input
            type="number"
            min="30"
            max="300"
            inputMode="numeric"
            placeholder="—"
            value={filters.bpmMax}
            onChange={(e) => set({ bpmMax: e.target.value })}
          />
        </label>
        <label>
          Tonacja
          <select
            value={filters.key}
            onChange={(e) => set({ key: e.target.value })}
          >
            <option value="">Dowolna</option>
            {camelotKeys.map((k) => (
              <option key={k.code} value={k.code}>
                {k.code} · {k.key}
              </option>
            ))}
          </select>
        </label>
        {filters.key && (
          <label className="ux-check">
            <input
              type="checkbox"
              checked={filters.compatible}
              onChange={(e) => set({ compatible: e.target.checked })}
            />
            także zgodne tonacje
          </label>
        )}
        {active > 0 && (
          <button
            type="button"
            className="fl-text"
            onClick={() => onChange(noFilters)}
          >
            Wyczyść filtry ({active})
          </button>
        )}
      </div>
    </div>
  );
}
