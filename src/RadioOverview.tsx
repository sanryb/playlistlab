import type { Track } from "./types";
import { formatTime, totalDuration } from "./lib";
import { kindNames, timeOfDay } from "./planning";
import { RadioFit } from "./RadioFit";

export function RadioOverview({
  tracks,
  start,
  target,
  settings,
  add,
}: {
  tracks: Track[];
  start: string;
  target: number;
  settings: () => void;
  add: (ids: string[]) => void;
}) {
  const total = totalDuration(tracks),
    missing = tracks.filter((t) => t.duration <= 0).length;
  const groups = Object.entries(kindNames)
    .map(([kind, label]) => ({
      kind,
      label,
      duration: tracks
        .filter((t) => (t.kind || "song") === kind)
        .reduce((sum, t) => sum + t.duration, 0),
    }))
    .filter((g) => g.duration > 0);
  return (
    <section className="radio-overview" aria-label="Czas i plan audycji">
      <div className="radio-overview-title">
        <h2>Plan audycji</h2>
        <button onClick={settings} className="fl-text">
          Zmień czas →
        </button>
      </div>
      <div className="radio-time-stats">
        <div>
          <span>Rozpoczęcie</span>
          <strong>{start}</strong>
        </div>
        <div>
          <span>Koniec pasma</span>
          <strong>{timeOfDay(start, target, { short: true })}</strong>
        </div>
        <div>
          <span>Ułożono</span>
          <strong>
            {formatTime(total)} <small>/ {formatTime(target)}</small>
          </strong>
        </div>
        <div className={total > target ? "radio-overrun" : ""}>
          <span>{total > target ? "Przekroczenie" : "Do wypełnienia"}</span>
          <strong>{formatTime(Math.abs(target - total))}</strong>
        </div>
      </div>
      <div
        className="radio-timeline"
        role="img"
        aria-label={`Ułożono ${formatTime(total)} z ${formatTime(target)}. ${total > target ? "Przekroczono czas." : "Pozostało " + formatTime(target - total) + "."}`}
      >
        {tracks.map((t) => (
          <span
            key={t.id}
            className={"radio-segment kind-" + (t.kind || "song")}
            style={{
              width:
                (Math.max(0, t.duration) / Math.max(target, total, 1)) * 100 +
                "%",
            }}
            title={`${t.title} · ${formatTime(t.duration)}`}
          />
        ))}
      </div>
      <div className="radio-time-legend">
        {groups.map((g) => (
          <span key={g.kind}>
            <i className={"kind-" + g.kind} />
            {g.label} <strong>{formatTime(g.duration)}</strong>
          </span>
        ))}
        {!groups.length && <span>Dodaj pierwszą pozycję do harmonogramu.</span>}
      </div>
      {missing > 0 && (
        <p className="radio-overrun" role="status">
          Uzupełnij czas {missing} pozycji, aby harmonogram był pełny.
        </p>
      )}
      <RadioFit tracks={tracks} target={target} add={add} />
    </section>
  );
}
