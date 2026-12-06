import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Button, Dialog } from "./components";
import { useStore } from "./store";
import {
  fileProblem,
  formatTime,
  moveTrack,
  positionsLabel,
  totalDuration,
} from "./lib";
import { audioStore, inspectAudio } from "./services/storage";
import { usePlayback } from "./plan/usePlayback";
import { checkAnalysis, useAnalysis } from "./analysis";
import { readCsv, readPlanJson, secondsFromText } from "./planning";
import type { Track } from "./types";
import { MusicArtwork } from "./MusicArtwork";
import { PlaylistEnergy } from "./PlaylistEnergy";
import { RadioOverview } from "./RadioOverview";
import { HelpDialog } from "./HelpDialog";
import { PrintSheet } from "./PrintSheet";
import { Player } from "./Player";
import {
  LibraryFilters,
  matchesFilters,
  noFilters,
  parseTags,
  type Filters,
} from "./LibraryFilters";
import { blank, ItemForm, type Draft } from "./plan/ItemForm";
import { TrackRows } from "./plan/TrackRows";
import { SyncBadge } from "./plan/SyncBadge";
import { AddDialog } from "./plan/AddDialog";
import {
  DeleteConfirmations,
  ExportDialog,
  PlanSettingsDialog,
  TemplateDialog,
  type Asking,
} from "./plan/PlanDialogs";

type Modal = "create" | "item" | "add" | "settings" | "export" | "help" | null;


