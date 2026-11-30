import { useState } from "react";
import { Button, Dialog } from "./components";
import { useStore } from "./store";
import type { Track } from "./types";
import { formatTime, totalDuration } from "./lib";
import { fitMusicToTime } from "./radioTools";

export function RadioFit({
  tracks,
  target,
  add,
}: {
  tracks: Track[];
  target: number;
  add: (ids: string[]) => void;
}) {
  const store = useStore(),
    [open, setOpen] = useState(false),
    [message, setMessage] = useState("");
  const remaining = Math.max(0, target - totalDuration(tracks)),
    missing = tracks.some(
      (t) => !Number.isFinite(t.duration) || t.duration <= 0,
    );
  const proposed =
    open && !missing
      ? fitMusicToTime(
          store.tracks,
          remaining,
          tracks.map((t) => t.id),
        )
      : [];
  const added = totalDuration(proposed);
  return (
    <>
      <div className="radio-fit-action">
        <button
          className="radio-fit-button"
          disabled={missing || remaining < 1}
          onClick={() => {
            setOpen(true);
            setMessage("");
          }}
        >
          ✦ Dobierz muzykę do czasu
        </button>
        <small>
          {missing
            ? "Najpierw uzupełnij czasy pozycji."
            : remaining < 1
              ? "Pasmo jest już wypełnione."
              : "Z Twojej biblioteki, bez powtórek."}
        </small>
      </div>
      {message && (
        <p className="radio-fit-success" role="status">
          {message}
        </p>
      )}
      {open && (
        <Dialog
          title="Muzyka dopasowana do pasma"
          onClose={() => setOpen(false)}
        >
          <div className="radio-fit-summary">
            <span>
              Wolny czas<strong>{formatTime(remaining)}</strong>
            </span>
            <span>
              Propozycja<strong>{formatTime(added)}</strong>
            </span>
            <span>
              Pozostanie
              <strong>{formatTime(Math.max(0, remaining - added))}</strong>
            </span>
          </div>
          <p className="fl-dialog-intro">
            Wybieramy zestaw utworów, który możliwie najlepiej wypełnia wolny
            czas. Dodamy go na końcu planu; później możesz zmienić kolejność.
          </p>
          {missing ? (
            <p className="radio-fit-empty">
              Uzupełnij brakujące czasy w planie.
            </p>
          ) : proposed.length ? (
            <ol className="radio-fit-list">
              {proposed.map((t) => (
                <li key={t.id}>
                  <div>
                    <strong>{t.title}</strong>
                    <small>{t.artist || "Bez wykonawcy"}</small>
                  </div>
                  <span>{formatTime(t.duration)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="radio-fit-empty">
              Nie ma pasujących utworów spoza tej audycji. Dodaj krótsze utwory
              do biblioteki przez „Dodaj pozycję” albo „Dodaj pliki”.
            </p>
          )}
          <div className="fl-modal-actions">
            <Button
              disabled={!proposed.length || missing || added > remaining}
              onClick={() => {
                add(proposed.map((t) => t.id));
                setOpen(false);
                setMessage(
                  "Dodano utwory: " +
                    proposed.length +
                    " · " +
                    formatTime(added) +
                    ". Możesz zmienić ich kolejność w harmonogramie.",
                );
              }}
            >
              Dodaj propozycję ({proposed.length})
            </Button>
            <Button secondary onClick={() => setOpen(false)}>
              Anuluj
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
