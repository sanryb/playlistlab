import { createPortal } from "react-dom";
import type { Playlist, Track } from "./types";
import { bpmOf, formatTime, positionsLabel, totalDuration } from "./lib";
import { kindNames, schedule, timeOfDay } from "./planning";
import { camelot } from "./harmonic";

/**
 * Wersja do druku (i do „Zapisz jako PDF”). Na ekranie jest ukryta —
 * pokazuje ją tylko okno drukowania (style @media print w ux.css).
 */
export function PrintSheet({
  plan,
  tracks,
}: {
  plan: Playlist;
  tracks: Track[];
}) {
  const radio = plan.mode === "radio",
    start = plan.startsAt || "18:00",
    target = plan.targetSeconds || 3600,
    total = totalDuration(tracks),
    diff = total - target;
  const printed = new Date().toLocaleString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return createPortal(
    <article className="print-sheet" aria-hidden="true">
      <header>
        <span className="print-type">
          {radio ? "Audycja radiowa" : "Playlista"}
        </span>
        <h1>{plan.title}</h1>
        <p className="print-meta">
          {radio && (
            <>
              Emisja {start}–{timeOfDay(start, target, { short: true })}
              {" · "}
            </>
          )}
          {positionsLabel(tracks.length)} · łącznie {formatTime(total)}
          {radio &&
            (diff === 0
              ? " · idealnie w czasie"
              : diff > 0
                ? ` · za długo o ${formatTime(diff)}`
                : ` · brakuje ${formatTime(-diff)}`)}
        </p>
        {plan.description && (
          <p className="print-description">{plan.description}</p>
        )}
      </header>
      <table>
        <thead>
          <tr>
            <th className="print-num">#</th>
            {radio && <th>Godzina</th>}
            <th>{radio ? "Pozycja" : "Tytuł"}</th>
            {radio ? <th>Rodzaj</th> : <th>Wykonawca</th>}
            <th className="print-right">Czas</th>
            {!radio && <th className="print-right">BPM</th>}
            {!radio && <th>Tonacja</th>}
            <th className="print-notes">Notatki</th>
          </tr>
        </thead>
        <tbody>
          {schedule(tracks, start).map(({ track: t, start: at }, i) => (
            <tr key={t.id}>
              <td className="print-num">{i + 1}</td>
              {radio && <td className="print-time">{at}</td>}
              <td>
                <strong>{t.title}</strong>
                {radio && t.artist && <small>{t.artist}</small>}
              </td>
              {radio ? (
                <td>{kindNames[t.kind || "song"]}</td>
              ) : (
                <td>{t.artist}</td>
              )}
              <td className="print-right">
                {t.duration > 0 ? formatTime(t.duration) : "—"}
              </td>
              {!radio && (
                <td className="print-right">
                  {bpmOf(t) ? Math.round(bpmOf(t)!) : ""}
                </td>
              )}
              {!radio && (
                <td>
                  {camelot(t.key) ? `${camelot(t.key)!.code} · ${t.key}` : ""}
                </td>
              )}
              <td className="print-notes">{t.note}</td>
            </tr>
          ))}
          {radio && (
            <tr className="print-end">
              <td className="print-num" />
              <td className="print-time">{timeOfDay(start, total)}</td>
              <td colSpan={4}>Koniec audycji</td>
            </tr>
          )}
        </tbody>
      </table>
      <footer>PlaylistLab · wydrukowano {printed}</footer>
    </article>,
    document.body,
  );
}