export function Workspace() {
  const {
    available: analysisAvailable,
    guest,
    needsLogin: analysisNeedsLogin,
  } = useAnalysis();
  const store = useStore(),
    { id } = useParams(),
    location = useLocation(),
    navigate = useNavigate();
  const plan = store.playlists.find((p) => p.id === id),
    library = location.pathname === "/library";
  const [modal, setModal] = useState<Modal>(null);
  const [draft, setDraft] = useState<Draft>(blank),
    [tab, setTab] = useState<"manual" | "library" | "files">("manual");
  const [query, setQuery] = useState(""),
    [busy, setBusy] = useState(""),
    [formError, setFormError] = useState("");
  const playback = usePlayback();
  const [fileVersion, setFileVersion] = useState(0),
    [fileTarget, setFileTarget] = useState<string | null>(null);
  /** Plan, z którego właśnie usunięto pozycję — pokazuje pasek „Cofnij”. */
  const [removedFrom, setRemovedFrom] = useState("");
  const [asking, setAsking] = useState<Asking>(null);
  const importRef = useRef<HTMLInputElement>(null),
    audioRef = useRef<HTMLInputElement>(null),
    attachmentRef = useRef<HTMLInputElement>(null),
    locked = useRef(false);
  const close = useCallback(() => {
    setModal(null);
    setFormError("");
  }, []);
  useEffect(() => {
    setModal(null);
    setFormError("");
    setQuery("");
    setRemovedFrom("");
    playback.stop();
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
  // Menu „•••” przy dolnej krawędzi okna (koniec listy, odtwarzacz na dole) otwiera się do góry.
  useEffect(() => {
    const onToggle = (e: Event) => {
      const d = e.target as HTMLElement;
      if (!(d instanceof HTMLDetailsElement) || !d.open) return;
      if (!d.matches(".fl-row-options, .min-more")) return;
      d.classList.remove("is-up");
      const menu = d.querySelector<HTMLElement>(":scope > div");
      if (!menu) return;
      const player = document.querySelector(".fl-preview");
      const limit =
        Math.min(
          window.innerHeight,
          player ? player.getBoundingClientRect().top : Infinity,
        ) - 8;
      const box = menu.getBoundingClientRect();
      const top = d.getBoundingClientRect().top;
      if (box.bottom > limit && top - box.height - 8 > 0)
        d.classList.add("is-up");
    };
    document.addEventListener("toggle", onToggle, true);
    return () => document.removeEventListener("toggle", onToggle, true);
  }, []);
  const tracks = plan ? store.playlistTracks(plan) : [];
  const total = totalDuration(tracks),
    radio = plan?.mode === "radio",
    start = plan?.startsAt || "18:00",
    target = plan?.targetSeconds || 3600;
  const missing = tracks.filter((t) => t.duration <= 0).length;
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
            playback.markPlayable(trackId);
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
      // Analiza na serwerze tylko po zalogowaniu.
      const analyzing = analyze.length > 0 && !guest && (await checkAnalysis());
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
  const itemForm = (
    <ItemForm
      draft={draft}
      setDraft={setDraft}
      radio={radio}
      formError={formError}
      onSubmit={addManual}
      onCancel={close}
    />
  );

  const rowProps = {
    planTracks: tracks,
    start,
    radio,
    library,
    previewId: playback.previewId,
    onPlay: (t: Track, inPlan: boolean) => {
      if (inPlan && plan) void playback.playAll(plan.trackIds, t.id);
      else playback.playOne(t.id);
    },
    onPreview: (t: Track) => playback.playOne(t.id),
    onEdit: edit,
    onMove: reorder,
    onDrop: (draggedId: string, index: number) => {
      if (plan) reorder(plan.trackIds.indexOf(draggedId), index);
    },
    onAsk: (kind: "remove" | "forget", track: Track) =>
      setAsking({ kind, track }),
  };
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
                <span aria-hidden="true">⤒</span>Wczytaj listę z pliku
              </button>
            </div>
            <LibraryFilters
              tracks={store.tracks}
              filters={filters}
              onChange={setFilters}
            />
            <section className="fl-list-panel">
              {filtered.length ? (
                <TrackRows list={filtered} inPlan={false} {...rowProps} />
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
                    onClick={() => void playback.playAll(plan.trackIds)}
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
                        Wczytaj listę z pliku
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
                  <TrackRows
                    list={tracks.filter((t) =>
                      (t.title + " " + t.artist)
                        .toLocaleLowerCase("pl")
                        .includes(query.toLocaleLowerCase("pl")),
                    )}
                    inPlan
                    {...rowProps}
                  />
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
                        <small>Lista z arkusza albo pliki MP3/WAV</small>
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
      <DeleteConfirmations
        asking={asking}
        plan={plan}
        onRemove={remove}
        close={() => setAsking(null)}
      />
      {asking?.kind === "template" && plan && (
        <TemplateDialog plan={plan} close={() => setAsking(null)} />
      )}
      {plan && <PrintSheet plan={plan} tracks={tracks} />}
      {playback.preview && (
        <Player
          track={playback.preview}
          version={fileVersion}
          attach={() => chooseFile(playback.preview!.id)}
          close={playback.stop}
          position={
            playback.queue.length
              ? `${playback.queue.indexOf(playback.preview.id) + 1} z ${playback.queue.length}`
              : undefined
          }
          nextId={playback.nextId}
          onPrev={playback.prevId ? () => playback.jump(playback.prevId!) : undefined}
          onNext={playback.nextId ? () => playback.jump(playback.nextId!) : undefined}
          onAdvance={playback.jump}
          onFinished={
            playback.queue.length
              ? () => store.notify("Koniec " + (radio ? "audycji." : "playlisty."))
              : undefined
          }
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
        <AddDialog
          plan={plan}
          radio={radio}
          initialTab={tab}
          itemForm={itemForm}
          busy={busy}
          analysisAvailable={analysisAvailable}
          analysisNeedsLogin={analysisNeedsLogin}
          close={close}
          onTabChange={() => setFormError("")}
          onAddSelected={(ids) => plan && saveOrder([...plan.trackIds, ...ids])}
          onPickList={() => importRef.current?.click()}
          onPickAudio={() => audioRef.current?.click()}
        />
      )}
      {modal === "item" && (
        <Dialog title="Edytuj pozycję" onClose={close}>
          {itemForm}
        </Dialog>
      )}
      {modal === "settings" && plan && (
        <PlanSettingsDialog plan={plan} close={close} />
      )}
      {modal === "export" && plan && (
        <ExportDialog plan={plan} tracks={tracks} close={close} />
      )}
      {modal === "help" && <HelpDialog close={close} />}
    </>
  );
}
