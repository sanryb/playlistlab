import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, ConfirmDialog, Dialog } from "../components";
import { useStore } from "../store";
import { download } from "../lib";
import { planCsv, planJson } from "../planning";
import type { Playlist, Track } from "../types";

const safeName = (s: string) => s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_");

/** Edycja planu: nazwa, tryb, godzina i długość audycji, notatki, usuwanie. */
export function PlanSettingsDialog({
  plan,
  close,
}: {
  plan: Playlist;
  close: () => void;
}) {
  const store = useStore(),
    navigate = useNavigate();
  const radio = plan.mode === "radio",
    start = plan.startsAt || "18:00",
    target = plan.targetSeconds || 3600;
  const [settingsMode, setSettingsMode] = useState<"playlist" | "radio">(
    radio ? "radio" : "playlist",
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <Dialog
      title={radio ? "Edytuj audycję" : "Edytuj playlistę"}
      onClose={close}
    >
      <form
        className="fl-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const title = String(f.get("title")).trim();
          if (!title) return;
          store.remember(plan.id);
          store.savePlaylist({
            ...plan,
            title,
            description: String(f.get("description") || ""),
            mode: settingsMode,
            ...(settingsMode === "radio"
              ? {
                  startsAt: String(f.get("start")),
                  targetSeconds: Number(f.get("minutes")) * 60,
                }
              : {}),
          });
          close();
        }}
      >
        <label>
          Nazwa
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={plan.title}
          />
        </label>
        <label>
          Tryb
          <select
            value={settingsMode}
            onChange={(e) =>
              setSettingsMode(e.target.value as "playlist" | "radio")
            }
          >
            <option value="playlist">Playlista</option>
            <option value="radio">Audycja radiowa</option>
          </select>
        </label>
        {settingsMode === "radio" && (
          <div className="fl-form-grid">
            <label>
              Godzina rozpoczęcia
              <input
                name="start"
                type="time"
                required
                defaultValue={start}
              />
            </label>
            <label>
              Długość audycji (min)
              <input
                name="minutes"
                type="number"
                required
                min="1"
                max="1440"
                defaultValue={target / 60}
              />
            </label>
          </div>
        )}
        <label>
          Notatki <span>(opcjonalnie)</span>
          <textarea
            name="description"
            rows={3}
            maxLength={10000}
            defaultValue={plan.description}
          />
        </label>
        <div className="fl-modal-actions">
          <Button>Zapisz zmiany</Button>
          <Button secondary type="button" onClick={close}>
            Anuluj
          </Button>
        </div>
      </form>
      <div className="ux-danger">
        {confirmDelete ? (
          <>
            <p>
              Usunąć „{plan.title}”? Utwory zostaną w bibliotece, ale planu
              nie da się przywrócić.
            </p>
            <div className="fl-modal-actions">
              <button
                type="button"
                className="button ux-danger-btn"
                onClick={() => {
                  const title = plan.title;
                  store.deletePlaylist(plan.id);
                  close();
                  navigate("/playlists");
                  store.notify("Usunięto plan „" + title + "”.");
                }}
              >
                Tak, usuń plan
              </button>
              <Button
                secondary
                type="button"
                onClick={() => setConfirmDelete(false)}
              >
                Nie usuwaj
              </Button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="ux-link-danger"
            onClick={() => setConfirmDelete(true)}
          >
            Usuń ten plan…
          </button>
        )}
      </div>
    </Dialog>
  );
}

/** Pobranie kopii planu: JSON, wydruk / PDF, CSV. */
export function ExportDialog({
  plan,
  tracks,
  close,
}: {
  plan: Playlist;
  tracks: Track[];
  close: () => void;
}) {
  const radio = plan.mode === "radio";
  return (
    <Dialog title="Zapisz kopię planu" onClose={close}>
      <p className="fl-dialog-intro">
        Twój plan już zapisuje się na tym urządzeniu. Możesz też pobrać
        kopię.
      </p>
      <div className="fl-export">
        <section>
          <h3>Do ponownego otwarcia</h3>
          <p>Kopia zachowa kolejność, godziny i notatki — otworzysz ją później w PlaylistLab.</p>
          <Button
            onClick={() =>
              download(
                planJson(plan, tracks),
                safeName(plan.title) + ".json",
                "application/json",
              )
            }
          >
            Pobierz kopię planu
          </Button>
        </section>
        <section>
          <h3>Do druku</h3>
          <p>
            {radio
              ? "Ramówka z godzinami i miejscem na notatki."
              : "Lista z czasami, BPM i tonacją."}{" "}
            W oknie drukowania wybierz „Zapisz jako PDF”.
          </p>
          <Button
            secondary
            onClick={() => {
              close();
              setTimeout(() => window.print(), 50);
            }}
          >
            Drukuj / PDF
          </Button>
        </section>
        <section>
          <h3>Do arkusza</h3>
          <p>Lista pozycji z czasami — otworzysz ją w Excelu lub Arkuszach Google.</p>
          <Button
            secondary
            onClick={() =>
              download(
                planCsv(plan, tracks),
                safeName(plan.title) + ".csv",
                "text/csv;charset=utf-8",
              )
            }
          >
            Pobierz do arkusza
          </Button>
        </section>
      </div>
      <p className="fl-caption">
        Eksport zawiera informacje, bez plików muzycznych.
      </p>
    </Dialog>
  );
}

