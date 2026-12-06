import { useRef, useState } from "react";
import { Button, Dialog } from "./components";
import { useStore } from "./store";
import type { Track } from "./types";
import { bpmOf, fileProblem } from "./lib";
import { useAnalysis } from "./analysis";
import { api } from "./services/api";
import { audioStore } from "./services/storage";
import {
  isMusic,
  orderPlaylist,
  orderProfiles,
  validMetric,
  type OrderProfile,
  usesCamelot,
} from "./playlistOrdering";
import { camelot, transitions } from "./harmonic";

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
  // Wykrywanie przez librosę (backend). Wyniki trafiają do formularza — zapisuje je dopiero „Zapisz parametry”.
  const { available, needsLogin } = useAnalysis();
  const [keys, setKeys] = useState<Record<string, string>>(() =>
    Object.fromEntries(tracks.filter((t) => t.key).map((t) => [t.id, t.key!])),
  );
  const [detecting, setDetecting] = useState<
    Record<string, { busy: boolean; text: string; error?: boolean }>
  >({});
  const [withAudio, setWithAudio] = useState<string[] | null>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const pickFor = useRef<string | null>(null);
  const anyBusy = Object.values(detecting).some((d) => d.busy);

  async function detect(t: Track, chosen?: File) {
    const file = chosen ?? (await audioStore.get(t.id).catch(() => undefined));
    if (!file) {
      // Brak zapisanego nagrania — poproś o plik dla tego utworu.
      pickFor.current = t.id;
      filePicker.current?.click();
      return;
    }
    setDetecting((d) => ({
      ...d,
      [t.id]: { busy: true, text: "Analiza nagrania…" },
    }));
    try {
      const r = await api.analyze(file);
      setValues((v) => ({
        ...v,
        [t.id]: { bpm: String(r.bpm), energy: String(r.energy) },
      }));
      setKeys((k) => ({ ...k, [t.id]: r.key }));
      setDetecting((d) => ({
        ...d,
        [t.id]: {
          busy: false,
          text: `Wykryto: ${r.bpm} BPM · energia ${r.energy} · ${r.key}`,
        },
      }));
      if (chosen) {
        await audioStore.put(t.id, chosen);
        store.updateTrack(t.id, {
          filename: chosen.name,
          size: chosen.size,
          demo: false,
        });
      }
    } catch (e) {
      setDetecting((d) => ({
        ...d,
        [t.id]: {
          busy: false,
          error: true,
          text: e instanceof Error ? e.message : "Analiza nie powiodła się.",
        },
      }));
    }
  }

  async function detectAll() {
    const ready: Track[] = [];
    for (const t of tracks)
      if (await audioStore.get(t.id).catch(() => undefined)) ready.push(t);
    setWithAudio(ready.map((t) => t.id));
    for (const t of ready) await detect(t);
  }

  return (
    <Dialog title="BPM i energia utworów" onClose={close}>
      <input
        ref={filePicker}
        type="file"
        accept=".mp3,.wav,audio/mpeg,audio/wav"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          const t = tracks.find((x) => x.id === pickFor.current);
          e.target.value = "";
          if (!file || !t) return;
          const problem = fileProblem(file);
          if (problem)
            setDetecting((d) => ({
              ...d,
              [t.id]: { busy: false, error: true, text: problem },
            }));
          else void detect(t, file);
        }}
      />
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
              key: keys[t.id] || undefined,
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
        {available && (
          <div className="ux-detect-all">
            <span>
              <strong>Automatyczne wykrywanie</strong> — librosa analizuje
              nagranie i podpowiada BPM, energię i tonację. Wyniki możesz
              poprawić przed zapisem.
            </span>
            <button
              type="button"
              className="ux-tool"
              disabled={anyBusy}
              onClick={() => void detectAll()}
            >
              <span aria-hidden="true">♪</span>Wykryj dla utworów z nagraniem
            </button>
          </div>
        )}
        {withAudio && withAudio.length === 0 && (
          <p className="ux-muted">
            Żaden utwór nie ma jeszcze podłączonego nagrania. Użyj „Wykryj”
            przy utworze, aby wskazać plik MP3/WAV.
          </p>
        )}
        {available === false &&
          (needsLogin ? (
            <p className="ux-muted">
              Automatyczne wykrywanie BPM i energii działa po zalogowaniu.
              Bez konta wpisz wartości ręcznie.
            </p>
          ) : (
            <p className="ux-muted">
              Automatyczne wykrywanie BPM i energii działa, gdy uruchomiony jest
              backend z biblioteką librosa.
            </p>
          ))}
        <div className="energy-parameter-list">
          {tracks.map((t) => (
            <div
              className={
                "energy-parameter-row" + (available ? " with-detect" : "")
              }
              key={t.id}
            >
              <strong>
                {t.title}
                {keys[t.id] && (
                  <small className="ux-key">Tonacja: {keys[t.id]}</small>
                )}
                {detecting[t.id] && (
                  <small
                    className={
                      "ux-detect-status" +
                      (detecting[t.id].error ? " is-error" : "")
                    }
                    role="status"
                  >
                    {detecting[t.id].text}
                  </small>
                )}
              </strong>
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
              {available && (
                <button
                  type="button"
                  className="ux-detect"
                  disabled={detecting[t.id]?.busy}
                  onClick={() => void detect(t)}
                  title="Wykryj BPM, energię i tonację z nagrania"
                >
                  {detecting[t.id]?.busy ? "…" : "♪ Wykryj"}
                </button>
              )}
            </div>
          ))}
        </div>
        {error && (
          <p className="fl-error" role="alert">
            {error}
          </p>
        )}
        <div className="fl-modal-actions">
          <Button type="submit" disabled={anyBusy}>
            Zapisz parametry
          </Button>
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
  const harmony = transitions(tracks),
    harmonyAfter = transitions(suggested);
  const metricName =
    selected.metric === "bpm"
      ? "BPM"
      : selected.metric === "key"
        ? "tonacji"
        : "oceny energii";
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
          {harmony.rated > 0 && (
            <small
              className={"ux-harmony" + (harmony.clashes ? " has-clash" : "")}
            >
              Przejścia harmoniczne: {harmony.good} z {harmony.rated} zgodnych
            </small>
          )}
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
                radiowe i utwory bez {metricName} zachowują miejsce
                {selected.metric === "key" ? ", a pierwszy utwór otwiera playlistę" : ""}.
              </small>
              {selected.metric !== "key" && usesCamelot(selected.id) && (
                <small className="energy-camelot">
                  ◎ Uwzględnia koło Camelota: utwory o podobnej{" "}
                  {selected.metric === "bpm" ? "prędkości" : "energii"} ustawiamy
                  tak, żeby tonacje do siebie pasowały.
                </small>
              )}
            </div>
            <button
              className="fl-text"
              disabled={!music.length}
              onClick={() => setParameters(true)}
            >
              BPM i energia utworów →
            </button>
          </div>
          {usable < (selected.metric === "key" ? 3 : 2) ? (
            <p className="energy-hint">
              {selected.metric === "key"
                ? "Uzupełnij tonację przynajmniej trzech utworów (wykrywa ją analiza nagrania albo wybierzesz ją w opisie utworu), aby zaproponować kolejność."
                : `Uzupełnij ${selected.metric === "bpm" ? "BPM" : "energię"} przynajmniej dwóch utworów, aby zaproponować kolejność.`}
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
                            ? (camelot(t.key) && usesCamelot(selected.id)
                                ? camelot(t.key)!.code + " · "
                                : "") +
                              (validMetric(t, "bpm") ?? "—") +
                              " BPM"
                            : selected.metric === "key"
                              ? (camelot(t.key)?.code ?? "—") +
                                (validMetric(t, "bpm")
                                  ? " · " + Math.round(validMetric(t, "bpm")!) + " BPM"
                                  : "")
                              : (camelot(t.key) && usesCamelot(selected.id)
                                  ? camelot(t.key)!.code + " · "
                                  : "") +
                                (validMetric(t, "energy") ?? "—") +
                                "/100"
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
                  <small>
                    {selected.metric === "key"
                      ? "Obecna kolejność ma już najpłynniejsze przejścia."
                      : "Playlista jest już w tej kolejności."}
                  </small>
                )}
                {(selected.metric === "key" || usesCamelot(selected.id)) &&
                  changed &&
                  harmony.rated > 0 && (
                    <small>
                      Zgrzyty tonacji: {harmony.clashes} → {harmonyAfter.clashes}
                    </small>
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
