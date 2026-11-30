import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { demoData, defaultProfile } from "./data";
import type { AppData, Playlist, Track } from "./types";
import { audioStore } from "./services/storage";
const KEY = "playlistlab-demo-v1";
function initial(): AppData {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const d = JSON.parse(saved);
      if (Array.isArray(d.tracks) && Array.isArray(d.playlists)) return d;
    }
  } catch {
    /* A clean demo remains available if storage is unavailable. */
  }
  return demoData();
}
function useAppStore() {
  const [data, setData] = useState<AppData>(initial);
  const [notice, setNotice] = useState("");
  const [current, setCurrent] = useState<string>("demo-1");
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      setNotice(
        "Brak miejsca na zapis metadanych. Zwolnij pamięć przeglądarki.",
      );
    }
  }, [data]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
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
  }, []);
  const updateTrack = (id: string, patch: Partial<Track>) =>
    setData((d) => ({
      ...d,
      tracks: d.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  const addTrack = (track: Track) =>
    setData((d) => ({ ...d, tracks: [...d.tracks, track] }));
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
    if (current === id) setCurrent("");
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
  const createPlaylist = (title: string, description = "", options: Partial<Pick<Playlist, "mode" | "startsAt" | "targetSeconds">> = {}) => {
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
    setData(d => ({
      tracks: [...d.tracks, ...tracks],
      playlists: d.playlists.map(p => p.id === playlistId ? {
        ...p, trackIds: [...p.trackIds, ...tracks.map(t => t.id)],
        version: p.version + 1, updated: new Date().toISOString(),
      } : p),
    }));
  const importPlan = (playlist: Playlist, tracks: Track[]) =>
    setData(d => ({ tracks: [...d.tracks, ...tracks], playlists: [playlist, ...d.playlists] }));
  const deletePlaylist = (id: string) =>
    setData((d) => ({
      ...d,
      playlists: d.playlists.filter((p) => p.id !== id),
    }));
  const playlistTracks = (playlist: Playlist) =>
    playlist.trackIds
      .map((id) => data.tracks.find((t) => t.id === id))
      .filter((t): t is Track => !!t);
  return {
    ...data,
    notice,
    notify: setNotice,
    current,
    setCurrent,
    updateTrack,
    addTrack,
    addTracksToPlaylist,
    importPlan,
    deleteTrack,
    savePlaylist,
    createPlaylist,
    deletePlaylist,
    playlistTracks,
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