/** Zapisanie planu jako własnego szablonu. */
export function TemplateDialog({
  plan,
  close,
}: {
  plan: Playlist;
  close: () => void;
}) {
  const store = useStore(),
    radio = plan.mode === "radio";
  return (
    <Dialog title="Zapisz jako szablon" onClose={() => close()}>
      <form
        className="fl-form"
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(
            new FormData(e.currentTarget).get("name") || "",
          ).trim();
          if (!name) return;
          store.copyPlaylist(plan.id, { title: name, template: true });
          close();
          store.notify(
            "Zapisano szablon „" +
              name +
              "”. Wybierzesz go przy tworzeniu nowego planu.",
          );
        }}
      >
        <p className="fl-dialog-intro">
          Szablon zapamięta kolejność, pozycje
          {radio ? ", godzinę rozpoczęcia i długość audycji" : ""}. Plan
          „{plan.title}” zostanie bez zmian.
        </p>
        <label>
          Nazwa szablonu
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={plan.title}
            data-autofocus
          />
        </label>
        <div className="fl-modal-actions">
          <Button type="submit">Zapisz szablon</Button>
          <Button secondary type="button" onClick={() => close()}>
            Anuluj
          </Button>
        </div>
      </form>
    </Dialog>
  );
}


export type Asking =
  | { kind: "remove" | "forget"; track: Track }
  | { kind: "plan" }
  | { kind: "template" }
  | null;

/** Potwierdzenia usuwania: pozycji z planu, utworu z biblioteki, całego planu. */
export function DeleteConfirmations({
  asking,
  plan,
  onRemove,
  close,
}: {
  asking: Asking;
  plan?: Playlist;
  onRemove: (trackId: string) => void;
  close: () => void;
}) {
  const store = useStore(),
    navigate = useNavigate();
  const radio = plan?.mode === "radio";
  return (
    <>
      {asking?.kind === "remove" && plan && (
        <ConfirmDialog
          title={radio ? "Usunąć pozycję z audycji?" : "Usunąć utwór z playlisty?"}
          confirmLabel="Usuń z planu"
          onConfirm={() => onRemove(asking.track.id)}
          onClose={close}
        >
          <p>
            „{asking.track.title}” zniknie z planu „{plan.title}”. Zostanie w
            bibliotece, więc możesz go dodać ponownie.
          </p>
        </ConfirmDialog>
      )}
      {asking?.kind === "forget" &&
        (() => {
          const track = asking.track;
          const usedIn = store.playlists.filter((p) =>
            p.trackIds.includes(track.id),
          );
          return (
            <ConfirmDialog
              title="Usunąć z biblioteki?"
              confirmLabel="Usuń na zawsze"
              onConfirm={() => {
                void store.deleteTrack(track.id);
                store.notify("Usunięto „" + track.title + "” z biblioteki.");
              }}
              onClose={close}
            >
              <p>
                „{track.title}” zniknie z biblioteki
                {usedIn.length
                  ? " i z " +
                    (usedIn.length === 1 ? "planu" : "planów") +
                    ": " +
                    usedIn.map((p) => "„" + p.title + "”").join(", ")
                  : ""}
                . Dołączone nagranie też zostanie usunięte.
              </p>
              <p className="ux-confirm-warn">Tego nie da się cofnąć.</p>
            </ConfirmDialog>
          );
        })()}
      {asking?.kind === "plan" && plan && (
        <ConfirmDialog
          title={radio ? "Usunąć audycję?" : "Usunąć playlistę?"}
          confirmLabel={radio ? "Usuń audycję" : "Usuń playlistę"}
          onConfirm={() => {
            const title = plan.title;
            store.deletePlaylist(plan.id);
            navigate("/playlists");
            store.notify("Usunięto „" + title + "”.");
          }}
          onClose={close}
        >
          <p>
            „{plan.title}” zostanie usunięta razem z
            kolejnością i ustawieniami. Utwory zostaną w bibliotece.
          </p>
          <p className="ux-confirm-warn">Tego nie da się cofnąć.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
