import { useState } from "react";
import { Button, Dialog } from "./components";
import { useStore } from "./store";
import type { Track } from "./types";
import { bpmOf } from "./lib";
import {
  isMusic,
  orderPlaylist,
  orderProfiles,
  validMetric,
  type OrderProfile,
} from "./playlistOrdering";

function EnergyChart({ tracks, label }: { tracks: Track[]; label: string }) {
  const music = tracks.filter(isMusic);
  const segments: string[][] = [[]];
  music.forEach((track, index) => {
    const value = validMetric(track, "energy");
    if (value === null) {
      segments.push([]);
      return;
    }
    segments[segments.length - 1].push(
      `${music.length <= 1 ? 150 : 5 + (index / (music.length - 1)) * 290},${60 - value * 0.52}`,
    );
  });
  return (
    <svg
      className="energy-chart"
      viewBox="0 0 300 68"
      role="img"
      aria-label={label}
    >
      {[8, 34, 60].map((y) => (
        <line
          key={y}
          x1="0"
          x2="300"
          y1={y}
          y2={y}
          stroke="currentColor"
          opacity=".1"
        />
      ))}
      {segments.map((points, i) => (
        <g key={i}>
          <polyline
            points={points.join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {points.map((point, j) => {
            const [cx, cy] = point.split(",");
            return <circle key={j} cx={cx} cy={cy} r="3" fill="currentColor" />;
          })}
        </g>
      ))}
    </svg>
  );
}

function Parameters({ tracks, close }: { tracks: Track[]; close: () => void }) {
  const store = useStore();
  const [values, setValues] = useState(() =>
    Object.fromEntries(
      tracks.map((t) => [
        t.id,
        { bpm: bpmOf(t)?.toString() || "", energy: t.energy?.toString() ?? "" },
      ]),
    ),
  );
  const [error, setError] = useState("");
  return (
    <Dialog title="BPM i energia utworów" onClose={close}>
      <form
        className="energy-parameters"
        onSubmit={(e) => {
          e.preventDefault();
          for (const value of Object.values(values)) {
            if (
              (value.bpm.trim() &&
                (!Number.isFinite(Number(value.bpm)) ||
                  Number(value.bpm) < 30 ||
                  Number(value.bpm) > 300)) ||
              (value.energy.trim() &&
                (!Number.isFinite(Number(value.energy)) ||
                  Number(value.energy) < 0 ||
                  Number(value.energy) > 100))
            ) {
              setError(
                "BPM: od 30 do 300. Energia: od 0 do 100. Puste pole oznacza brak danych.",
              );
              return;
            }
          }
          tracks.forEach((t) => {
            const v = values[t.id];
            const bpm = v.bpm.trim() ? Number(v.bpm) : null;
            store.updateTrack(t.id, {
              bpm,
              manualBpm: bpm ?? undefined,
              energy: v.energy.trim() ? Number(v.energy) : null,
            });
          });
          close();
          store.notify("Zapisano BPM i energię.");
        }}
      >
        <p>
          Energia to Twoja ocena od 0 (spokojnie) do 100 (intensywnie). BPM to
          tempo utworu. Parametry zapisują się również w innych playlistach z
          tym utworem.
        </p>
        <div className="energy-parameter-list">
          {tracks.map((t) => (
            <div className="energy-parameter-row" key={t.id}>
              <strong>{t.title}</strong>
              <label>
                BPM
                <input
                  type="number"
                  min="30"
                  max="300"
                  step="any"
                  placeholder="—"
                  value={values[t.id].bpm}
                  onChange={(e) =>
                    setValues({
                      ...values,
                      [t.id]: { ...values[t.id], bpm: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Energia
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  placeholder="—"
                  value={values[t.id].energy}
                  onChange={(e) =>
                    setValues({
                      ...values,
                      [t.id]: { ...values[t.id], energy: e.target.value },
                    })
                  }
                />
              </label>
            </div>
          ))}
        </div>
        {error && (
          <p className="fl-error" role="alert">
            {error}
          </p>
        )}
        <div className="fl-modal-actions">
          <Button type="submit">Zapisz parametry</Button>
          <Button secondary type="button" onClick={close}>
            Anuluj
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function PlaylistEnergy({
  tracks,
  apply,
}: {
  tracks: Track[];
  apply: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false),
    [profile, setProfile] = useState<OrderProfile>("climax"),
    [parameters, setParameters] = useState(false);
  const [undo, setUndo] = useState<{
    before: string[];
    after: string[];
  } | null>(null);
  const [message, setMessage] = useState("");
  const selected = orderProfiles.find((p) => p.id === profile)!;
  const music = tracks.filter(isMusic),
    known = music.filter((t) => validMetric(t, "energy") !== null);
  const usable = music.filter(
    (t) => validMetric(t, selected.metric) !== null,
  ).length;
  const suggested = orderPlaylist(tracks, profile);
  const changed = suggested.some((t, i) => t.id !== tracks[i].id);
  const canUndo =
    undo && tracks.map((t) => t.id).join("|") === undo.after.join("|");
  const average = known.length
    ? Math.round(known.reduce((sum, t) => sum + t.energy!, 0) / known.length)
    : null;
  const applyOrder = () => {
    const after = suggested.map((t) => t.id);
    setUndo({ before: tracks.map((t) => t.id), after });
    apply(after);
    setMessage("Zastosowano: " + selected.name + ".");
  };
  return (
    <section
      className="energy-panel"
      aria-label="Energia i układanie playlisty"
    >
      <div className="energy-overview">
        <div className="energy-summary">
          <span>ENERGIA PLAYLISTY</span>
          <strong>
            {average === null
              ? "Dodaj energię utworów"
              : (average < 35
                  ? "Spokojna"
                  : average < 65
                    ? "Zbalansowana"
                    : "Intensywna") +
                " · " +
                average +
                "/100"}
          </strong>
          <small>
            {known.length
              ? `${known.length} z ${music.length} utworów z oceną energii`
              : "Uzupełnij parametry, by zobaczyć przebieg"}
          </small>
        </div>
        <div className="energy-mini-chart">
          {known.length > 0 && (
            <>
              <EnergyChart
                tracks={tracks}
                label="Obecny przebieg energii od 0 do 100, według kolejności utworów"
              />
              <span>
                Początek <span>Koniec</span>
              </span>
            </>
          )}
        </div>
        <button
          className="energy-toggle"
          aria-expanded={open}
          aria-controls="energy-options"
          onClick={() => setOpen(!open)}
        >
          {open ? "Zwiń opcje ↑" : "Ułóż playlistę ↗"}
        </button>
      </div>
      {open && (
        <div className="energy-options" id="energy-options">
          <h2>Jaki klimat wybierasz?</h2>
          <div
            className="energy-profiles"
            role="group"
            aria-label="Sposób układania"
          >
            {orderProfiles.map((p) => (
              <button
                key={p.id}
                aria-pressed={p.id === profile}
                onClick={() => {
                  setProfile(p.id);
                  setMessage("");
                }}
              >
                <span aria-hidden="true">{p.icon}</span>
                {p.name}
              </button>
            ))}
          </div>
          <div className="energy-proposal">
            <div>
              <h3>{selected.name}</h3>
              <p>{selected.detail}</p>
              <small>
                Układamy obecne utwory. Profil nie dobiera nowej muzyki. Pozycje
                radiowe i utwory bez{" "}
                {selected.metric === "bpm" ? "BPM" : "oceny energii"} zachowują
                miejsce.
              </small>
            </div>
            <button
              className="fl-text"
              disabled={!music.length}
              onClick={() => setParameters(true)}
            >
              BPM i energia utworów →
            </button>
          </div>
          {usable < 2 ? (
            <p className="energy-hint">
              Uzupełnij {selected.metric === "bpm" ? "BPM" : "energię"}{" "}
              przynajmniej dwóch utworów, aby zaproponować kolejność.
            </p>
          ) : (
            <>
              <div className="energy-preview">
                <div className="energy-preview-heading">
                  <strong>Proponowana kolejność</strong>
                  {selected.metric === "energy" && (
                    <EnergyChart
                      tracks={suggested}
                      label="Podgląd proponowanego przebiegu energii"
                    />
                  )}
                </div>
                <ol>
                  {suggested.map((t, i) => (
                    <li key={t.id}>
                      <span>{i + 1}</span>
                      <strong>{t.title}</strong>
                      <small>
                        {isMusic(t)
                          ? selected.metric === "bpm"
                            ? (validMetric(t, "bpm") ?? "—") + " BPM"
                            : (validMetric(t, "energy") ?? "—") + "/100"
                          : "Stałe miejsce"}
                      </small>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="energy-apply">
                <Button disabled={!changed} onClick={applyOrder}>
                  Zastosuj kolejność
                </Button>
                {!changed && (
                  <small>Playlista jest już w tej kolejności.</small>
                )}
                {usable < music.length && (
                  <small>
                    Brak parametrów: {music.length - usable} utworów.
                  </small>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {(message || canUndo) && (
        <div className="energy-message" role="status">
          {message}
          {canUndo && (
            <button
              className="fl-text"
              onClick={() => {
                apply(undo.before);
                setUndo(null);
                setMessage("Przywrócono poprzednią kolejność.");
              }}
            >
              Cofnij układanie
            </button>
          )}
        </div>
      )}
      {parameters && (
        <Parameters tracks={music} close={() => setParameters(false)} />
      )}
    </section>
  );
}
