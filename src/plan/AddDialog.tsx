import { useState, type ReactNode } from "react";
import { Button, Dialog } from "../components";
import { useStore } from "../store";
import { formatTime } from "../lib";
import type { Playlist } from "../types";

/** „Dodaj do planu”: wpisanie pozycji, wybór z biblioteki, lista CSV/JSON albo pliki audio. */
export function AddDialog({
  plan,
  radio,
  initialTab,
  itemForm,
  busy,
  analysisAvailable,
  analysisNeedsLogin,
  close,
  onTabChange,
  onAddSelected,
  onPickList,
  onPickAudio,
}: {
  plan?: Playlist;
  radio: boolean;
  initialTab: "manual" | "library" | "files";
  itemForm: ReactNode;
  busy: string;
  analysisAvailable: boolean | null;
  analysisNeedsLogin: boolean;
  close: () => void;
  onTabChange: () => void;
  onAddSelected: (ids: string[]) => void;
  onPickList: () => void;
  onPickAudio: () => void;
}) {
  const store = useStore();
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string[]>([]);
  const filtered = store.tracks.filter((t) =>
    (t.title + " " + t.artist + " " + (t.tags || []).join(" "))
      .toLocaleLowerCase("pl")
      .includes(query.toLocaleLowerCase("pl")),
  );
  return (
    <Dialog
      title={radio ? "Dodaj do audycji" : "Dodaj do playlisty"}
      onClose={close}
    >
      <div className="ux-tabs" role="tablist" aria-label="Sposób dodawania">
        {(
          [
            ["manual", "✎", "Wpisz"],
            ["library", "♪", "Z biblioteki"],
            ["files", "⤒", "Z pliku"],
          ] as const
        ).map(([value, icon, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => {
              setTab(value);
              onTabChange();
            }}
          >
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </div>
      {tab === "manual" && itemForm}
      {tab === "library" && (
        <div className="fl-picker">
          <p className="fl-dialog-intro">
            Wybierz pozycje, które chcesz dodać. Nie potrzebujesz nagrań.
          </p>
          {!plan ? (
            <p>Otwórz plan, aby dodać do niego zapisane pozycje.</p>
          ) : (
            <>
              <input
                aria-label="Szukaj zapisanej pozycji"
                placeholder="Szukaj…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {filtered.filter((t) => t.duration > 0).length === 0 && (
                <p className="ux-muted">
                  {query
                    ? "Nic nie pasuje do wyszukiwania."
                    : "Biblioteka jest pusta. Dodaj utwór w zakładce „Wpisz”."}
                </p>
              )}
              <div className="fl-pick-list">
                {filtered
                  .filter((t) => t.duration > 0)
                  .map((t) => (
                    <label key={t.id}>
                      <input
                        type="checkbox"
                        checked={selected.includes(t.id)}
                        disabled={plan.trackIds.includes(t.id)}
                        onChange={(e) =>
                          setSelected((s) =>
                            e.target.checked
                              ? [...s, t.id]
                              : s.filter((x) => x !== t.id),
                          )
                        }
                      />
                      <span>
                        {t.title}
                        <small>{t.artist}</small>
                      </span>
                      <small>
                        {formatTime(t.duration)}
                        {plan.trackIds.includes(t.id)
                          ? " · już w planie"
                          : ""}
                      </small>
                    </label>
                  ))}
              </div>
              <Button
                disabled={!selected.length}
                onClick={() => {
                  onAddSelected(
                    selected.filter((x) => !plan.trackIds.includes(x)),
                  );
                  close();
                }}
              >
                Dodaj wybrane ({selected.length})
              </Button>
            </>
          )}
        </div>
      )}
      {tab === "files" && (
        <div className="fl-import-options">
          <section>
            <h3>Masz gotową listę?</h3>
            <p>
              Wczytaj listę z arkusza (tytuł, wykonawca, czas) albo otwórz
              kopię planu pobraną wcześniej z PlaylistLab.
            </p>
            <Button secondary onClick={onPickList}>
              Wybierz plik
            </Button>
            <small>
              Arkusz zapisany jako CSV: Tytuł;Wykonawca;Czas · np. Mój utwór;Anna;3:45
            </small>
          </section>
          <section>
            <h3>Chcesz też odsłuchiwać?</h3>
            <p>
              Opcjonalnie wskaż MP3 lub WAV. Odczytamy długość, a plik
              zapamiętamy w tej przeglądarce — nie trzeba go wgrywać
              ponownie.
            </p>
            <Button
              secondary
              disabled={!!busy}
              onClick={onPickAudio}
            >
              Wybierz pliki z komputera
            </Button>
            <small>
              {analysisAvailable
                ? "BPM, energia i tonacja wykryją się same: nagranie trafia do nas tylko na chwilę i od razu je usuwamy. Pliki do odsłuchu zapamięta ta przeglądarka."
                : analysisNeedsLogin
                  ? "Nagrania zostają w tej przeglądarce. Automatyczne wykrywanie BPM, energii i tonacji działa po zalogowaniu."
                  : "Nagrania nie są nigdzie wysyłane — zapamięta je ta przeglądarka."}
            </small>
          </section>
        </div>
      )}
    </Dialog>
  );
}
