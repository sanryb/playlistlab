import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button, ConfirmDialog } from "./components";
import { useStore } from "./store";
import { usePreferences } from "./preferences";
import { useEffect, useRef, useState } from "react";
import {
  radioTemplates,
  templateTracks,
  type RadioTemplateId,
} from "./radioTools";
import { formatTime, positionsLabel, totalDuration } from "./lib";
import { kindNames } from "./planning";

export function NewPlan() {
  const { preferences } = usePreferences();
  const [formError, setFormError] = useState("");
  const [template, setTemplate] = useState<RadioTemplateId>("empty");
  /** Własny szablon użytkownika (id) albo "" — bez szablonu. */
  const [own, setOwn] = useState("");
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const selectedTemplate = radioTemplates.find((t) => t.id === template)!;
  const [params, setParams] = useSearchParams(),
    navigate = useNavigate(),
    store = useStore();
  const mode = params.get("mode"),
    selected = mode === "radio" || mode === "playlist";
  const ownTemplates = store.templates.filter(
    (t) => (t.mode || "playlist") === mode,
  );
  const ownSelected = ownTemplates.find((t) => t.id === own);
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selected) titleRef.current?.focus({ preventScroll: false });
  }, [mode, selected]);
  return (
    <main id="main" tabIndex={-1} className="new-plan-page">
      <span className="ux-eyebrow">KROK PO KROKU</span>
      <h1>Nowy plan</h1>
      <p>Dwa proste kroki. Wszystko możesz później zmienić.</p>
      <h2 className="ux-step">
        <b>1</b> Co chcesz ułożyć?
      </h2>
      <div className="plan-mode-choices" role="group" aria-label="Rodzaj planu">
        <button
          aria-pressed={mode === "playlist"}
          onClick={() => setParams({ mode: "playlist" })}
        >
          <span aria-hidden="true">♫</span>
          <strong>Playlista</strong>
          <small>
            Muzyka dla siebie — na trening, do pracy, na sen. Możesz ułożyć ją
            według energii.
          </small>
        </button>
        <button
          className="radio-choice"
          aria-pressed={mode === "radio"}
          onClick={() => setParams({ mode: "radio" })}
        >
          <span aria-hidden="true">◉</span>
          <strong>Audycja radiowa</strong>
          <small>
            Muzyka, wejścia prowadzącego i jingle w ustalonym czasie, z
            godzinami emisji.
          </small>
        </button>
      </div>
      {!selected && (
        <p className="ux-muted ux-step-hint">
          Wybierz jedną z opcji powyżej, aby przejść dalej.
        </p>
      )}
      {selected && (
        <form
          key={mode}
          className="fl-form new-plan-form"
          onSubmit={(e) => {
            e.preventDefault();
            setFormError("");
            const f = new FormData(e.currentTarget),
              title = String(f.get("title") || "").trim();
            const minutes = Number(f.get("minutes")),
              startsAt = String(f.get("start") || "18:00");
            if (!title) {
              setFormError("Wpisz nazwę planu.");
              titleRef.current?.focus();
              return;
            }
            if (
              mode === "radio" &&
              (!Number.isFinite(minutes) ||
                minutes < 1 ||
                minutes > 1440 ||
                !/^([01]\d|2[0-3]):[0-5]\d$/.test(startsAt))
            ) {
              setFormError(
                "Sprawdź godzinę rozpoczęcia i długość audycji (1–1440 minut).",
              );
              return;
            }
            if (ownSelected) {
              const id = store.copyPlaylist(ownSelected.id, {
                title,
                template: false,
                ...(mode === "radio"
                  ? { startsAt, targetSeconds: minutes * 60 }
                  : {}),
              });
              navigate("/playlist/" + id);
              return;
            }
            const items = mode === "radio" ? templateTracks(template) : [];
            if (totalDuration(items) > minutes * 60 && mode === "radio") {
              setFormError(
                "Wybrany szablon jest dłuższy niż audycja. Wydłuż audycję albo wybierz „Pusta audycja”.",
              );
              return;
            }
            const id = store.createPlaylist(title, "", {
              mode,
              startsAt,
              targetSeconds: mode === "radio" ? minutes * 60 : 3600,
            });
            if (items.length) store.addTracksToPlaylist(items, id);
            navigate("/playlist/" + id);
          }}
        >
          <h2 className="ux-step">
            <b>2</b>{" "}
            {mode === "radio" ? "Szczegóły audycji" : "Nazwij playlistę"}
          </h2>
          <label>
            Nazwa
            <input
              ref={titleRef}
              key={own}
              defaultValue={ownSelected?.title}
              name="title"
              required
              maxLength={120}
              placeholder={
                mode === "radio"
                  ? "Np. Nocne pasmo"
                  : "Np. Muzyka na dobry dzień"
              }
            />
          </label>
          {ownTemplates.length > 0 && (
            <fieldset className="ux-templates ux-own-templates">
              <legend>
                Twoje szablony <span>(opcjonalnie)</span>
              </legend>
              <div className="ux-template-grid">
                <label
                  className={"ux-template" + (own === "" ? " is-selected" : "")}
                >
                  <input
                    type="radio"
                    name="own"
                    checked={own === ""}
                    onChange={() => setOwn("")}
                  />
                  <strong>Bez własnego szablonu</strong>
                  <small>
                    {mode === "radio"
                      ? "Pusta audycja albo gotowy szablon poniżej."
                      : "Pusta playlista."}
                  </small>
                </label>
                {ownTemplates.map((t) => {
                  const items = store.playlistTracks(t);
                  return (
                    <label
                      key={t.id}
                      className={
                        "ux-template" + (own === t.id ? " is-selected" : "")
                      }
                    >
                      <input
                        type="radio"
                        name="own"
                        checked={own === t.id}
                        onChange={() => {
                          setOwn(t.id);
                          setTemplate("empty");
                        }}
                      />
                      <strong>{t.title}</strong>
                      <small>{t.description || (mode === "radio" ? `Start ${t.startsAt || "18:00"}` : "Twoja playlista")}</small>
                      <em>
                        {positionsLabel(items.length)} ·{" "}
                        {formatTime(totalDuration(items))}
                      </em>
                      <button
                        type="button"
                        className="ux-template-delete"
                        aria-label={"Usuń szablon " + t.title}
                        title="Usuń szablon"
                        onClick={(e) => {
                          e.preventDefault();
                          setDeleting({ id: t.id, title: t.title });
                        }}
                      >
                        ×
                      </button>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {mode === "radio" && (
            <div className="fl-form-grid">
              <label>
                Godzina rozpoczęcia
                <input
                  type="time"
                  name="start"
                  required
                  key={"s" + own}
                  defaultValue={ownSelected?.startsAt || preferences.radioStart}
                />
              </label>
              <label>
                Długość audycji (min)
                <input
                  type="number"
                  name="minutes"
                  required
                  min="1"
                  max="1440"
                  key={"m" + own}
                  defaultValue={
                    ownSelected?.targetSeconds
                      ? ownSelected.targetSeconds / 60
                      : preferences.radioMinutes
                  }
                />
              </label>
            </div>
          )}
          {mode === "radio" && !ownSelected && (
            <fieldset className="ux-templates">
              <legend>
                Szablon na start <span>(opcjonalnie)</span>
              </legend>
              <div className="ux-template-grid">
                {radioTemplates.map((t) => (
                  <label
                    key={t.id}
                    className={
                      "ux-template" + (template === t.id ? " is-selected" : "")
                    }
                  >
                    <input
                      type="radio"
                      name="template"
                      value={t.id}
                      checked={template === t.id}
                      onChange={() => setTemplate(t.id)}
                    />
                    <strong>{t.name}</strong>
                    <small>{t.detail}</small>
                    <em>
                      {t.items.length
                        ? `${positionsLabel(t.items.length)} · ${formatTime(totalDuration(templateTracks(t.id)))}`
                        : "Bez gotowych pozycji"}
                    </em>
                  </label>
                ))}
              </div>
              {selectedTemplate.items.length > 0 && (
                <details className="ux-template-preview">
                  <summary>
                    Zobacz, co zawiera szablon „{selectedTemplate.name}”
                  </summary>
                  <ul>
                    {selectedTemplate.items.map((t, i) => (
                      <li key={i}>
                        <span>
                          {t.title}
                          <small>{kindNames[t.kind]}</small>
                        </span>
                        <strong>{formatTime(t.duration)}</strong>
                      </li>
                    ))}
                  </ul>
                  <small>
                    Czasy są przykładowe i możesz je edytować. Muzykę dodasz po
                    utworzeniu audycji.
                  </small>
                </details>
              )}
            </fieldset>
          )}
          {formError && (
            <p className="fl-error" role="alert">
              {formError}
            </p>
          )}
          <div className="ux-form-actions">
            <Button type="submit">
              {mode === "radio" ? "Utwórz audycję" : "Utwórz playlistę"} →
            </Button>
            <Link to="/playlists" className="fl-text">
              Anuluj
            </Link>
          </div>
        </form>
      )}
      {deleting && (
        <ConfirmDialog
          title="Usunąć szablon?"
          confirmLabel="Usuń szablon"
          onConfirm={() => {
            store.deletePlaylist(deleting.id);
            if (own === deleting.id) setOwn("");
          }}
          onClose={() => setDeleting(null)}
        >
          <p>
            Szablon „{deleting.title}” zniknie z listy. Plany utworzone z niego
            zostaną bez zmian.
          </p>
        </ConfirmDialog>
      )}
    </main>
  );
}
