import type { Playlist, Track } from "../types";
const base = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
/** Real API adapter. The demo UI uses local state until FastAPI is available. */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(base + path, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    let message = "Nie udało się wykonać operacji.";
    try {
      const e = await response.json();
      if (typeof e.detail === "string") message = e.detail;
    } catch {
      /* HTTP status remains available. */
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}
export const api = {
  tracks: () => request<Track[]>("/tracks"),
  playlists: () => request<Playlist[]>("/playlists"),
  login: (email: string, password: string) =>
    request<{ id: string; name: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  upload: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<{ id: string; job_id: string }>("/tracks", {
      method: "POST",
      body,
    });
  },
  savePlaylist: (p: Playlist) =>
    request<Playlist>(`/playlists/${p.id}`, {
      method: "PUT",
      body: JSON.stringify(p),
    }),
  job: (id: string) =>
    request<{ status: string; progress?: number }>(`/jobs/${id}`),
};
