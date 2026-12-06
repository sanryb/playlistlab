import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { demoData, defaultProfile } from "./data";
import type { AppData, Playlist, Track } from "./types";
import { audioStore } from "./services/storage";
import { api, ApiError, type ServerLibrary } from "./services/api";
import { useAuth } from "./auth";
import { tidyData } from "./tidy";

/** Plany gościa (bez konta) — zapisywane w tej przeglądarce. */
const KEY = "playlistlab-demo-v1";
/** Ile ms po ostatniej zmianie wysyłamy zapis na serwer. */
const SAVE_DELAY = 800;
const RETRY_DELAY = 5000;

/**
 * local   — plany gościa w przeglądarce,
 * loading — wczytywanie planów z konta,
 * saved / saving / error — stan zapisu na koncie.
 */
export type SyncState = "local" | "loading" | "saved" | "saving" | "error";

function readLocal(): AppData {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const d = JSON.parse(saved);
      if (Array.isArray(d.tracks) && Array.isArray(d.playlists)) return tidyData(d);
    }
  } catch {
    /* A clean demo remains available if storage is unavailable. */
  }
  return demoData();
}

const snapshot = (d: AppData) =>
  JSON.stringify({ tracks: d.tracks, playlists: d.playlists });

/** Stan jednego planu do cofania: sam plan i opisy jego pozycji. */
type PlanSnap = { playlist: Playlist; tracks: Track[] };
const HISTORY_LIMIT = 50;
/** Pola pozycji, które zmienia użytkownik (wykryte BPM i energia nie są cofane). */
const EDITABLE = ["title", "artist", "duration", "kind", "note", "tags", "key", "manualBpm"] as const;
function planSnap(d: AppData, playlistId: string): PlanSnap | null {
  const playlist = d.playlists.find((p) => p.id === playlistId);
  if (!playlist) return null;
  return {
    playlist,
    tracks: d.tracks.filter((t) => playlist.trackIds.includes(t.id)),
  };
}
const sameSnap = (a: PlanSnap, b: PlanSnap) =>
  JSON.stringify([a.playlist.title, a.playlist.description, a.playlist.trackIds, a.playlist.mode, a.playlist.startsAt, a.playlist.targetSeconds, a.tracks]) ===
  JSON.stringify([b.playlist.title, b.playlist.description, b.playlist.trackIds, b.playlist.mode, b.playlist.startsAt, b.playlist.targetSeconds, b.tracks]);
function applySnap(d: AppData, snap: PlanSnap): AppData {
  const byId = new Map(snap.tracks.map((t) => [t.id, t]));
  const known = new Set(d.tracks.map((t) => t.id));
  return {
    tracks: [
      ...d.tracks.map((t) => {
        const old = byId.get(t.id);
        if (!old) return t;
        const next: Record<string, unknown> = { ...t };
        for (const field of EDITABLE) {
          if (old[field] === undefined) delete next[field];
          else next[field] = old[field];
        }
        return next as Track;
      }),
      // Pozycja usunięta w międzyczasie z biblioteki wraca razem z planem.
      ...snap.tracks.filter((t) => !known.has(t.id)),
    ],
    playlists: d.playlists.map((p) =>
      p.id === snap.playlist.id
        ? {
            ...snap.playlist,
            version: p.version + 1,
            updated: new Date().toISOString(),
          }
        : p,
    ),
  };
}

