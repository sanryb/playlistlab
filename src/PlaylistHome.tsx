import { Link } from "react-router-dom";
import { useState } from "react";
import { useStore } from "./store";
import { formatTime, positionsLabel, totalDuration } from "./lib";
import { MusicArtwork } from "./MusicArtwork";
import { isMusic, validMetric } from "./playlistOrdering";
import { usePreferences } from "./preferences";
import { ConfirmDialog } from "./components";
import type { Playlist } from "./types";

const TIP_KEY = "playlistlab-home-tip-hidden";
const readTipHidden = () => {
  try {
    return localStorage.getItem(TIP_KEY) === "1";
  } catch {
    return false;
  }
};

function edited(iso: string | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return "dziś";
  if (days === 1) return "wczoraj";
  if (days < 7) return days + " dni temu";
  return date.toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
}

export function PlaylistHome() {
  const store = useStore();
  const { preferences } = usePreferences();
  const [filter, setFilter] = useState<"all" | "radio" | "playlist">("all");
  const [tipHidden, setTipHidden] = useState(readTipHidden);
  const [doomed, setDoomed] = useState<Playlist | null>(null);
  const sorted = [...store.playlists].sort((a, b) =>
    (b.updated || "").localeCompare(a.updated || ""),
  );
  const count = (mode: "all" | "radio" | "playlist") =>
    store.playlists.filter(
      (p) => mode === "all" || (p.mode || "playlist") === mode,
    ).length;
  const plans = sorted.filter(
    (p) => filter === "all" || (p.mode || "playlist") === filter,
  );
  const hideTip = () => {
    setTipHidden(true);
    try {
      localStorage.setItem(TIP_KEY, "1");
    } catch {
      /* storage unavailable */
    }
  };
  const name = preferences.displayName.trim();
  return (
    <main id="main" tabIndex={-1} className="playlist-home">
      <header className="playlist-home-heading">
        <span>
          {name
            ? `CZEŚĆ, ${name.toLocaleUpperCase("pl")}!`
            : "TWOJA MUZYKA, TWÓJ PLAN"}
        </span>
        <h1>Moje plany</h1>
        <p>Wybierz plan, aby go edytować, albo utwórz nowy.</p>
      </header>
      <div className="home-create-single">
        <Link to="/new" className="button">
          <span aria-hidden="true">+</span> Utwórz nowy plan
        </Link>
      </div>
      {!tipHidden && (
        <section className="ux-tip" aria-label="Jak zacząć">
          <ol>
            <li>
              <b>1</b>
              <span>
                <strong>Utwórz plan</strong>Playlista albo audycja radiowa
              </span>
            </li>
            <li>
              <b>2</b>
              <span>
                <strong>Dodaj utwory</strong>Wystarczy tytuł i czas
              </span>
            </li>
            <li>
              <b>3</b>
              <span>
                <strong>Ułóż kolejność</strong>Przeciągnij albo użyj strzałek
              </span>
            </li>
          </ol>
          <button className="fl-text" onClick={hideTip}>
            Rozumiem, ukryj
          </button>
        </section>
      )}
      {store.playlists.length > 0 && (
        <div
          className="home-mode-filters"
          role="group"
          aria-label="Filtruj plany"
        >
          {(
            [
              ["all", "Wszystko"],
              ["radio", "Audycje"],
              ["playlist", "Playlisty"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label} <span className="ux-count">{count(value)}</span>
            </button>
          ))}
        </div>
      )}
      <section className="playlist-grid" aria-label="Zapisane plany">
        {plans.map((plan) => {
          const tracks = store.playlistTracks(plan);
          const rated = tracks.filter(
            (t) => isMusic(t) && validMetric(t, "energy") !== null,
          );
          const energy = rated.length
            ? Math.round(
                rated.reduce((sum, t) => sum + t.energy!, 0) / rated.length,
              )
            : null;
          const when = edited(plan.updated);
          return (
            <div className="playlist-home-item" key={plan.id}>
            <Link
              to={"/playlist/" + plan.id}
              className="playlist-home-card"
            >
              <span className="playlist-card-art">
                <MusicArtwork seed={plan.title} />
                <span
                  className={
                    "plan-mode-badge" +
                    (plan.mode === "radio" ? " is-radio" : "")
                  }
                >
                  {plan.mode === "radio" ? "◉ Audycja" : "♫ Playlista"}
                </span>
                <span className="playlist-open-icon" aria-hidden="true">
                  Otwórz →
                </span>
              </span>
              <strong>{plan.title}</strong>
              <small>
                {positionsLabel(tracks.length)} ·{" "}
                {formatTime(totalDuration(tracks))}
                {when ? " · edytowano " + when : ""}
              </small>
              {plan.mode === "radio" ? (
                <span className="playlist-card-energy">
                  Start {plan.startsAt || "18:00"} · Pasmo{" "}
                  {formatTime(plan.targetSeconds || 3600)}
                </span>
              ) : (
                energy !== null && (
                  <span className="playlist-card-energy">
                    <span aria-hidden="true">
                      <i style={{ width: energy + "%" }} />
                    </span>
                    Energia {energy}/100
                    {rated.length < tracks.filter(isMusic).length
                      ? " · część utworów"
                      : ""}
                  </span>
                )
              )}
            </Link>
              <button
                type="button"
                className="playlist-card-delete"
                aria-label={
                  (plan.mode === "radio" ? "Usuń audycję „" : "Usuń playlistę „") +
                  plan.title +
                  "”"
                }
                title={plan.mode === "radio" ? "Usuń audycję" : "Usuń playlistę"}
                onClick={() => setDoomed(plan)}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path
                    d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          );
        })}
      </section>
      {!plans.length && (
        <div className="ux-home-empty">
          <span aria-hidden="true">{filter === "radio" ? "◉" : "♫"}</span>
          <p>
            {filter === "radio"
              ? "Nie masz jeszcze żadnej audycji."
              : filter === "playlist"
                ? "Nie masz jeszcze żadnej playlisty."
                : "Nie masz jeszcze żadnego planu."}
          </p>
          <Link
            to={"/new" + (filter === "all" ? "" : "?mode=" + filter)}
            className="fl-text"
          >
            Utwórz{" "}
            {filter === "radio"
              ? "audycję"
              : filter === "playlist"
                ? "playlistę"
                : "pierwszy plan"}{" "}
            →
          </Link>
        </div>
      )}
      {store.notice && (
        <div className="fl-toast" role="status">
          {store.notice}
          <button
            className="fl-icon"
            aria-label="Zamknij komunikat"
            onClick={() => store.notify("")}
          >
            ×
          </button>
        </div>
      )}
      {doomed && (
        <ConfirmDialog
          title={doomed.mode === "radio" ? "Usunąć audycję?" : "Usunąć playlistę?"}
          confirmLabel={doomed.mode === "radio" ? "Usuń audycję" : "Usuń playlistę"}
          onConfirm={() => {
            store.deletePlaylist(doomed.id);
            store.notify("Usunięto „" + doomed.title + "”.");
          }}
          onClose={() => setDoomed(null)}
        >
          <p>
            „{doomed.title}” zostanie usunięta razem z kolejnością i
            ustawieniami. Utwory zostaną w bibliotece.
          </p>
          <p className="ux-confirm-warn">Tego nie da się cofnąć.</p>
        </ConfirmDialog>
      )}
    </main>
  );
}
