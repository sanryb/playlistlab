import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Button, ConfirmDialog, Dialog } from "./components";
import { useStore } from "./store";
import {
  download,
  fileProblem,
  formatTime,
  moveTrack,
  positionsLabel,
  totalDuration,
} from "./lib";
import { audioStore, inspectAudio } from "./services/storage";
import { checkAnalysis, useAnalysisAvailable } from "./analysis";
import {
  kindNames,
  planCsv,
  planJson,
  readCsv,
  readPlanJson,
  schedule,
  secondsFromText,
  type ItemKind,
} from "./planning";
import type { Track } from "./types";
import { MusicArtwork } from "./MusicArtwork";
import { PlaylistEnergy } from "./PlaylistEnergy";
import { RadioOverview } from "./RadioOverview";
import { HelpDialog } from "./HelpDialog";
import { camelot, camelotKeys, transition } from "./harmonic";
import { PrintSheet } from "./PrintSheet";
import { LibraryFilters, matchesFilters, noFilters, parseTags, type Filters } from "./LibraryFilters";

type Modal = "create" | "item" | "add" | "settings" | "export" | "help" | null;
type Draft = {
  id?: string;
  title: string;
  artist: string;
  duration: string;
  kind: ItemKind;
  note: string;
  key: string;
  tags: string;
};
const blank = (): Draft => ({
  title: "",
  artist: "",
  duration: "3:00",
  kind: "song",
  note: "",
  key: "",
  tags: "",
});

const safeName = (s: string) => s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_");