function useAppStore() {
  const auth = useAuth();
  // Dane zawsze razem z właścicielem ("guest" albo id konta) — dzięki temu
  // przy wylogowaniu plany z konta nigdy nie trafią do planów gościa i odwrotnie.
  const [state, setState] = useState<{ owner: string; data: AppData }>(() => ({
    owner: "guest",
    data: readLocal(),
  }));
  const data = state.data;
  const setData = useCallback((next: AppData | ((d: AppData) => AppData)) => {
    setState((s) => ({
      owner: s.owner,
      data: typeof next === "function" ? next(s.data) : next,
    }));
  }, []);
  const [notice, setNoticeRaw] = useState("");
  const noticeAt = useRef(0);
  const setNotice = useCallback((message: string) => {
    noticeAt.current = Date.now();
    setNoticeRaw(message);
  }, []);
  /** Po zmianie ekranu chowamy stary komunikat (świeży — np. „Utworzono kopię” — zostaje). */
  const clearStaleNotice = useCallback(() => {
    if (Date.now() - noticeAt.current > 800) setNoticeRaw("");
  }, []);
  const [syncState, setSyncState] = useState<SyncState>("local");
  const owner =
    auth.status === "user" && auth.user
      ? auth.user.id
      : auth.status === "guest"
        ? "guest"
        : null;
  const onServer = auth.status === "user" && state.owner === owner;

  // Stan synchronizacji z serwerem (refy, żeby nie wywoływać zbędnych renderów).
  const dataRef = useRef(data);
  dataRef.current = data;
  const revision = useRef(0);
  const lastSynced = useRef<string | null>(null);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { sessionExpired } = auth;

  // Historia zmian planów (Cofnij / Ponów) — osobno dla każdego planu, tylko w tej sesji.
  const past = useRef<Record<string, PlanSnap[]>>({}),
    future = useRef<Record<string, PlanSnap[]>>({});
  const [historyVersion, setHistoryVersion] = useState(0);
  const resetHistory = useCallback(() => {
    past.current = {};
    future.current = {};
    setHistoryVersion((v) => v + 1);
  }, []);

  const loadServerLibrary = useCallback(
    (userId: string, library: ServerLibrary) => {
      const loaded = { tracks: library.tracks, playlists: library.playlists };
      revision.current = library.revision;
      lastSynced.current = snapshot(loaded);
      const next = tidyData(loaded); // ewentualne porządki zapiszą się same
      setState({ owner: userId, data: next });
      resetHistory();
    },
    [resetHistory],
  );

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current || lastSynced.current === null) return;
    const current = dataRef.current,
      body = snapshot(current);
    if (body === lastSynced.current) {
      setSyncState("saved");
      return;
    }
    saving.current = true;
    let failed = false;
    setSyncState("saving");
    try {
      const result = await api.saveLibrary(current, revision.current);
      revision.current = result.revision;
      lastSynced.current = body;
      setSyncState("saved");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        const latest = (e.data as { library?: ServerLibrary } | null)?.library;
        if (latest)
          setState((s) => {
            revision.current = latest.revision;
            lastSynced.current = snapshot(latest);
            return {
              owner: s.owner,
              data: { tracks: latest.tracks, playlists: latest.playlists },
            };
          });
        setSyncState("saved");
        setNotice(e.message);
      } else if (e instanceof ApiError && e.status === 401) {
        setNotice(
          "Wylogowano Cię. Zaloguj się ponownie — ostatnie zmiany mogły się nie zapisać.",
        );
        sessionExpired();
      } else {
        failed = true;
        setSyncState("error");
        if (e instanceof ApiError && e.status === 422)
          setNotice("Nie udało się zapisać zmian: " + e.message);
        timer.current = setTimeout(() => void save(), RETRY_DELAY);
      }
    } finally {
      saving.current = false;
    }
    // Zmiany zrobione w trakcie wysyłania — zapisz je od razu.
    // (Po błędzie zostaje ponowienie za RETRY_DELAY — inaczej aplikacja
    // co chwilę ponawiałaby zapis, a przycisk „Spróbuj ponownie” migał.)
    if (
      !failed &&
      lastSynced.current !== null &&
      snapshot(dataRef.current) !== lastSynced.current
    ) {
      timer.current = setTimeout(() => void save(), SAVE_DELAY);
    }
  }, [sessionExpired]);

  // Zmiana konta: wczytaj plany z serwera albo wróć do planów z przeglądarki.
  useEffect(() => {
    if (auth.status === "checking") return;
    clearTimeout(timer.current);
    lastSynced.current = null;
    if (auth.status === "guest") {
      resetHistory();
      setState({ owner: "guest", data: readLocal() });
      setSyncState("local");
      return;
    }
    const userId = auth.user?.id;
    if (!userId) return;
    let active = true;
    setSyncState("loading");
    api
      .getLibrary()
      .then((library) => {
        if (!active) return;
        loadServerLibrary(userId, library);
        setSyncState("saved");
      })
      .catch((e: unknown) => {
        if (!active) return;
        if (e instanceof ApiError && e.status === 401) sessionExpired();
        else {
          setSyncState("error");
          setNotice(
            e instanceof ApiError
              ? e.message
              : "Nie udało się wczytać planów z konta.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [auth.status, auth.user?.id, loadServerLibrary, sessionExpired, resetHistory]);

  // Zapis: gość → localStorage od razu; konto → serwer po krótkiej przerwie w edycji.
  useEffect(() => {
    if (owner === "guest" && state.owner === "guest") {
      try {
        localStorage.setItem(KEY, JSON.stringify(data));
      } catch {
        setNotice(
          "Brak miejsca na zapis metadanych. Zwolnij pamięć przeglądarki.",
        );
      }
      return;
    }
    if (!onServer || lastSynced.current === null || saving.current) return;
    if (snapshot(data) === lastSynced.current) return;
    setSyncState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_DELAY);
  }, [data, owner, state.owner, onServer, save]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Ostrzeżenie przed zamknięciem karty, gdy zmiany nie dotarły jeszcze na serwer.
  useEffect(() => {
    if (syncState !== "saving" && syncState !== "error") return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [syncState]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 5500);
    return () => clearTimeout(t);
  }, [notice]);

  // Druga karta przeglądarki (tylko plany gościa).
  useEffect(() => {
    if (auth.status !== "guest") return;
    const handler = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return;
      try {
        const next = JSON.parse(e.newValue);
        if (Array.isArray(next.tracks) && Array.isArray(next.playlists)) {
          setData(next);
          setNotice("Wczytano zmiany z drugiej karty.");
        }
      } catch {
        /* Ignore invalid external state. */
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [auth.status]);
  const updateTrack = (id: string, patch: Partial<Track>) =>
    setData((d) => ({
      ...d,
      tracks: d.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  // Analiza nagrań w tle (librosa na serwerze): kolejka, po jednym pliku naraz.
  const analysisQueue = useRef<{ id: string; file: File }[]>([]);
  const analyzing = useRef(false);
  const analyzeInBackground = (items: { id: string; file: File }[]) => {
    if (!items.length) return;
    analysisQueue.current.push(...items);
    items.forEach(({ id }) => updateTrack(id, { status: "pending" }));
    if (analyzing.current) return;
    analyzing.current = true;
    void (async () => {
      let done = 0;
      const problems: string[] = [];
      while (analysisQueue.current.length) {
        const { id, file } = analysisQueue.current.shift()!;
        try {
          const result = await api.analyze(file);
          updateTrack(id, {
            bpm: result.bpm,
            manualBpm: undefined,
            energy: result.energy,
            key: result.key,
            status: "ready",
          });
          done++;
        } catch (e) {
          updateTrack(id, { status: "ready" });
          problems.push(
            file.name +
              ": " +
              (e instanceof Error ? e.message : "analiza nie powiodła się"),
          );
        }
      }
      analyzing.current = false;
      setNotice(
        problems.length
          ? (done ? `Przeanalizowano ${done}. ` : "") +
              "Nie udało się: " +
              problems.join(" · ") +
              " Możesz wpisać BPM i energię ręcznie."
          : `Wykryto BPM, energię i tonację (${done} ${done === 1 ? "nagranie" : "nagrań"}).`,
      );
    })();
  };
  const deleteTrack = async (id: string) => {
    await audioStore.remove(id);
    setData((d) => ({
      ...d,
      tracks: d.tracks.filter((t) => t.id !== id),
      playlists: d.playlists.map((p) => ({
        ...p,
        trackIds: p.trackIds.filter((x) => x !== id),
        version: p.version + 1,
      })),
    }));
  };
  const savePlaylist = (playlist: Playlist) =>
    setData((d) => ({
      ...d,
      playlists: d.playlists.map((p) =>
        p.id === playlist.id
          ? {
              ...playlist,
              version: p.version + 1,
              updated: new Date().toISOString(),
            }
          : p,
      ),
    }));
  const createPlaylist = (
    title: string,
    description = "",
    options: Partial<
      Pick<Playlist, "mode" | "startsAt" | "targetSeconds">
    > = {},
  ) => {
    const p: Playlist = {
      id: crypto.randomUUID(),
      title: title.trim(),
      description,
      trackIds: [],
      version: 1,
      updated: new Date().toISOString(),
      profile: { ...defaultProfile },
      ...options,
    };
    setData((d) => ({ ...d, playlists: [p, ...d.playlists] }));
    return p.id;
  };
  const addTracksToPlaylist = (tracks: Track[], playlistId?: string) =>
    setData((d) => ({
      tracks: [...d.tracks, ...tracks],
      playlists: d.playlists.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              trackIds: [...p.trackIds, ...tracks.map((t) => t.id)],
              version: p.version + 1,
              updated: new Date().toISOString(),
            }
          : p,
      ),
    }));
  const importPlan = (playlist: Playlist, tracks: Track[]) =>
    setData((d) => ({
      tracks: [...d.tracks, ...tracks],
      playlists: [playlist, ...d.playlists],
    }));
  const deletePlaylist = (id: string) =>
    setData((d) => ({
      ...d,
      playlists: d.playlists.filter((p) => p.id !== id),
    }));
  /** Zapamiętaj stan planu przed zmianą (wywołuj tuż przed edycją). */
  const remember = (playlistId: string) => {
    const snap = planSnap(dataRef.current, playlistId);
    if (!snap) return;
    const list = (past.current[playlistId] ||= []);
    if (list.length && sameSnap(list[list.length - 1], snap)) return;
    list.push(snap);
    if (list.length > HISTORY_LIMIT) list.shift();
    future.current[playlistId] = [];
    setHistoryVersion((v) => v + 1);
  };
  const step = (playlistId: string, back: boolean) => {
    const from = back ? past : future,
      to = back ? future : past;
    const current = planSnap(dataRef.current, playlistId);
    const list = from.current[playlistId] || [];
    // Pomijamy wpisy identyczne z obecnym stanem (np. zmiana, która nic nie zmieniła).
    while (list.length && current && sameSnap(list[list.length - 1], current))
      list.pop();
    const target = list.pop();
    if (!target || !current) return false;
    (to.current[playlistId] ||= []).push(current);
    setData((d) => applySnap(d, target));
    setHistoryVersion((v) => v + 1);
    return true;
  };
  const canUndo = (playlistId: string) => {
    const current = planSnap(data, playlistId);
    return (past.current[playlistId] || []).some(
      (s) => !current || !sameSnap(s, current),
    );
  };
  const canRedo = (playlistId: string) =>
    (future.current[playlistId] || []).length > 0;

  /** Kopia planu (albo szablon). Utwory są wspólne z biblioteką, a pozycje
   *  radiowe (wejścia, jingle, reklamy) dostają własne kopie, żeby edycja
   *  notatek w nowym planie nie zmieniała starego. */
  const copyPlaylist = (
    sourceId: string,
    options: Partial<Pick<Playlist, "title" | "template" | "startsAt" | "targetSeconds">>,
  ) => {
    const id = crypto.randomUUID();
    setData((d) => {
      const source = d.playlists.find((p) => p.id === sourceId);
      if (!source) return d;
      const clones: Track[] = [];
      const trackIds = source.trackIds.map((tid) => {
        const t = d.tracks.find((x) => x.id === tid);
        if (!t || !t.kind || t.kind === "song") return tid;
        const copy = { ...t, id: crypto.randomUUID() };
        clones.push(copy);
        return copy.id;
      });
      const copy: Playlist = {
        ...source,
        ...options,
        id,
        trackIds,
        template: options.template || undefined,
        version: 1,
        updated: new Date().toISOString(),
      };
      return { tracks: [...d.tracks, ...clones], playlists: [copy, ...d.playlists] };
    });
    return id;
  };

  const playlistTracks = (playlist: Playlist) =>
    playlist.trackIds
      .map((id) => data.tracks.find((t) => t.id === id))
      .filter((t): t is Track => !!t);
  void historyVersion;
  return {
    ...data,
    /** Plany (bez szablonów). */
    playlists: data.playlists.filter((p) => !p.template),
    templates: data.playlists.filter((p) => p.template),
    notice,
    notify: setNotice,
    clearStaleNotice,
    syncState,
    retrySave: save,
    /** Plany gościa z tej przeglądarki — do przeniesienia na nowe konto. */
    localData: readLocal,
    updateTrack,
    analyzeInBackground,
    addTracksToPlaylist,
    importPlan,
    deleteTrack,
    savePlaylist,
    createPlaylist,
    deletePlaylist,
    playlistTracks,
    remember,
    undo: (playlistId: string) => step(playlistId, true),
    redo: (playlistId: string) => step(playlistId, false),
    canUndo,
    canRedo,
    copyPlaylist,
  };
}
type Store = ReturnType<typeof useAppStore>;
const Context = createContext<Store | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const value = useAppStore();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStore() {
  const context = useContext(Context);
  if (!context) throw new Error("AppProvider is required");
  return context;
}
