import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Button } from "../components";
import { kindNames, type ItemKind } from "../planning";
import { camelot, camelotKeys } from "../harmonic";

/** Formularz pozycji (dodawanie i edycja): tytuł, czas, rodzaj, tonacja, tagi, notatka. */
export type Draft = {
  id?: string;
  title: string;
  artist: string;
  duration: string;
  kind: ItemKind;
  note: string;
  key: string;
  tags: string;
};
export const blank = (): Draft => ({
  title: "",
  artist: "",
  duration: "3:00",
  kind: "song",
  note: "",
  key: "",
  tags: "",
});

export function ItemForm({
  draft,
  setDraft,
  radio,
  formError,
  onSubmit,
  onCancel,
}: {
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  radio: boolean;
  formError: string;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}) {
  return (
    <form className="fl-form" onSubmit={onSubmit}>
      {(radio || draft.kind !== "song") && (
        <label>
          Rodzaj pozycji
          <select
            value={draft.kind}
            onChange={(e) =>
              setDraft({ ...draft, kind: e.target.value as ItemKind })
            }
          >
            {Object.entries(kindNames).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Tytuł
        <input
          required
          maxLength={500}
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="Nazwa utworu lub pozycji"
        />
      </label>
      <label>
        Czas (min:sek)
        <input
          required
          inputMode="numeric"
          pattern="[0-9]{1,4}:[0-5][0-9]"
          value={draft.duration}
          onChange={(e) => setDraft({ ...draft, duration: e.target.value })}
          placeholder="3:45"
        />
      </label>
      <details className="fl-details">
        <summary>
          Więcej szczegółów{" "}
          <span className="ux-muted">(wykonawca, tonacja, tagi, notatka)</span>
        </summary>
        <div className="fl-form">
          <label>
            Wykonawca
            <input
              maxLength={500}
              value={draft.artist}
              onChange={(e) => setDraft({ ...draft, artist: e.target.value })}
            />
          </label>
          {draft.kind === "song" && (
            <label>
              Tonacja <span>(do miksowania harmonicznego)</span>
              <select
                value={draft.key}
                onChange={(e) => setDraft({ ...draft, key: e.target.value })}
              >
                <option value="">Nie wiem / brak</option>
                {draft.key && !camelot(draft.key) && (
                  <option value={draft.key}>{draft.key}</option>
                )}
                {camelotKeys.map((k) => (
                  <option key={k.key} value={k.key}>
                    {k.code} · {k.key}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Tagi <span>(oddziel przecinkami)</span>
            <input
              maxLength={400}
              value={draft.tags}
              placeholder="np. house, wieczór, rozgrzewka"
              onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
            />
          </label>
          <label>
            Notatka
            <textarea
              rows={2}
              maxLength={10000}
              value={draft.note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
            />
          </label>
        </div>
      </details>
      {formError && (
        <p className="fl-error" role="alert">
          {formError}
        </p>
      )}
      <div className="fl-modal-actions">
        <Button type="submit">{draft.id ? "Zapisz" : "Dodaj"}</Button>
        <Button secondary type="button" onClick={onCancel}>
          Anuluj
        </Button>
      </div>
    </form>
  );
}