function LocalPreview({
  track,
  version,
  attach,
  close,
  autoPlay,
  position,
  onEnded,
  onPrev,
  onNext,
}: {
  track: Track;
  version: number;
  attach: () => void;
  close: () => void;
  autoPlay?: boolean;
  /** Np. „2 z 6” — gdy grana jest cała playlista. */
  position?: string;
  onEnded?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const [url, setUrl] = useState("");
  const player = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    // Odtwarzanie startuje samo po kliknięciu ▶ (przeglądarka może je zablokować — wtedy zostaje przycisk w odtwarzaczu).
    if (url && autoPlay) player.current?.play().catch(() => {});
  }, [url, autoPlay]);
  useEffect(() => {
    let active = true,
      temp = "";
    setUrl("");
    audioStore
      .get(track.id)
      .then((file) => {
        if (active && file) {
          temp = URL.createObjectURL(file);
          setUrl(temp);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      if (temp) URL.revokeObjectURL(temp);
    };
  }, [track.id, version]);
  return (
    <section className="fl-preview" aria-label="Odsłuch lokalny">
      <div>
        <strong>{track.title}</strong>
        <small>
          {position ? position + " · " : ""}
          {url
            ? "Odsłuch z Twojego komputera"
            : "Odsłuch jest opcjonalny. Wskaż lokalny plik."}
        </small>
      </div>
      {(onPrev || onNext) && (
        <span className="ux-player-steps">
          <button
            className="fl-icon"
            aria-label="Poprzedni utwór"
            title="Poprzedni"
            disabled={!onPrev}
            onClick={onPrev}
          >
            ⏮&#xFE0E;
          </button>
          <button
            className="fl-icon"
            aria-label="Następny utwór"
            title="Następny"
            disabled={!onNext}
            onClick={onNext}
          >
            ⏭&#xFE0E;
          </button>
        </span>
      )}
      {url ? (
        <audio
          ref={player}
          key={url}
          controls
          src={url}
          preload="metadata"
          onEnded={onEnded}
        />
      ) : (
        <Button secondary onClick={attach}>
          Wskaż plik
        </Button>
      )}
      <button className="fl-icon" aria-label="Zamknij odsłuch" onClick={close}>
        ×
      </button>
    </section>
  );
}

/** Gdzie i czy zapisały się zmiany. */
function SyncBadge() {
  const { syncState, retrySave } = useStore();
  if (syncState === "error")
    return (
      <span className="ux-saved is-error" role="status">
        ⚠ Nie zapisano na koncie{" "}
        <button className="fl-text" onClick={() => void retrySave()}>
          Spróbuj ponownie
        </button>
      </span>
    );
  const label = {
    local: [
      "✓ Zapisano w tej przeglądarce",
      "Bez konta plany są tylko na tym urządzeniu",
    ],
    loading: ["Wczytywanie planów z konta…", ""],
    saving: ["Zapisywanie…", "Zmiany wysyłane na Twoje konto"],
    saved: [
      "✓ Zapisano na koncie",
      "Plany są na serwerze — dostępne na każdym urządzeniu",
    ],
  }[syncState];
  return (
    <span className={"ux-saved is-" + syncState} title={label[1]} role="status">
      {label[0]}
    </span>
  );
}

/** Widok jednego planu (playlisty lub audycji) oraz biblioteki utworów. */
export function Workspace() {
  const analysisAvailable = useAnalysisAvailable();
  const store = useStore(),
    { id } = useParams(),
    location = useLocation(),
    navigate = useNavigate();
  const plan = store.playlists.find((p) => p.id === id),
    library = location.pathname === "/library";
  const [modal, setModal] = useState<Modal>(null),
    [settingsMode, setSettingsMode] = useState<"playlist" | "radio">(
      "playlist",
    );
  const [draft, setDraft] = useState<Draft>(blank),
    [tab, setTab] = useState<"manual" | "library" | "files">("manual");
  const [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [busy, setBusy] = useState(""),
    [formError, setFormError] = useState("");
  const [previewId, setPreviewId] = useState(""),
    /** Kolejka odtwarzania (cała playlista) — puste, gdy gramy jeden utwór. */
    [queue, setQueue] = useState<string[]>([]),
    /** Pozycje kolejki, które mają zapisany plik (sprawdzane przy starcie). */
    [playable, setPlayable] = useState<string[]>([]),
    [fileVersion, setFileVersion] = useState(0),
    [fileTarget, setFileTarget] = useState<string | null>(null);
  /** Plan, z którego właśnie usunięto pozycję — pokazuje pasek „Cofnij”. */
  const [removedFrom, setRemovedFrom] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [asking, setAsking] = useState<
    | { kind: "remove" | "forget"; track: Track }
    | { kind: "plan" }
    | { kind: "template" }
    | null
  >(null);
  const importRef = useRef<HTMLInputElement>(null),
    audioRef = useRef<HTMLInputElement>(null),
    attachmentRef = useRef<HTMLInputElement>(null),
    locked = useRef(false);
  const close = useCallback(() => {
    setModal(null);
    setFormError("");
    setConfirmDelete(false);
  }, []);
  useEffect(() => {
    setModal(null);
    setFormError("");
    setQuery("");
    setRemovedFrom("");
    setPreviewId("");
    setQueue([]);
    setAsking(null);
  }, [location.pathname]);
  // Ctrl+Z / Ctrl+Y (oraz Ctrl+Shift+Z) — cofanie zmian w otwartym planie.
  const historyStep = (back: boolean) => {
    if (!plan) return;
    const ok = back ? store.undo(plan.id) : store.redo(plan.id);
    setRemovedFrom("");
    store.notify(
      ok
        ? back
          ? "Cofnięto zmianę."
          : "Przywrócono zmianę."
        : back
          ? "Nie ma nic do cofnięcia."
          : "Nie ma nic do przywrócenia.",
    );
  };
  const historyKey = useRef(historyStep);
  historyKey.current = historyStep;
  useEffect(() => {
    if (!plan) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      const target = e.target as HTMLElement | null;
      // W polach tekstowych i otwartych oknach działa zwykłe cofanie przeglądarki.
      if (
        target?.closest("input, textarea, select, [contenteditable='true']") ||
        document.querySelector(".modal-backdrop")
      )
        return;
      e.preventDefault();
      historyKey.current(!(k === "y" || e.shiftKey));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [plan?.id]);
  const tracks = plan ? store.playlistTracks(plan) : [];
  const total = totalDuration(tracks),
    radio = plan?.mode === "radio",
    start = plan?.startsAt || "18:00",
    target = plan?.targetSeconds || 3600;
  const missing = tracks.filter((t) => t.duration <= 0).length;
  const preview = store.tracks.find((t) => t.id === previewId);

  /** Które pozycje mają plik audio w tej przeglądarce. */
  async function withFiles(ids: string[]) {
    const found = await Promise.all(
      ids.map((id) => audioStore.get(id).then((f) => !!f, () => false)),
    );
    return ids.filter((_, i) => found[i]);
  }
  /** Odtwórz plan po kolei od wskazanej pozycji (pomija pozycje bez pliku). */
  async function playAll(ids: string[], startId?: string) {
    const files = await withFiles(ids);
    setQueue(ids);
    setPlayable(files);
    const from = startId ? ids.indexOf(startId) : 0;
    const first =
      startId && !files.includes(startId)
        ? startId // kliknięty wiersz bez pliku — pokaż „Wskaż plik”
        : ids.slice(from).find((id) => files.includes(id));
    if (!first) {
      setPreviewId(ids[0] || "");
      store.notify(
        "Żadna pozycja nie ma jeszcze pliku audio. Wskaż pliki (Dodaj → Pliki z komputera), żeby odtworzyć całość.",
      );
      return;
    }
    setPreviewId(first);
  }
  const queueStep = (dir: 1 | -1) => {
    const order = queue.filter((id) => playable.includes(id) || id === previewId);
    const at = order.indexOf(previewId);
    return at < 0 ? undefined : order[at + dir];
  };
  const nextId = queue.length ? queueStep(1) : undefined,
    prevId = queue.length ? queueStep(-1) : undefined;
  const [filters, setFilters] = useState<Filters>(noFilters);
  const filtered = store.tracks.filter(
    (t) =>
      (t.title + " " + t.artist + " " + (t.tags || []).join(" "))
        .toLocaleLowerCase("pl")
        .includes(query.toLocaleLowerCase("pl")) &&
      // Filtry tagów, BPM i tonacji działają na stronie biblioteki.
      (!library || matchesFilters(t, filters)),
  );
  function openAdd() {
    setTab("manual");
    setDraft(blank());
    setSelected([]);
    setFormError("");
    setModal("add");
  }
  function edit(t: Track) {
    setDraft({
      id: t.id,
      title: t.title,
      artist: t.artist,
      duration: formatTime(t.duration),
      kind: t.kind || "song",
      note: t.note || "",
      key: t.key || "",
      tags: (t.tags || []).join(", "),
    });
    setFormError("");
    setModal("item");
  }
  function saveOrder(ids: string[]) {
    if (!plan || ids.join("|") === plan.trackIds.join("|")) return;
    store.remember(plan.id);
    store.savePlaylist({ ...plan, trackIds: ids });
  }
  function reorder(from: number, to: number) {
    setRemovedFrom("");
    if (plan) saveOrder(moveTrack(plan.trackIds, from, to));
  }
  function remove(tid: string) {
    if (plan) {
      saveOrder(plan.trackIds.filter((x) => x !== tid));
      setRemovedFrom(plan.id);
    }
  }
  function addManual(e: React.FormEvent) {
    e.preventDefault();
    const duration = secondsFromText(draft.duration);
    if (!draft.title.trim() || duration === null) {
      setFormError(
        "Podaj tytuł i czas, np. 3:45. Sekundy muszą być od 00 do 59.",
      );
      return;
    }
    const tags = parseTags(draft.tags);
    const patch = {
      title: draft.title.trim(),
      artist: draft.artist.trim(),
      duration,
      kind: draft.kind,
      note: draft.note,
      key: draft.kind === "song" && draft.key ? draft.key : undefined,
      tags: tags.length ? tags : undefined,
    };
    if (plan) store.remember(plan.id);
    if (draft.id) store.updateTrack(draft.id, patch);
    else
      store.addTracksToPlaylist(
        [
          {
            ...patch,
            id: crypto.randomUUID(),
            filename: "",
            bpm: null,
            energy: null,
            status: "ready",
            size: 0,
          },
        ],
        plan?.id,
      );
    close();
  }
  async function importList(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Lista może mieć maksymalnie 5 MB.");
      const text = await file.text();
      if (/\.json$/i.test(file.name)) {
        const next = readPlanJson(JSON.parse(text));
        store.importPlan(next.playlist, next.tracks);
        navigate("/playlist/" + next.playlist.id);
      } else {
        const next = readCsv(text);
        if (plan) store.remember(plan.id);
        store.addTracksToPlaylist(next, plan?.id);
      }
      close();
      setRemovedFrom("");
      store.notify(
        "Lista została dodana. Żadne nagrania nie zostały przesłane.",
      );
    } catch (e) {
      store.notify(
        e instanceof Error ? e.message : "Nie udało się odczytać listy.",
      );
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }
  async function readFiles(files: FileList | null, attachId?: string) {
    if (!files?.length || locked.current) return;
    locked.current = true;
    const added: Track[] = [],
      errors: string[] = [],
      toAnalyze: { id: string; file: File }[] = [],
      targetId = plan?.id;
    let notSaved = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setBusy("Odczytywanie " + (i + 1) + " z " + files.length + " plików…");
        try {
          const problem = fileProblem(file);
          if (problem) throw new Error(problem);
          const duration = await inspectAudio(file);
          const trackId = attachId || crypto.randomUUID();
          if (!(await audioStore.put(trackId, file))) notSaved++;
          toAnalyze.push({ id: trackId, file });
          if (attachId) {
            store.updateTrack(trackId, {
              filename: file.name,
              size: file.size,
              duration,
              demo: false,
            });
            setFileVersion((v) => v + 1);
            setPlayable((p) => (p.includes(trackId) ? p : [...p, trackId]));
          } else
            added.push({
              id: trackId,
              title: file.name.replace(/\.(mp3|wav)$/i, ""),
              artist: "",
              filename: file.name,
              duration,
              size: file.size,
              status: "ready",
              bpm: null,
              energy: null,
              kind: "song",
            });
        } catch (e) {
          errors.push(
            file.name +
              ": " +
              (e instanceof Error ? e.message : "błąd odczytu"),
          );
        }
      }
      if (added.length && targetId) store.remember(targetId);
      if (added.length) store.addTracksToPlaylist(added, targetId);
      // Jeśli backend ma librosę, BPM, energia i tonacja wykryją się same w tle.
      const analyze = toAnalyze.filter(
        ({ id }) =>
          !attachId ||
          (store.tracks.find((t) => t.id === id)?.kind ?? "song") === "song",
      );
      const analyzing = analyze.length > 0 && (await checkAnalysis());
      if (analyzing) store.analyzeInBackground(analyze);
      const storageNote = notSaved
        ? " Za mało miejsca w przeglądarce — " +
          (notSaved === 1 ? "1 nagranie działa" : notSaved + " nagrania działają") +
          " tylko do zamknięcia aplikacji."
        : "";
      store.notify(
        (errors.length
          ? errors.join(" · ")
          : attachId
            ? "Plik podłączony i zapisany w tej przeglądarce."
            : analyzing
              ? "Dodano pozycje. Trwa wykrywanie BPM, energii i tonacji…"
              : "Dodano pozycje. Nagrania zapisały się w tej przeglądarce.") +
          storageNote,
      );
      if (added.length || attachId) close();
    } finally {
      setBusy("");
      locked.current = false;
      if (audioRef.current) audioRef.current.value = "";
      if (attachmentRef.current) attachmentRef.current.value = "";
    }
  }
  const chooseFile = (tid: string) => {
    setFileTarget(tid);
    attachmentRef.current?.click();
  };
  function manualForm() {
    return (
      <form className="fl-form" onSubmit={addManual}>
        {(radio || draft.kind !== "song") && (
          <label>
            Rodzaj pozycji
            <select
              value={draft.kind}
              onChange={(e) =>
                setDraft({ ...draft, kind: e.target.value as ItemKind })
              }
            >
              {Object.entries(kindNames).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Tytuł
          <input
            required
            maxLength={500}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Nazwa utworu lub pozycji"
          />
        </label>
        <label>
          Czas (min:sek)
          <input
            required
            inputMode="numeric"
            pattern="[0-9]{1,4}:[0-5][0-9]"
            value={draft.duration}
            onChange={(e) => setDraft({ ...draft, duration: e.target.value })}
            placeholder="3:45"
          />
        </label>
        <details className="fl-details">
          <summary>
            Więcej szczegółów{" "}
            <span className="ux-muted">(wykonawca, tonacja, tagi, notatka)</span>
          </summary>
          <div className="fl-form">
            <label>
              Wykonawca
              <input
                maxLength={500}
                value={draft.artist}
                onChange={(e) => setDraft({ ...draft, artist: e.target.value })}
              />
            </label>
            {draft.kind === "song" && (
              <label>
                Tonacja <span>(do miksowania harmonicznego)</span>
                <select
                  value={draft.key}
                  onChange={(e) => setDraft({ ...draft, key: e.target.value })}
                >
                  <option value="">Nie wiem / brak</option>
                  {draft.key && !camelot(draft.key) && (
                    <option value={draft.key}>{draft.key}</option>
                  )}
                  {camelotKeys.map((k) => (
                    <option key={k.key} value={k.key}>
                      {k.code} · {k.key}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Tagi <span>(oddziel przecinkami)</span>
              <input
                maxLength={400}
                value={draft.tags}
                placeholder="np. house, wieczór, rozgrzewka"
                onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
              />
            </label>
            <label>
              Notatka
              <textarea
                rows={2}
                maxLength={10000}
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </label>
          </div>
        </details>
        {formError && (
          <p className="fl-error" role="alert">
            {formError}
          </p>
        )}
        <div className="fl-modal-actions">
          <Button type="submit">{draft.id ? "Zapisz" : "Dodaj"}</Button>
          <Button secondary type="button" onClick={close}>
            Anuluj
          </Button>
        </div>
      </form>
    );
  }

  function rows(list: Track[], inPlan: boolean) {
    // Poprzedni utwór muzyczny — do oceny przejścia harmonicznego.
    const previous = new Map<string, Track>();
    let lastSong: Track | undefined;
    for (const t of tracks) {
      if (t.kind && t.kind !== "song") continue;
      if (lastSong) previous.set(t.id, lastSong);
      lastSong = t;
    }
    return (
      <ol className="fl-items">
        {schedule(inPlan ? tracks : list, start)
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
                if (plan && inPlan)
                  reorder(
                    plan.trackIds.indexOf(e.dataTransfer.getData("text/plain")),
                    index,
                  );
              }}
            >
              <button
                className="music-row-number"
                aria-label={"Odsłuchaj " + t.title}
                onClick={() => {
                  if (inPlan && plan) void playAll(plan.trackIds, t.id);
                  else {
                    setQueue([]);
                    setPreviewId(t.id);
                  }
                }}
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
              <button className="fl-item-name" onClick={() => edit(t)}>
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
                          {" "}· ⚠ {tr.label}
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
                      onClick={() => reorder(index, index - 1)}
                      disabled={index === 0}
                      aria-label={"Przesuń " + t.title + " wyżej"}
                    >
                      ↑
                    </button>
                    <button
                      className="fl-icon"
                      onClick={() => reorder(index, index + 1)}
                      disabled={
                        index === (inPlan ? tracks.length : list.length) - 1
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
                        edit(t);
                      }}
                    >
                      Edytuj opis
                    </button>
                    <button
                      onClick={(e) => {
                        e.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        setQueue([]);
                        setPreviewId(t.id);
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
                          setAsking({ kind: "remove", track: t });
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
                            setAsking({ kind: "forget", track: t });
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
  return (
    <>
      <main
        className={
          "fl-main" +
          (plan ? " music-workspace" : "") +
          (radio ? " radio-workspace" : "") +
          (library ? " ux-library" : "") +
          (!plan && !library ? " ux-panel" : "")
        }
        id="main"
        tabIndex={-1}
      >
        <input
          ref={importRef}
          type="file"
          hidden
          accept=".csv,.json"
          onChange={(e) => void importList(e.target.files)}
        />
        <input
          ref={audioRef}
          type="file"
          hidden
          accept=".mp3,.wav"
          multiple
          onChange={(e) => void readFiles(e.target.files)}
        />
        <input
          ref={attachmentRef}
          type="file"
          hidden
          accept=".mp3,.wav"
          onChange={(e) => {
            if (fileTarget) void readFiles(e.target.files, fileTarget);
          }}
        />

        {library && (
          <>
            <header className="ux-page-head">
              <div>
                <span className="ux-eyebrow">WSZYSTKIE UTWORY</span>
                <h1>Biblioteka utworów</h1>
                <p>
                  Utwory i pozycje ze wszystkich planów. Dodane tutaj możesz
                  potem wybrać w każdym planie („Dodaj → Z biblioteki”).
                </p>
              </div>
              <Button className="ux-primary" onClick={openAdd}>
                <span aria-hidden="true">+</span> Dodaj utwór
              </Button>
            </header>
            <div className="fl-library-tools">
              <input
                type="search"
                aria-label="Szukaj pozycji"
                placeholder="Szukaj tytułu lub wykonawcy…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button
                className="ux-tool"
                onClick={() => importRef.current?.click()}
              >
                <span aria-hidden="true">⤒</span>Wczytaj listę CSV
              </button>
            </div>
            <LibraryFilters
              tracks={store.tracks}
              filters={filters}
              onChange={setFilters}
            />
            <section className="fl-list-panel">
              {filtered.length ? (
                rows(filtered, false)
              ) : (
                <div className="fl-empty">
                  <h2>
                    {query || store.tracks.length
                      ? "Nie znaleziono pozycji"
                      : "Twoja lista jest jeszcze pusta"}
                  </h2>
                  <p>
                    {query || store.tracks.length
                      ? "Zmień wyszukiwanie albo wyczyść filtry."
                      : "Dodaj tytuł i czas — plik audio jest opcjonalny."}
                  </p>
                </div>
              )}
            </section>
          </>
        )}
        {id && !plan && (
          <div className="fl-empty">
            <h1>Nie znaleziono tego planu</h1>
            <Link className="button" to="/playlists">
              Wróć do moich planów
            </Link>
          </div>
        )}
        {plan && (
          <>
            <div className="music-topline">
              <Link to="/playlists">← Moje plany</Link>
              <SyncBadge />
            </div>
            <header className="music-hero">
              <button
                className="music-cover-button"
                aria-label={
                  radio
                    ? "Edytuj ustawienia audycji"
                    : "Edytuj ustawienia playlisty"
                }
                onClick={() => {
                  setSettingsMode(radio ? "radio" : "playlist");
                  setModal("settings");
                }}
              >
                <MusicArtwork seed={plan.title} />
              </button>
              <div className="music-hero-info">
                <span className="music-type">
                  {radio ? "AUDYCJA RADIOWA" : "TWOJA PLAYLISTA"}
                </span>
                <h1>{plan.title}</h1>
                {plan.description && (
                  <p className="music-description">{plan.description}</p>
                )}
                <p className="music-meta">
                  {positionsLabel(tracks.length)}
                  <span>•</span>
                  {formatTime(total)}
                  {radio && (
                    <>
                      <span>•</span>Start {start}
                    </>
                  )}
                </p>
              </div>
            </header>
            <div className="music-content">
              <div className="music-toolbar">
                <div className="music-toolbar-actions">
                  <button
                    className="music-listen"
                    aria-label={
                      radio ? "Odtwórz całą audycję" : "Odtwórz całą playlistę"
                    }
                    title={radio ? "Odtwórz całą audycję" : "Odtwórz całą playlistę"}
                    disabled={!tracks.length}
                    onClick={() => void playAll(plan.trackIds)}
                  >
                    <span aria-hidden="true">▶</span>
                  </button>
                  <Button className="ux-primary" onClick={openAdd}>
                    <span aria-hidden="true">+</span>{" "}
                    {radio ? "Dodaj pozycję" : "Dodaj utwór"}
                  </Button>
                  <button
                    className="ux-tool"
                    onClick={() => {
                      setSettingsMode(radio ? "radio" : "playlist");
                      setModal("settings");
                    }}
                  >
                    <span aria-hidden="true">✎</span>Edytuj plan
                  </button>
                  <span className="ux-history" role="group" aria-label="Historia zmian">
                    <button
                      className="fl-icon"
                      onClick={() => historyStep(true)}
                      disabled={!store.canUndo(plan.id)}
                      aria-label="Cofnij zmianę"
                      title="Cofnij (Ctrl+Z)"
                    >
                      ↶
                    </button>
                    <button
                      className="fl-icon"
                      onClick={() => historyStep(false)}
                      disabled={!store.canRedo(plan.id)}
                      aria-label="Przywróć zmianę"
                      title="Przywróć (Ctrl+Y)"
                    >
                      ↷
                    </button>
                  </span>
                  <button
                    className="ux-tool"
                    onClick={() => setModal("export")}
                    disabled={!tracks.length}
                  >
                    <span aria-hidden="true">⤓</span>Pobierz
                  </button>
                  <details
                    className="min-more"
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("button"))
                        e.currentTarget.removeAttribute("open");
                    }}
                  >
                    <summary
                      aria-label={
                        radio
                          ? "Więcej opcji audycji"
                          : "Więcej opcji playlisty"
                      }
                      title="Więcej opcji"
                    >
                      •••
                    </summary>
                    <div>
                      <button onClick={() => window.print()}>
                        Drukuj / zapisz jako PDF
                      </button>
                      <button
                        onClick={() => {
                          const copyId = store.copyPlaylist(plan.id, {
                            title: (plan.title + " (kopia)").slice(0, 120),
                          });
                          navigate("/playlist/" + copyId);
                          store.notify("Utworzono kopię „" + plan.title + "”.");
                        }}
                      >
                        Duplikuj {radio ? "audycję" : "playlistę"}
                      </button>
                      <button onClick={() => setAsking({ kind: "template" })}>
                        Zapisz jako szablon…
                      </button>
                      <button onClick={() => importRef.current?.click()}>
                        Wczytaj listę z pliku CSV/JSON
                      </button>
                      <button onClick={() => setModal("help")}>
                        Pomoc i prywatność
                      </button>
                      <button
                        className="ux-menu-danger"
                        onClick={() => setAsking({ kind: "plan" })}
                      >
                        {radio ? "Usuń audycję…" : "Usuń playlistę…"}
                      </button>
                    </div>
                  </details>
                </div>
                {tracks.length > 0 && (
                  <label className="music-search">
                    <span aria-hidden="true">⌕</span>
                    <input
                      type="search"
                      aria-label={
                        radio ? "Szukaj w audycji" : "Szukaj w playliście"
                      }
                      placeholder={
                        radio ? "Szukaj w audycji" : "Szukaj w playliście"
                      }
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                )}
              </div>
              {radio ? (
                <RadioOverview
                  tracks={tracks}
                  start={start}
                  target={target}
                  add={(ids) => {
                    setRemovedFrom("");
                    saveOrder([
                      ...plan.trackIds,
                      ...ids.filter((id) => !plan.trackIds.includes(id)),
                    ]);
                  }}
                  settings={() => {
                    setSettingsMode("radio");
                    setModal("settings");
                  }}
                />
              ) : (
                tracks.length > 0 && (
                  <PlaylistEnergy
                    key={plan.id}
                    tracks={tracks}
                    apply={(ids) => {
                      setRemovedFrom("");
                      saveOrder(ids);
                    }}
                  />
                )
              )}
              {tracks.length > 0 && (
                <p className="ux-list-hint">
                  Przeciągnij wiersz lub użyj strzałek ↑ ↓, aby zmienić
                  kolejność. Kliknij tytuł, aby go edytować.
                </p>
              )}
              {tracks.length > 0 && (
                <div
                  className={
                    "music-column-labels" + (radio ? " with-start" : "")
                  }
                  aria-hidden="true"
                >
                  <span>#</span>
                  <span>{radio ? "Pozycja" : "Tytuł"}</span>
                  {radio && <span>Początek</span>}
                  <span>Czas</span>
                  <span />
                </div>
              )}
              <section className="fl-list-panel">
                {tracks.length ? (
                  rows(
                    tracks.filter((t) =>
                      (t.title + " " + t.artist)
                        .toLocaleLowerCase("pl")
                        .includes(query.toLocaleLowerCase("pl")),
                    ),
                    true,
                  )
                ) : (
                  <div className="ux-empty-plan">
                    <h2>
                      {radio
                        ? "Zacznij układać audycję"
                        : "Dodaj pierwszy utwór"}
                    </h2>
                    <p>
                      {radio
                        ? "Dodaj muzykę, wejścia prowadzącego, jingle lub reklamy. Godziny policzymy za Ciebie."
                        : "Wystarczy tytuł i długość utworu. Plik muzyczny nie jest potrzebny."}
                    </p>
                    <div className="ux-empty-options">
                      <button onClick={openAdd}>
                        <span aria-hidden="true">✎</span>
                        <strong>Wpisz ręcznie</strong>
                        <small>Tytuł i czas, np. 3:45</small>
                      </button>
                      <button
                        onClick={() => {
                          setTab("library");
                          setSelected([]);
                          setQuery("");
                          setFormError("");
                          setModal("add");
                        }}
                      >
                        <span aria-hidden="true">♪</span>
                        <strong>Wybierz z biblioteki</strong>
                        <small>Utwory z innych planów</small>
                      </button>
                      <button
                        onClick={() => {
                          setTab("files");
                          setFormError("");
                          setModal("add");
                        }}
                      >
                        <span aria-hidden="true">⤒</span>
                        <strong>Wczytaj z pliku</strong>
                        <small>Lista CSV albo pliki MP3/WAV</small>
                      </button>
                    </div>
                  </div>
                )}
                {tracks.length > 0 &&
                  !tracks.some((t) =>
                    (t.title + " " + t.artist)
                      .toLocaleLowerCase("pl")
                      .includes(query.toLocaleLowerCase("pl")),
                  ) && (
                    <p className="music-no-results">
                      {radio
                        ? "Nie znaleziono pozycji. Zmień wyszukiwanie."
                        : "Nie znaleziono utworu. Zmień wyszukiwanie."}
                    </p>
                  )}
              </section>
              {missing > 0 && (
                <p className="fl-callout" role="status">
                  Uzupełnij czas {missing} pozycji.
                </p>
              )}
              {removedFrom === plan.id && (
                <div className="fl-undo" role="status">
                  Usunięto z planu.{" "}
                  <button
                    className="fl-text"
                    onClick={() => {
                      store.undo(plan.id);
                      setRemovedFrom("");
                    }}
                  >
                    Cofnij
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </main>
      {asking?.kind === "remove" && plan && (
        <ConfirmDialog
          title={radio ? "Usunąć pozycję z audycji?" : "Usunąć utwór z playlisty?"}
          confirmLabel="Usuń z planu"
          onConfirm={() => remove(asking.track.id)}
          onClose={() => setAsking(null)}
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
              onClose={() => setAsking(null)}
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
          onClose={() => setAsking(null)}
        >
          <p>
            „{plan.title}” zostanie usunięta razem z
            kolejnością i ustawieniami. Utwory zostaną w bibliotece.
          </p>
          <p className="ux-confirm-warn">Tego nie da się cofnąć.</p>
        </ConfirmDialog>
      )}
      {asking?.kind === "template" && plan && (
        <Dialog title="Zapisz jako szablon" onClose={() => setAsking(null)}>
          <form
            className="fl-form"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name") || "",
              ).trim();
              if (!name) return;
              store.copyPlaylist(plan.id, { title: name, template: true });
              setAsking(null);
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
              <Button secondary type="button" onClick={() => setAsking(null)}>
                Anuluj
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {plan && <PrintSheet plan={plan} tracks={tracks} />}
      {preview && (
        <LocalPreview
          track={preview}
          version={fileVersion}
          attach={() => chooseFile(preview.id)}
          close={() => {
            setPreviewId("");
            setQueue([]);
          }}
          autoPlay
          position={
            queue.length
              ? `${queue.indexOf(preview.id) + 1} z ${queue.length}`
              : undefined
          }
          onPrev={prevId ? () => setPreviewId(prevId) : undefined}
          onNext={nextId ? () => setPreviewId(nextId) : undefined}
          onEnded={() => {
            if (!queue.length) return;
            if (nextId) setPreviewId(nextId);
            else store.notify("Koniec " + (radio ? "audycji." : "playlisty."));
          }}
        />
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
      {busy && (
        <div className="fl-busy" role="status">
          {busy}
        </div>
      )}

      {modal === "add" && (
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
                  setFormError("");
                  setQuery("");
                }}
              >
                <span aria-hidden="true">{icon}</span>
                {label}
              </button>
            ))}
          </div>
          {tab === "manual" && manualForm()}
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
                      saveOrder([
                        ...plan.trackIds,
                        ...selected.filter((x) => !plan.trackIds.includes(x)),
                      ]);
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
                  Wczytaj CSV z tytułem, wykonawcą i czasem. JSON otworzy osobny
                  zapisany plan.
                </p>
                <Button secondary onClick={() => importRef.current?.click()}>
                  Wybierz CSV lub JSON
                </Button>
                <small>
                  CSV: Tytuł;Wykonawca;Czas · np. Mój utwór;Anna;3:45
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
                  onClick={() => audioRef.current?.click()}
                >
                  Wybierz pliki z komputera
                </Button>
                <small>
                  {analysisAvailable
                    ? "BPM, energia i tonacja wykryją się same: nagranie trafia na chwilę do serwera PlaylistLab i jest od razu usuwane. Po odświeżeniu strony wskaż pliki ponownie, by je odsłuchać."
                    : "Nagrania nie są nigdzie wysyłane. Po odświeżeniu strony wskaż je ponownie."}
                </small>
              </section>
            </div>
          )}
        </Dialog>
      )}
      {modal === "item" && (
        <Dialog title="Edytuj pozycję" onClose={close}>
          {manualForm()}
        </Dialog>
      )}
      {modal === "settings" && plan && (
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
      )}
      {modal === "export" && plan && (
        <Dialog title="Zapisz kopię planu" onClose={close}>
          <p className="fl-dialog-intro">
            Twój plan już zapisuje się na tym urządzeniu. Możesz też pobrać
            kopię.
          </p>
          <div className="fl-export">
            <section>
              <h3>Do ponownego otwarcia</h3>
              <p>JSON zachowa kolejność, godziny i notatki.</p>
              <Button
                onClick={() =>
                  download(
                    planJson(plan, tracks),
                    safeName(plan.title) + ".json",
                    "application/json",
                  )
                }
              >
                Pobierz plan JSON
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
              <p>CSV zawiera listę pozycji z czasami.</p>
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
                Pobierz listę CSV
              </Button>
            </section>
          </div>
          <p className="fl-caption">
            Eksport zawiera informacje, bez plików muzycznych.
          </p>
        </Dialog>
      )}
      {modal === "help" && <HelpDialog close={close} />}
    </>
  );
}
