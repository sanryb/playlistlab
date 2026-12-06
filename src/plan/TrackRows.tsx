import type { Track } from "../types";
import { formatTime } from "../lib";
import { kindNames, schedule } from "../planning";
import { camelot, transition } from "../harmonic";
import { MusicArtwork } from "../MusicArtwork";

/** Lista pozycji planu albo biblioteki: godziny, tonacja, tagi, przejścia i akcje wiersza. */
export function TrackRows({
  list,
  inPlan,
  planTracks,
  start,
  radio,
  library,
  previewId,
  onPlay,
  onPreview,
  onEdit,
  onMove,
  onDrop,
  onAsk,
}: {
  /** Pokazywane pozycje (np. po wyszukiwaniu). */
  list: Track[];
  inPlan: boolean;
  /** Wszystkie pozycje planu — do godzin i oceny przejść. */
  planTracks: Track[];
  start: string;
  radio: boolean;
  library: boolean;
  previewId: string;
  onPlay: (track: Track, inPlan: boolean) => void;
  onPreview: (track: Track) => void;
  onEdit: (track: Track) => void;
  onMove: (from: number, to: number) => void;
  onDrop: (draggedId: string, index: number) => void;
  onAsk: (kind: "remove" | "forget", track: Track) => void;
}) {
  // Poprzedni utwór muzyczny — do oceny przejścia harmonicznego.
  const previous = new Map<string, Track>();
  let lastSong: Track | undefined;
  for (const t of planTracks) {
    if (t.kind && t.kind !== "song") continue;
    if (lastSong) previous.set(t.id, lastSong);
    lastSong = t;
  }
  return (
    <ol className="fl-items">
      {schedule(inPlan ? planTracks : list, start)
        .map((item, index) => ({ ...item, index }))
        .filter(({ track: t }) => list.some((x) => x.id === t.id))
        .map(({ track: t, start: begins, index }) => (
          <li
            key={t.id}
            className={t.id === previewId ? "is-playing" : undefined}
            aria-current={t.id === previewId ? "true" : undefined}
            draggable={inPlan}
            onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
            onDragOver={(e) => {
              if (inPlan) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (inPlan) onDrop(e.dataTransfer.getData("text/plain"), index);
            }}
          >
            <button
              className="music-row-number"
              aria-label={"Odsłuchaj " + t.title}
              onClick={() => onPlay(t, inPlan)}
            >
              <span>{index + 1}</span>
              <span aria-hidden="true">▶</span>
            </button>
            {radio && t.kind && t.kind !== "song" ? (
              <span
                className={"radio-item-art kind-" + t.kind}
                aria-hidden="true"
              >
                {t.kind === "talk"
                  ? "◎"
                  : t.kind === "jingle"
                    ? "≋"
                    : t.kind === "ad"
                      ? "◈"
                      : "Ⅱ"}
              </span>
            ) : (
              <MusicArtwork seed={t.title} small />
            )}
            <span
              className={"fl-kind " + (t.kind || "song")}
              aria-hidden="true"
            >
              {t.kind === "talk"
                ? "◎"
                : t.kind === "jingle"
                  ? "≋"
                  : t.kind === "ad"
                    ? "◈"
                    : t.kind === "break"
                      ? "Ⅱ"
                      : "♪"}
            </span>
            <button className="fl-item-name" onClick={() => onEdit(t)}>
              <strong>{t.title}</strong>
              <small>
                {radio && (
                  <span className="radio-item-type">
                    {kindNames[t.kind || "song"]}
                    {t.artist || !t.kind || t.kind === "song" ? " · " : ""}
                  </span>
                )}
                {t.artist ||
                  (t.kind && t.kind !== "song" ? "" : "Bez wykonawcy")}
                {t.note ? " · " + t.note : ""}
                {!radio && camelot(t.key) && (
                  <span className="ux-camelot" title={"Tonacja: " + t.key}>
                    {camelot(t.key)!.code}
                  </span>
                )}
                {(t.tags || []).map((tag) => (
                  <span key={tag} className="ux-tag">
                    #{tag}
                  </span>
                ))}
                {inPlan &&
                  !radio &&
                  previous.has(t.id) &&
                  (() => {
                    const tr = transition(previous.get(t.id)!, t);
                    return tr.level === "clash" ? (
                      <span className="ux-clash" title={tr.label}>
                        {" "}· ⚠{" "}
                        <span className="ux-clash-long">{tr.label}</span>
                        <span className="ux-clash-short" aria-hidden="true">
                          zgrzyt tonacji
                        </span>
                      </span>
                    ) : null;
                  })()}
                {t.status === "pending" && (
                  <span className="ux-analyzing"> · analiza nagrania…</span>
                )}
              </small>
            </button>
            {radio && inPlan && (
              <span className="fl-start" title={begins}>
                <small>Początek</small>
                <span>
                  {begins.slice(0, 5)}
                  <span className="fl-start-sec">{begins.slice(5, 8)}</span>
                  {begins.slice(8)}
                </span>
              </span>
            )}
            <span
              className={"fl-duration " + (!t.duration ? "fl-error" : "")}
            >
              {t.duration > 0 ? formatTime(t.duration) : "Wpisz czas"}
            </span>
            <div className="fl-item-actions">
              {inPlan && (
                <>
                  <button
                    className="fl-icon"
                    onClick={() => onMove(index, index - 1)}
                    disabled={index === 0}
                    aria-label={"Przesuń " + t.title + " wyżej"}
                  >
                    ↑
                  </button>
                  <button
                    className="fl-icon"
                    onClick={() => onMove(index, index + 1)}
                    disabled={
                      index === (inPlan ? planTracks.length : list.length) - 1
                    }
                    aria-label={"Przesuń " + t.title + " niżej"}
                  >
                    ↓
                  </button>
                </>
              )}
              <details className="fl-row-options">
                <summary aria-label={"Opcje pozycji " + t.title}>•••</summary>
                <div>
                  <button
                    onClick={(e) => {
                      e.currentTarget
                        .closest("details")
                        ?.removeAttribute("open");
                      onEdit(t);
                    }}
                  >
                    Edytuj opis
                  </button>
                  <button
                    onClick={(e) => {
                      e.currentTarget
                        .closest("details")
                        ?.removeAttribute("open");
                      onPreview(t);
                    }}
                  >
                    Odsłuchaj lokalnie
                  </button>
                  {inPlan ? (
                    <button
                      className="ux-menu-danger"
                      onClick={(e) => {
                        e.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        onAsk("remove", t);
                      }}
                    >
                      Usuń z planu…
                    </button>
                  ) : (
                    library && (
                      <button
                        className="ux-menu-danger"
                        onClick={(e) => {
                          e.currentTarget
                            .closest("details")
                            ?.removeAttribute("open");
                          onAsk("forget", t);
                        }}
                      >
                        Usuń z biblioteki…
                      </button>
                    )
                  )}
                </div>
              </details>
            </div>
          </li>
        ))}
    </ol>
  );
}
