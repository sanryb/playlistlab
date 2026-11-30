import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Badge,
  Button,
  Cover,
  Dialog,
  Heading,
  Icon,
  Logo,
  Player,
  Sidebar,
  TrackStatus,
  Wave,
} from "./components";
import { useStore } from "./store";
import {
  averageBpm,
  bpmOf,
  download,
  exportText,
  fileProblem,
  formatTime,
  moveTrack,
  profileNames,
  suggestOrder,
  targetAt,
  totalDuration,
} from "./lib";
import { defaultProfile } from "./data";
import { readDraft } from "./drafts";
import { audioStore, inspectAudio } from "./services/storage";
import type { EnergyProfile, Playlist, Track } from "./types";

function EmptyLibrary() {
  return (
    <>
      <Heading
        title="Biblioteka utworów"
        description="Twoja przestrzeń na wszystkie dobre brzmienia."
      />
      <section className="empty-state panel">
        <div className="wave-art">
          <Wave bars={20} height={92} />
        </div>
        <h1>Zacznij od pierwszego utworu</h1>
        <p>
          Dodaj pliki MP3 lub WAV ze swojego komputera.
          <br />
          Przeanalizujemy tempo i podobieństwo po podłączeniu usługi analizy,
          <br />a Ty ułożysz swoją pierwszą playlistę.
        </p>
        <Link className="button" to="/upload">
          Prześlij pierwsze utwory
        </Link>
        <Badge tone="mint">Pliki pozostają na tym komputerze</Badge>
      </section>
      <div className="three-columns">
        {[
          ["01", "Dodaj muzykę", "Prześlij własne pliki."],
          ["02", "Poznaj brzmienie", "Zobacz wyniki po analizie."],
          ["03", "Ułóż playlistę", "Ustal kolejność i zapisz efekt."],
        ].map(([n, t, d]) => (
          <div className="panel" key={n}>
            <strong className="metric accent">{n}</strong>
            <h3>{t}</h3>
            <small>{d}</small>
          </div>
        ))}
      </div>
    </>
  );
}
function Featured({ playlist }: { playlist: Playlist }) {
  const { playlistTracks } = useStore();
  return (
    <section className="featured">
      <div className="featured-art">
        <Wave bars={17} height={66} />
      </div>
      <div>
        <span className="eyebrow accent">WRÓĆ DO SWOJEGO FLOW</span>
        <h2>{playlist.title}</h2>
        <small>
          {playlist.trackIds.length} utworów ·{" "}
          {formatTime(totalDuration(playlistTracks(playlist)))} · ostatnio
          edytowana {new Date(playlist.updated).toLocaleDateString("pl-PL")}
        </small>
      </div>
      <Link className="button secondary" to={`/playlist/${playlist.id}`}>
        Otwórz playlistę
      </Link>
    </section>
  );
}
function Library() {
  const { tracks, playlists, current, setCurrent, deleteTrack, notify } =
    useStore();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [remove, setRemove] = useState<Track | null>(null);
  const close = useCallback(() => setRemove(null), []);
  if (!tracks.length) return <EmptyLibrary />;
  const filtered = tracks.filter(
    (t) =>
      `${t.title} ${t.artist}`
        .toLocaleLowerCase("pl")
        .includes(query.toLocaleLowerCase("pl")) &&
      (status === "all" || t.status === status),
  );
  return (
    <>
      <Heading
        title="Biblioteka utworów"
        description="Każde brzmienie ma swoje miejsce. Znajdź je."
      >
        <Link className="button" to="/upload">
          Prześlij utwory
        </Link>
      </Heading>
      <div className="stats">
        <div>
          <strong>{tracks.length}</strong>
          <small>utworów</small>
        </div>
        <div>
          <strong className="mint">
            {tracks.filter((t) => t.status === "ready").length}
          </strong>
          <small>gotowych do użycia</small>
        </div>
        <div>
          <strong className="amber">
            {tracks.filter((t) => t.status === "pending").length}
          </strong>
          <small>oczekujących na analizę</small>
        </div>
      </div>
      {playlists[0] && <Featured playlist={playlists[0]} />}
      <div className="search-bar">
        <label className="search">
          <Icon name="search" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Szukaj tytułu lub wykonawcy"
            aria-label="Szukaj utworu"
          />
        </label>
        <label className="filter">
          Stan analizy
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filtr stanu analizy"
          >
            <option value="all">Wszystkie</option>
            <option value="ready">Gotowe</option>
            <option value="pending">Oczekujące</option>
            <option value="failed">Błędy</option>
          </select>
        </label>
      </div>
      <div className="row between results-summary">
        <small role="status">
          Widoczne: {filtered.length} z {tracks.length}
        </small>
        {(query || status !== "all") && (
          <button
            className="text-link"
            onClick={() => {
              setQuery("");
              setStatus("all");
            }}
          >
            Wyczyść filtry
          </button>
        )}
      </div>
      <div className="table-panel">
        <table className="track-table">
          <thead>
            <tr>
              <th aria-label="Odsłuch" />
              <th>UTWÓR</th>
              <th>BPM</th>
              <th>CZAS</th>
              <th>ANALIZA</th>
              <th aria-label="Akcje" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((t) => (
              <tr key={t.id} className={current === t.id ? "selected" : ""}>
                <td>
                  <button
                    className="icon-button"
                    onClick={() => setCurrent(t.id)}
                    aria-label={`Wybierz do odsłuchu ${t.title}`}
                  >
                    <Icon name="play" size={18} />
                  </button>
                </td>
                <td>
                  <Link className="track-title" to={`/track/${t.id}`}>
                    <Cover />
                    <span>
                      <strong>{t.title}</strong>
                      <small>{t.artist}</small>
                    </span>
                  </Link>
                </td>
                <td data-label="BPM">{bpmOf(t) ?? "—"}</td>
                <td>{t.duration ? formatTime(t.duration) : "—"}</td>
                <td>
                  <TrackStatus track={t} />
                </td>
                <td>
                  <button
                    className="icon-button delete-action"
                    aria-label={`Usuń ${t.title}`}
                    title="Usuń utwór"
                    onClick={() => setRemove(t)}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (
          <p className="empty-message">
            Brak utworów spełniających kryteria. Zmień wyszukiwanie lub filtr.
          </p>
        )}
      </div>
      {remove && (
        <Dialog title="Usunąć utwór?" onClose={close}>
          <p>
            „{remove.title}” zostanie usunięty z biblioteki i wszystkich
            playlist.
          </p>
          <div className="dialog-actions">
            <Button secondary onClick={close}>
              Anuluj
            </Button>
            <Button
              className="danger-button"
              onClick={async () => {
                try {
                  await deleteTrack(remove.id);
                  close();
                  notify("Utwór został usunięty.");
                } catch {
                  notify("Nie udało się usunąć pliku. Spróbuj ponownie.");
                }
              }}
            >
              Usuń utwór
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
function PlaylistCollection() {
  const { playlists, createPlaylist, playlistTracks } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const close = useCallback(() => setCreating(false), []);
  const filtered = playlists.filter((p) =>
    p.title.toLocaleLowerCase("pl").includes(query.toLocaleLowerCase("pl")),
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const id = createPlaylist(title, description);
    setCreating(false);
    navigate(`/playlist/${id}`);
  };
  return (
    <>
      <Heading
        title="Moje playlisty"
        description="Każdy moment ma swój rytm. Zapisz go w playliście."
      >
        <Button
          onClick={() => {
            setTitle("");
            setDescription("");
            setCreating(true);
          }}
        >
          Nowa playlista
        </Button>
      </Heading>
      <label className="search full">
        <Icon name="search" />
        <input
          aria-label="Szukaj playlisty"
          placeholder="Szukaj playlisty po nazwie"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {playlists[0] && !query && <Featured playlist={playlists[0]} />}
      <div className="row between">
        <h2>Twoje kolekcje</h2>
        <small>{playlists.length} playlist</small>
      </div>
      <div className="playlist-grid">
        {filtered.map((p) => (
          <Link
            className="playlist-card panel"
            key={p.id}
            to={`/playlist/${p.id}`}
          >
            <div className="card-art">
              <Wave seed={3} bars={42} height={112} />
            </div>
            <h2>{p.title}</h2>
            <p>
              {p.trackIds.length} utworów ·{" "}
              {formatTime(totalDuration(playlistTracks(p)))}
            </p>
            <small>
              Edytowano {new Date(p.updated).toLocaleDateString("pl-PL")}
            </small>
          </Link>
        ))}
      </div>
      {!filtered.length && (
        <section className="panel empty-message">
          <h2>
            {query ? "Nie znaleziono playlist" : "Tu zaczyna się Twój flow"}
          </h2>
          <p>
            {query
              ? "Spróbuj innej nazwy."
              : "Utwórz pierwszą playlistę i dodaj do niej nagrania."}
          </p>
        </section>
      )}
      {creating && (
        <Dialog title="Nowa playlista" onClose={close}>
          <form onSubmit={submit}>
            <label className="field">
              Nazwa playlisty
              <input
                autoFocus
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nadaj jej nazwę"
              />
            </label>
            <label className="field">
              Opis <span className="muted">(opcjonalnie)</span>
              <textarea
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jaki klimat chcesz stworzyć?"
              />
            </label>
            <div className="dialog-actions">
              <Button type="button" secondary onClick={close}>
                Anuluj
              </Button>
              <Button type="submit">Utwórz playlistę</Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
function ExportDialog({
  playlist,
  tracks,
  onClose,
}: {
  playlist: Playlist;
  tracks: Track[];
  onClose: () => void;
}) {
  const [format, setFormat] = useState<"csv" | "m3u8">("m3u8");
  const { notify } = useStore();
  return (
    <Dialog title="Eksportuj playlistę" onClose={onClose}>
      <p>
        {playlist.title} · {tracks.length} utworów ·{" "}
        {formatTime(totalDuration(tracks))}
      </p>
      <fieldset>
        <legend>Wybierz format</legend>
        {(
          [
            ["m3u8", "M3U8", "Kolejność utworów do odtworzenia lokalnie."],
            ["csv", "CSV", "Tabela z nazwami, czasem trwania i BPM."],
          ] as const
        ).map(([value, label, description]) => (
          <label
            className={`format-option ${format === value ? "chosen" : ""}`}
            key={value}
          >
            <input
              type="radio"
              name="format"
              value={value}
              checked={format === value}
              onChange={() => setFormat(value)}
            />
            <span>
              <strong>{label}</strong>
              <small>{description}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="info-line">
        <Icon name="info" />
        <small>
          Eksport zawiera kolejność, bez plików audio.
          <br />
          M3U8 umieść obok nagrań lub popraw ścieżki.
        </small>
      </div>
      <div className="dialog-actions">
        <Button secondary onClick={onClose}>
          Anuluj
        </Button>
        <Button
          disabled={!tracks.length}
          onClick={() => {
            download(
              exportText(tracks, format),
              `${playlist.title.replace(/[^\p{L}\p{N}_ -]/gu, "").trim() || "playlist"}.${format}`,
              format === "csv"
                ? "text/csv;charset=utf-8"
                : "audio/x-mpegurl;charset=utf-8",
            );
            notify("Plik eksportu został przygotowany.");
            onClose();
          }}
        >
          Pobierz {format.toUpperCase()}
        </Button>
      </div>
    </Dialog>
  );
}
function Editor() {
  const { id } = useParams();
  const store = useStore();
  const playlist = store.playlists.find((p) => p.id === id);
  const navigate = useNavigate();
  const draftKey = `playlistlab-draft-${id}`;
  const [ids, setIds] = useState<string[]>(() => {
    if (!playlist) return [];
    try {
      return readDraft(playlist, sessionStorage.getItem(draftKey));
    } catch {
      return playlist.trackIds;
    }
  });
  const dirty = !!playlist && ids.join("|") !== playlist.trackIds.join("|");
  const [addQuery, setAddQuery] = useState("");
  useEffect(() => {
    if (!playlist) return;
    try {
      if (dirty)
        sessionStorage.setItem(
          draftKey,
          JSON.stringify({ version: baseVersion.current, ids }),
        );
      else sessionStorage.removeItem(draftKey);
    } catch {
      /* Saved playlists remain usable without session storage. */
    }
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    if (dirty) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [ids, dirty, draftKey, playlist]);
  const baseVersion = useRef(playlist?.version);
  const [proposal, setProposal] = useState(false);
  const [weight, setWeight] = useState(70);
  const [start, setStart] = useState(playlist?.trackIds[0] || "");
  const [add, setAdd] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState(playlist?.title || "");
  const [deleting, setDeleting] = useState(false);
  const closeAdd = useCallback(() => setAdd(false), []),
    closeExport = useCallback(() => setExporting(false), []),
    closeRename = useCallback(() => setEditName(false), []),
    closeDelete = useCallback(() => setDeleting(false), []);
  if (!playlist)
    return (
      <section className="panel empty-message">
        <h1>Nie znaleziono playlisty</h1>
        <Link className="button" to="/playlists">
          Wróć do playlist
        </Link>
      </section>
    );
  const tracks = ids
    .map((x) => store.tracks.find((t) => t.id === x))
    .filter((t): t is Track => !!t);
  const save = () => {
    if (baseVersion.current !== playlist.version) {
      store.notify(
        "Playlista została zmieniona w innej karcie. Wczytaj aktualną wersję przed zapisem.",
      );
      return false;
    }
    store.savePlaylist({ ...playlist, trackIds: tracks.map((t) => t.id) });
    baseVersion.current = playlist.version + 1;
    setProposal(false);
    store.notify("Zapisano kolejność playlisty.");
    return true;
  };
  const move = (from: number, to: number) => {
    setIds((x) => moveTrack(x, from, to));
    setProposal(false);
  };
  return (
    <>
      <div className="playlist-heading">
        <div className="playlist-art">
          <Wave seed={4} bars={16} height={82} />
        </div>
        <div className="playlist-copy">
          <span className="eyebrow accent">TWOJA PLAYLISTA</span>
          <button
            className="title-button"
            onClick={() => {
              setName(playlist.title);
              setEditName(true);
            }}
            title="Zmień nazwę playlisty"
          >
            <h1>{playlist.title}</h1>
          </button>
          <p>
            {tracks.length} utworów · {formatTime(totalDuration(tracks))} ·
            średnio {averageBpm(tracks) ?? "—"} BPM
          </p>
        </div>
        <div className="heading-actions">
          <Button secondary onClick={() => setExporting(true)}>
            Eksportuj
          </Button>
          <Button
            onClick={() => {
              if (!dirty || save()) navigate(`/playlist/${id}/energy`);
            }}
          >
            {dirty ? "Zapisz i pokaż wykres" : "Wykres energii"}
          </Button>
        </div>
      </div>
      <div className="editor-columns">
        <section className="editor-list panel">
          <div className="row between">
            <h2>Kolejność utworów</h2>
            <Button
              secondary
              onClick={() => {
                setSelected([]);
                setAddQuery("");
                setAdd(true);
              }}
            >
              Dodaj utwory
            </Button>
          </div>
          {tracks.length ? (
            tracks.map((t, i) => (
              <div
                key={t.id}
                className={`editor-track ${i === 0 ? "selected" : ""}`}
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData("text/plain", String(i))
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = Number(e.dataTransfer.getData("text/plain"));
                  if (Number.isInteger(from)) move(from, i);
                }}
              >
                <span className="drag-handle" title="Przeciągnij">
                  <Icon name="grip" size={18} />
                </span>
                <Cover />
                <Link className="track-copy" to={`/track/${t.id}`}>
                  <strong>{t.title}</strong>
                  <small>{t.artist}</small>
                </Link>
                <span>{bpmOf(t) ?? "—"}</span>
                <small>{formatTime(t.duration)}</small>
                <div className="reorder">
                  <button
                    disabled={i === 0}
                    aria-label={`Przesuń ${t.title} w górę`}
                    onClick={() => move(i, i - 1)}
                  >
                    ↑
                  </button>
                  <button
                    disabled={i === tracks.length - 1}
                    aria-label={`Przesuń ${t.title} w dół`}
                    onClick={() => move(i, i + 1)}
                  >
                    ↓
                  </button>
                  <button
                    aria-label={`Usuń ${t.title} z playlisty`}
                    onClick={() => setIds((x) => x.filter((v) => v !== t.id))}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty-message">
              <h3>Playlista czeka na pierwsze brzmienie</h3>
              <p>Dodaj utwory ze swojej biblioteki.</p>
            </div>
          )}
          <small className="editor-hint">
            Przeciągaj utwory lub użyj strzałek, aby zmienić kolejność.
          </small>
        </section>
        <aside className="assistant panel">
          <h2>
            <Icon name="spark" />
            Znajdź swój flow
          </h2>
          <p>Ułóż wybrane utwory według dostępnych cech i tempa.</p>
          <hr />
          <label className="field">
            <span className="eyebrow">UTWÓR POCZĄTKOWY</span>
            <select value={start} onChange={(e) => setStart(e.target.value)}>
              <option value="">Pierwszy na liście</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Co jest dla Ciebie ważniejsze?
            <input
              aria-label="Waga podobieństwa brzmienia"
              disabled={!tracks.some((t) => t.embedding)}
              aria-describedby="order-help"
              type="range"
              min={0}
              max={100}
              value={tracks.some((t) => t.embedding) ? weight : 0}
              onChange={(e) => setWeight(Number(e.target.value))}
            />
          </label>
          <div className="row between">
            <small className="accent">
              Brzmienie {tracks.some((t) => t.embedding) ? weight : 0}%
            </small>
            <small>
              Tempo {tracks.some((t) => t.embedding) ? 100 - weight : 100}%
            </small>
          </div>
          <Button
            disabled={tracks.length < 2}
            onClick={() => {
              const first = tracks.find((t) => t.id === start);
              const base = first
                ? [first, ...tracks.filter((t) => t.id !== first.id)]
                : tracks;
              setIds(suggestOrder(base, weight / 100).map((t) => t.id));
              setProposal(true);
            }}
          >
            Zaproponuj kolejność
          </Button>
          <div className="info-line">
            <Icon name="info" />
            <small id="order-help">
              {tracks.some((t) => t.embedding)
                ? "Odsłuchaj przejścia przed zapisem."
                : "Na razie układamy według BPM. Regulacja brzmienia będzie dostępna po analizie CLAP."}
            </small>
          </div>
          <button
            className="text-link"
            onClick={() => {
              if (!dirty || save()) navigate(`/playlist/${id}/profile`);
            }}
          >
            {dirty
              ? "Zapisz i wybierz profil energii →"
              : "Zaplanuj profil energii →"}
          </button>
        </aside>
      </div>
      <section
        className={`save-bar ${dirty || proposal ? "has-changes" : ""}`}
        aria-label="Zapis playlisty"
      >
        <Icon name={proposal ? "check" : "info"} />
        <div>
          <strong>
            {proposal
              ? "Nowa kolejność czeka na Twój odsłuch"
              : dirty
                ? "Masz niezapisane zmiany"
                : "Playlista jest zapisana"}
          </strong>
          <small>
            {proposal
              ? "To propozycja na podstawie dostępnych danych. Ty podejmujesz decyzję."
              : dirty
                ? "Szkic zachowuje się w tej karcie. Zapisz, aby zaktualizować playlistę."
                : "Wszystkie zmiany zostały zapisane."}
          </small>
        </div>
        <Button
          secondary
          disabled={!dirty && !proposal}
          onClick={() => {
            setIds(playlist.trackIds);
            baseVersion.current = playlist.version;
            setProposal(false);
          }}
        >
          Cofnij
        </Button>
        <Button disabled={!dirty && !proposal} onClick={save}>
          {proposal ? "Zatwierdź" : "Zapisz kolejność"}
        </Button>
      </section>
      <button
        className="text-link danger subtle-delete"
        onClick={() => setDeleting(true)}
      >
        Usuń playlistę
      </button>
      {add && (
        <Dialog title="Dodaj utwory do playlisty" onClose={closeAdd}>
          <label className="search full">
            <Icon name="search" />
            <input
              autoFocus
              aria-label="Szukaj utworów do dodania"
              placeholder="Tytuł lub wykonawca"
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
            />
          </label>
          <div className="row between selection-summary">
            <small role="status">
              Wybrano: {selected.length} · wolne miejsca:{" "}
              {100 - ids.length - selected.length}
            </small>
            {selected.length > 0 && (
              <button className="text-link" onClick={() => setSelected([])}>
                Odznacz wszystkie
              </button>
            )}
          </div>
          <div className="selection-list">
            {store.tracks
              .filter(
                (t) =>
                  !ids.includes(t.id) &&
                  t.status !== "failed" &&
                  `${t.title} ${t.artist}`
                    .toLocaleLowerCase("pl")
                    .includes(addQuery.trim().toLocaleLowerCase("pl")),
              )
              .map((t) => (
                <label key={t.id} className="selection-item">
                  <input
                    type="checkbox"
                    disabled={
                      !selected.includes(t.id) &&
                      ids.length + selected.length >= 100
                    }
                    checked={selected.includes(t.id)}
                    onChange={(e) =>
                      setSelected((x) =>
                        e.target.checked
                          ? [...x, t.id]
                          : x.filter((v) => v !== t.id),
                      )
                    }
                  />
                  <Cover />
                  <span>
                    {t.title}
                    <small>{t.artist}</small>
                  </span>
                  <small>{formatTime(t.duration)}</small>
                </label>
              ))}
          </div>
          {addQuery &&
            !store.tracks.some(
              (t) =>
                !ids.includes(t.id) &&
                t.status !== "failed" &&
                `${t.title} ${t.artist}`
                  .toLocaleLowerCase("pl")
                  .includes(addQuery.trim().toLocaleLowerCase("pl")),
            ) && (
              <p className="empty-message">
                Nie znaleziono utworów.{" "}
                <button className="text-link" onClick={() => setAddQuery("")}>
                  Wyczyść wyszukiwanie
                </button>
              </p>
            )}
          {!store.tracks.some(
            (t) => !ids.includes(t.id) && t.status !== "failed",
          ) && (
            <p>
              Wszystkie dostępne utwory są już w playliście.{" "}
              <Link className="text-link" to="/upload">
                Prześlij nowe pliki.
              </Link>
            </p>
          )}
          <div className="dialog-actions">
            <small>{selected.length} wybranych · limit 100 utworów</small>
            <Button
              disabled={!selected.length || ids.length + selected.length > 100}
              onClick={() => {
                setIds((x) => [...x, ...selected]);
                setAdd(false);
              }}
            >
              Dodaj wybrane
            </Button>
          </div>
        </Dialog>
      )}
      {exporting && (
        <ExportDialog
          playlist={playlist}
          tracks={tracks}
          onClose={closeExport}
        />
      )}{" "}
      {editName && (
        <Dialog title="Zmień nazwę playlisty" onClose={closeRename}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              store.savePlaylist({ ...playlist, title: name.trim() });
              baseVersion.current = playlist.version + 1;
              closeRename();
            }}
          >
            <label className="field">
              Nazwa
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="dialog-actions">
              <Button secondary type="button" onClick={closeRename}>
                Anuluj
              </Button>
              <Button>Zapisz nazwę</Button>
            </div>
          </form>
        </Dialog>
      )}
      {deleting && (
        <Dialog title="Usunąć playlistę?" onClose={closeDelete}>
          <p>Pliki audio pozostaną w bibliotece.</p>
          <div className="dialog-actions">
            <Button secondary onClick={closeDelete}>
              Anuluj
            </Button>
            <Button
              className="danger-button"
              onClick={() => {
                store.deletePlaylist(playlist.id);
                navigate("/playlists");
              }}
            >
              Usuń playlistę
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

type UploadItem = {
  id: string;
  name: string;
  size: number;
  status: "reading" | "done" | "error";
  message: string;
};
function Upload() {
  const { tracks, addTrack, notify } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const process = async (files: FileList | File[]) => {
    if (busy) return;
    setBusy(true);
    let count = tracks.length;
    let used = tracks.filter((t) => !t.demo).reduce((s, t) => s + t.size, 0);
    const seen = new Set(tracks.map((t) => `${t.filename}:${t.size}`));
    for (const file of Array.from(files)) {
      const id = crypto.randomUUID();
      const update = (patch: Partial<UploadItem>) =>
        setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      setItems((xs) => [
        ...xs,
        {
          id,
          name: file.name,
          size: file.size,
          status: "reading",
          message: "Odczytywanie metadanych…",
        },
      ]);
      try {
        const error = fileProblem(file);
        if (error) throw new Error(error);
        if (count >= 100)
          throw new Error("Osiągnięto limit 100 plików na konto.");
        if (used + file.size > 5 * 1024 ** 3)
          throw new Error("Przekroczono limit 5 GB biblioteki.");
        if (seen.has(`${file.name}:${file.size}`))
          throw new Error("Ten plik jest już w bibliotece.");
        const duration = await inspectAudio(file);
        await audioStore.put(id, file);
        addTrack({
          id,
          title: file.name.replace(/\.(mp3|wav)$/i, ""),
          artist: "Własna biblioteka",
          filename: file.name,
          duration,
          bpm: null,
          energy: null,
          status: "pending",
          size: file.size,
        });
        count++;
        used += file.size;
        seen.add(`${file.name}:${file.size}`);
        update({ status: "done", message: "Dodano · oczekuje na analizę" });
      } catch (e) {
        update({
          status: "error",
          message: e instanceof Error ? e.message : "Nie można dodać pliku.",
        });
      }
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  };
  return (
    <>
      <Heading
        title="Dodaj nowe brzmienia"
        description="Prześlij swoje pliki. Zbuduj bibliotekę dla swoich playlist."
      />
      <section
        className={`dropzone ${drag ? "dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void process(e.dataTransfer.files);
        }}
      >
        <Icon name="upload" size={32} />
        <h2>Przeciągnij utwory tutaj</h2>
        <p>MP3 lub WAV · do 200 MB i 15 minut na plik</p>
        <Button onClick={() => input.current?.click()} disabled={busy}>
          {busy ? "Odczytywanie plików…" : "Wybierz pliki"}
        </Button>
        <input
          ref={input}
          type="file"
          accept=".mp3,.wav,audio/mpeg,audio/wav"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) void process(e.target.files);
          }}
        />
      </section>
      <section className="panel upload-list" aria-busy={busy}>
        <div className="row between">
          <h2>Twoje pliki</h2>
          <small>
            {items.filter((x) => x.status === "done").length} z {items.length}{" "}
            plików dodano
          </small>
        </div>
        {!items.length ? (
          <p className="empty-message">Wybrane pliki pojawią się tutaj.</p>
        ) : (
          items.map((item) => (
            <div className="upload-item" key={item.id}>
              <div className="row">
                <Icon name={item.status === "error" ? "error" : "file"} />
                <div className="grow">
                  <strong>{item.name}</strong>
                  <small>{(item.size / 1024 ** 2).toFixed(1)} MB</small>
                </div>
                <Badge
                  tone={
                    item.status === "done"
                      ? "mint"
                      : item.status === "error"
                        ? "danger"
                        : "amber"
                  }
                >
                  {item.message}
                </Badge>
              </div>
              <div className={`upload-progress ${item.status}`} />
            </div>
          ))
        )}
      </section>
      <div className="info-panel">
        <Icon name="info" />
        <div>
          <strong>Pliki są zapisane lokalnie w tej przeglądarce.</strong>
          <small>
            Analiza BPM i CLAP wymaga usługi FastAPI. Nie obliczamy fikcyjnych
            wyników dla Twoich nagrań.
          </small>
        </div>
        <Button
          secondary
          onClick={() =>
            notify(
              "Backend analizy nie jest jeszcze podłączony. Pliki czekają bezpiecznie w lokalnej bibliotece.",
            )
          }
        >
          Status analizy
        </Button>
      </div>
      <div className="row end upload-next">
        {busy && (
          <small role="status">
            Poczekaj na zakończenie odczytu przed opuszczeniem tego widoku.
          </small>
        )}
        <Link
          aria-disabled={busy}
          onClick={(e) => {
            if (busy) e.preventDefault();
          }}
          to="/library"
          className="button"
        >
          Przejdź do biblioteki
        </Link>
      </div>
    </>
  );
}

function TrackDetail() {
  const { id } = useParams();
  const store = useStore();
  const track = store.tracks.find((t) => t.id === id);
  const [value, setValue] = useState(String(track ? (bpmOf(track) ?? "") : ""));
  const [adding, setAdding] = useState(false);
  const close = useCallback(() => setAdding(false), []);
  if (!track)
    return (
      <div className="panel empty-message">
        <h1>Nie znaleziono utworu</h1>
        <Link to="/library" className="button">
          Wróć do biblioteki
        </Link>
      </div>
    );
  return (
    <>
      <Link to="/library" className="back-link">
        <Icon name="arrow" />
        Wróć do biblioteki
      </Link>
      <div className="detail-heading">
        <Cover size={144} />
        <div className="grow">
          <TrackStatus track={track} />
          <h1>{track.title}</h1>
          <h2 className="muted">{track.artist}</h2>
        </div>
        <Button onClick={() => setAdding(true)}>Dodaj do playlisty</Button>
      </div>
      <section className="panel">
        <div className="row between">
          <button
            className="text-link row"
            onClick={() => store.setCurrent(track.id)}
          >
            <Icon name="play" />
            Wybierz do odsłuchu
          </button>
          <small>{formatTime(track.duration)}</small>
        </div>
        {track.demo ? (
          <Wave bars={145} height={100} />
        ) : (
          <p className="empty-message">
            Odsłuchaj własne nagranie w odtwarzaczu na dole.
          </p>
        )}
      </section>
      <div className="two-columns">
        <section className="panel detail-facts">
          <h2>Informacje o utworze</h2>
          <dl>
            {[
              [
                "Format",
                track.filename.split(".").at(-1)?.toUpperCase() || "—",
              ],
              ["Rozmiar", `${(track.size / 1024 ** 2).toFixed(1)} MB`],
              ["Czas trwania", formatTime(track.duration)],
              [
                "BPM z analizy",
                track.bpm === null ? "Oczekuje na analizę" : `${track.bpm} BPM`,
              ],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <hr />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const bpm = Number(value);
              if (bpm > 0 && bpm <= 999) {
                store.updateTrack(track.id, { manualBpm: bpm });
                store.notify("Zapisano ręczną korektę BPM.");
              }
            }}
          >
            <label className="field">
              BPM po korekcie użytkownika
              <input
                required
                type="number"
                min={1}
                max={999}
                step={0.1}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <small>
              Wynik automatyczny zostaje zachowany. Korekta będzie używana przy
              układaniu kolejności.
            </small>
            <Button secondary>Zapisz BPM</Button>
          </form>
        </section>
        <section className="panel similar">
          <h2>
            <Icon name="spark" />
            Podobne brzmienia
          </h2>
          <small>
            {track.demo
              ? "Przykładowe zestawienie z makiety. To nie jest aktualny wynik CLAP."
              : "Podobne brzmienia pojawią się po analizie CLAP."}
          </small>
          {track.demo &&
            store.tracks
              .filter(
                (t) => t.demo && t.id !== track.id && t.status === "ready",
              )
              .slice(0, 3)
              .map((t) => (
                <Link
                  className="similar-track"
                  key={t.id}
                  to={`/track/${t.id}`}
                >
                  <Cover />
                  <span className="grow">
                    {t.title}
                    <small>{t.artist}</small>
                  </span>
                  <small className="accent">{bpmOf(t)} BPM</small>
                </Link>
              ))}
        </section>
      </div>
      {adding && (
        <Dialog title="Wybierz playlistę" onClose={close}>
          <div className="selection-list">
            {store.playlists.map((p) => (
              <button
                className="playlist-option"
                key={p.id}
                disabled={
                  p.trackIds.includes(track.id) || p.trackIds.length >= 100
                }
                onClick={() => {
                  store.savePlaylist({
                    ...p,
                    trackIds: [...p.trackIds, track.id],
                  });
                  close();
                  store.notify("Dodano utwór do playlisty.");
                }}
              >
                {p.title}
                <small>
                  {p.trackIds.includes(track.id)
                    ? "Już dodano"
                    : `${p.trackIds.length} utworów`}
                </small>
              </button>
            ))}
          </div>
          <Link className="text-link" to="/playlists">
            Utwórz nową playlistę →
          </Link>
        </Dialog>
      )}
    </>
  );
}

function ProfilePage() {
  const { id } = useParams();
  const store = useStore();
  const playlist = store.playlists.find((p) => p.id === id);
  const [profile, setProfile] = useState<EnergyProfile>(
    playlist?.profile || defaultProfile,
  );
  const navigate = useNavigate();
  if (!playlist) return <Navigate to="/playlists" replace />;
  const patch = (v: Partial<EnergyProfile>) =>
    setProfile((p) => ({ ...p, ...v }));
  return (
    <>
      <Link to={`/playlist/${id}`} className="back-link">
        <Icon name="arrow" />
        {playlist.title} / Ustawienia energii
      </Link>
      <Heading
        title="Nadaj playliście własną dynamikę"
        description="Wybierz, jak energia ma zmieniać się od pierwszego do ostatniego utworu."
      >
        <Badge>{playlist.trackIds.length} utworów</Badge>
      </Heading>
      <div className="three-columns profile-cards">
        {(
          [
            ["rising", "Od spokojnego początku do mocnego finału.", "d7b38"],
            ["steady", "Podobna intensywność przez całą playlistę.", "220b0"],
            ["wave", "Rozgrzewka, szczyt i spokojne zakończenie.", "fe2db"],
          ] as const
        ).map(([kind, desc, asset]) => (
          <button
            key={kind}
            className={`energy-card panel ${profile.kind === kind ? "chosen" : ""}`}
            aria-pressed={profile.kind === kind}
            onClick={() =>
              patch({
                kind,
                ...(kind === "rising"
                  ? { start: 25, peak: 90, end: 90 }
                  : kind === "steady"
                    ? { start: 60, peak: 60, end: 60 }
                    : { start: 32, peak: 82, end: 42 }),
              })
            }
          >
            <h2>{profileNames[kind]}</h2>
            <img src={`/assets/${asset}.svg`} width={312} height={94} alt="" />
            <small>{desc}</small>
          </button>
        ))}
      </div>
      <section className="panel profile-settings">
        <div className="row between">
          <h2>Dopasuj profil „{profileNames[profile.kind]}”</h2>
          <Badge>Wybrany profil</Badge>
        </div>
        <div className="three-columns">
          {(
            [
              ["start", "Początek", "Spokojne wejście"],
              [
                "peak",
                profile.kind === "steady" ? "Poziom energii" : "Szczyt",
                "Najmocniejszy moment",
              ],
              ["end", "Zakończenie", "Łagodne wyciszenie"],
            ] as const
          ).map(([key, label, hint]) => (
            <label key={key} className="slider-card">
              <div className="row between">
                <span>{label}</span>
                <strong>
                  {profile[key]}
                  <small>/ 100</small>
                </strong>
              </div>
              <input
                aria-label={`Energia: ${label}`}
                type="range"
                min={0}
                max={100}
                disabled={
                  (profile.kind === "steady" && key !== "peak") ||
                  (profile.kind === "rising" && key === "peak")
                }
                value={profile[key]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  patch(
                    profile.kind === "steady"
                      ? { start: v, peak: v, end: v }
                      : profile.kind === "rising" && key === "end"
                        ? { end: v, peak: v }
                        : { [key]: v },
                  );
                }}
              />
              <small>{hint}</small>
            </label>
          ))}
        </div>
        <label className="row switch-label">
          <strong>Zachowaj pierwszy utwór</strong>
          <small>
            {store.tracks.find((t) => t.id === playlist.trackIds[0])?.title ||
              "Brak utworów"}
          </small>
          <input
            className="switch"
            type="checkbox"
            role="switch"
            checked={profile.lockFirst}
            onChange={(e) => patch({ lockFirst: e.target.checked })}
          />
        </label>
      </section>
      <div className="info-panel">
        <Icon name="info" />
        <small>
          Profil określa pożądany przebieg energii. Nie zmienia dźwięku nagrań.
          <br />
          Oceny 0–100 są orientacyjne. W podglądzie korzystasz z danych
          demonstracyjnych.
        </small>
      </div>
      <div className="row end">
        <Link className="button secondary" to={`/playlist/${id}`}>
          Anuluj
        </Link>
        <Button
          onClick={() => {
            store.savePlaylist({ ...playlist, profile });
            navigate(`/playlist/${id}/energy`);
          }}
        >
          Zastosuj i zobacz wykres
        </Button>
      </div>
    </>
  );
}
function EnergyPage() {
  const { id } = useParams();
  const store = useStore();
  const playlist = store.playlists.find((p) => p.id === id);
  const [hover, setHover] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const close = useCallback(() => setExporting(false), []);
  if (!playlist) return <Navigate to="/playlists" replace />;
  const tracks = store.playlistTracks(playlist),
    total = totalDuration(tracks);
  let elapsed = 0;
  const starts = tracks.map((t) => {
    const start = elapsed;
    elapsed += t.duration;
    return start;
  });
  const point = (i: number, value: number) => [
    44 + ((starts[i] + tracks[i].duration / 2) / (total || 1)) * 1016,
    228 - (value / 100) * 208,
  ];
  const points = tracks.map((t, i) =>
    t.energy !== null ? point(i, t.energy) : null,
  );
  const targets = tracks.map((_, i) =>
    point(
      i,
      targetAt(
        playlist.profile,
        (starts[i] + tracks[i].duration / 2) / (total || 1),
      ),
    ),
  );
  const path = (list: (number[] | null)[]) => {
    let pen = false;
    return list
      .map((p) => {
        if (!p) {
          pen = false;
          return "";
        }
        const prefix = pen ? "L" : "M";
        pen = true;
        return `${prefix} ${p[0]} ${p[1]}`;
      })
      .join(" ");
  };
  const selected = hover === null ? null : tracks[hover];
  return (
    <>
      <Heading
        title={playlist.title}
        description={`${tracks.length} utworów · ${formatTime(total)} · profil energii: ${profileNames[playlist.profile.kind]}`}
      >
        <Link className="button secondary" to={`/playlist/${id}/profile`}>
          Zmień profil
        </Link>
        <Button
          secondary
          disabled={!tracks.length}
          onClick={() => setExporting(true)}
        >
          Eksportuj
        </Button>
      </Heading>
      <section className="panel chart-panel">
        <div className="row between">
          <h2>Energia w czasie playlisty</h2>
          <div className="chart-legend">
            <span className="accent">● Utwory</span>
            <span className="mint">┄ Profil docelowy</span>
            <Badge tone="amber">
              Dane {tracks.some((t) => t.demo) ? "przykładowe" : "użytkownika"}
            </Badge>
          </div>
        </div>
        {tracks.length ? (
          <div className="chart-container">
            <svg
              viewBox="0 0 1080 272"
              role="img"
              aria-label={`Wykres energii playlisty ${playlist.title}. Oś pozioma: czas. Oś pionowa: energia od 0 do 100.`}
            >
              {[0, 25, 50, 75, 100].map((v) => (
                <g key={v}>
                  <line
                    x1={44}
                    y1={228 - v * 2.08}
                    x2={1060}
                    y2={228 - v * 2.08}
                    className="gridline"
                  />
                  <text x={0} y={234 - v * 2.08}>
                    {v}
                  </text>
                </g>
              ))}
              {[0, total / 3, (total * 2) / 3, total].map((v, i) => (
                <text
                  key={i}
                  x={44 + (1016 * i) / 3}
                  y={260}
                  textAnchor={i === 3 ? "end" : "start"}
                >
                  {formatTime(v)}
                </text>
              ))}
              <path d={path(targets)} className="target-line" />
              <path d={path(points)} className="energy-line" />
              {points.map(
                (p, i) =>
                  p && (
                    <g
                      key={tracks[i].id}
                      tabIndex={0}
                      role="button"
                      aria-label={`${tracks[i].title}, energia ${tracks[i].energy} na 100, ${bpmOf(tracks[i]) ?? "nieustalone"} BPM`}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                    >
                      <circle cx={p[0]} cy={p[1]} r={hover === i ? 8 : 5} />
                      <text
                        x={p[0]}
                        y={p[1] - 18}
                        textAnchor="middle"
                        className="point-label"
                      >
                        {tracks[i].energy}
                      </text>
                    </g>
                  ),
              )}
            </svg>
            {selected && (
              <div className="chart-tooltip" role="status">
                <strong>
                  {String((hover ?? 0) + 1).padStart(2, "0")} · {selected.title}
                </strong>
                <small>
                  Energia {selected.energy} / 100 · {bpmOf(selected) ?? "—"} BPM
                </small>
              </div>
            )}
            <div className="row between">
              <small>Energia względna 0–100</small>
              <small>Czas playlisty →</small>
            </div>
          </div>
        ) : (
          <p className="empty-message">
            Dodaj utwory do playlisty, aby zobaczyć wykres.
          </p>
        )}
      </section>
      <div className="info-panel tint">
        <Icon name="spark" />
        <strong>
          Profil: {profileNames[playlist.profile.kind]} · początek{" "}
          {targetAt(playlist.profile, 0).toFixed(0)} → zakończenie{" "}
          {targetAt(playlist.profile, 1).toFixed(0)}
        </strong>
        <small className="push">BPM i energia są odrębnymi cechami.</small>
      </div>
      <div className="table-panel energy-table">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>UTWÓR</th>
              <th>START</th>
              <th>BPM</th>
              <th>ENERGIA</th>
              <th>CZAS</th>
            </tr>
          </thead>
          <tbody>
            {tracks.map((t, i) => (
              <tr
                key={t.id}
                className={hover === i ? "selected" : ""}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              >
                <td>{String(i + 1).padStart(2, "0")}</td>
                <td>
                  <Link to={`/track/${t.id}`}>
                    {t.title} <span className="muted">· {t.artist}</span>
                  </Link>
                </td>
                <td>{formatTime(starts[i])}</td>
                <td>{bpmOf(t) ?? "—"}</td>
                <td>
                  <div className="energy-value">
                    <strong>{t.energy ?? "—"}</strong>
                    <meter
                      min={0}
                      max={100}
                      value={t.energy ?? 0}
                      aria-label={`Energia ${t.title}`}
                    />
                  </div>
                </td>
                <td>{formatTime(t.duration)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small>
        Linia łączy oceny kolejnych utworów w połowie ich czasu trwania. To
        podgląd kolejności, nie pomiar energii każdej sekundy audio. Brakujące
        wyniki pozostają puste.
      </small>
      <div className="row end">
        <Link to={`/playlist/${id}`} className="button secondary">
          Wróć do edytora
        </Link>
        <Button
          disabled={tracks.filter((t) => t.energy !== null).length < 2}
          onClick={() => {
            store.savePlaylist({
              ...playlist,
              trackIds: suggestOrder(tracks, 0.3, playlist.profile).map(
                (t) => t.id,
              ),
            });
            store.notify(
              "Uporządkowano playlistę według dostępnych ocen energii i BPM.",
            );
          }}
        >
          Dopasuj kolejność do profilu
        </Button>
      </div>
      {exporting && (
        <ExportDialog playlist={playlist} tracks={tracks} onClose={close} />
      )}
    </>
  );
}
function Auth({ register = false }: { register?: boolean }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [pass, setPass] = useState("");
  const [repeat, setRepeat] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (register && (pass.length < 12 || pass !== repeat)) {
      setError(
        pass.length < 12
          ? "Hasło musi mieć minimum 12 znaków."
          : "Hasła muszą być identyczne.",
      );
      return;
    }
    setError(
      "Formularz jest gotowy do podłączenia FastAPI. Skorzystaj z demonstracji poniżej.",
    );
  };
  return (
    <div className="auth">
      <section className="auth-hero">
        <Logo />
        <div>
          <span className="eyebrow accent">
            DOBRY SET ZACZYNA SIĘ OD KOLEJNOŚCI
          </span>
          <h1>
            Nadaj swojej
            <br />
            muzyce kierunek.
          </h1>
          <p>
            Odkrywaj podobne brzmienia i układaj playlisty,
            <br />
            które płyną w Twoim rytmie.
          </p>
          <Wave seed={4} bars={88} height={150} />
          <div className="row">
            <Badge>Własna biblioteka</Badge>
            <Badge tone="mint">Podobieństwo brzmienia</Badge>
            <Badge>Twój wybór</Badge>
          </div>
        </div>
        <small>PlaylistLab AI / Z Twojej kolekcji. Po Twojemu.</small>
      </section>
      <section className="auth-panel">
        <form onSubmit={submit}>
          <h1>
            {register ? "Twoje brzmienie zaczyna się tutaj" : "Witaj ponownie"}
          </h1>
          <p>
            {register
              ? "Utwórz konto i uporządkuj swoją kolekcję."
              : "Zaloguj się do swojej muzycznej przestrzeni."}
          </p>
          {register && (
            <label className="field">
              Nazwa wyświetlana
              <input
                required
                placeholder="Jak mamy Cię nazywać?"
                autoComplete="nickname"
                maxLength={80}
              />
            </label>
          )}
          <label className="field">
            Adres e-mail
            <input
              type="email"
              required
              placeholder="twoj@email.pl"
              autoComplete="email"
            />
          </label>
          <label className="field">
            Hasło
            <input
              type="password"
              required
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete={register ? "new-password" : "current-password"}
              placeholder={register ? "Minimum 12 znaków" : "Twoje hasło"}
              minLength={register ? 12 : 1}
            />
          </label>
          {register && (
            <>
              <label className="field">
                Potwierdź hasło
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value)}
                />
              </label>
              <label className="checkbox-label">
                <input type="checkbox" required />
                Akceptuję zasady wersji demonstracyjnej.
              </label>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit">
            {register ? "Utwórz konto" : "Zaloguj się"}
          </Button>
          <Link className="text-link" to={register ? "/login" : "/register"}>
            {register
              ? "Masz już konto? Zaloguj się"
              : "Nie masz konta? Utwórz konto"}
          </Link>
          <hr />
          <Button secondary type="button" onClick={() => navigate("/library")}>
            Wejdź do demonstracji
          </Button>
          <small>
            To frontend demonstracyjny. Nie zapisuje haseł ani nie tworzy
            rzeczywistych kont.
          </small>
        </form>
      </section>
    </div>
  );
}
const crumbs: Record<string, string> = {
  "/library": "Biblioteka utworów",
  "/playlists": "Moje playlisty",
  "/upload": "Przesyłanie plików",
};
export default function App() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const { notice, notify } = useStore();
  const auth = ["/login", "/register"].includes(location.pathname);
  return (
    <>
      {auth ? (
        <Auth
          key={location.pathname}
          register={location.pathname === "/register"}
        />
      ) : (
        <div className="app-shell">
          <a
            className="skip-link"
            href="#main"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("main")?.focus();
            }}
          >
            Przejdź do treści
          </a>
          <Sidebar />
          <div className="main">
            <header className="topbar">
              <span>
                Obszar roboczy /{" "}
                {crumbs[location.pathname] || "Twoja muzyczna przestrzeń"}
              </span>
              <div className="row">
                <Badge tone="mint">● Podgląd lokalny</Badge>
                <Link
                  to="/login"
                  className="icon-button"
                  aria-label="Konto i logowanie"
                >
                  <Icon name="settings" />
                </Link>
              </div>
            </header>
            <main className="content" id="main" tabIndex={-1}>
              <Routes>
                <Route path="/" element={<Navigate to="/library" replace />} />
                <Route path="/library" element={<Library />} />
                <Route path="/playlists" element={<PlaylistCollection />} />
                <Route path="/upload" element={<Upload />} />
                <Route
                  path="/playlist/:id"
                  element={<Editor key={location.pathname} />}
                />
                <Route path="/playlist/:id/profile" element={<ProfilePage />} />
                <Route path="/playlist/:id/energy" element={<EnergyPage />} />
                <Route
                  path="/track/:id"
                  element={<TrackDetail key={location.pathname} />}
                />
                <Route
                  path="*"
                  element={
                    <section className="panel empty-message">
                      <h1>Nie ma takiego widoku</h1>
                      <Link to="/library" className="button">
                        Wróć do biblioteki
                      </Link>
                    </section>
                  }
                />
              </Routes>
            </main>
          </div>
          <Player />
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <span>{notice}</span>
          <button
            className="icon-button"
            aria-label="Zamknij powiadomienie"
            onClick={() => notify("")}
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
