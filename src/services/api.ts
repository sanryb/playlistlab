import type { AppData } from "../types";

/** Adres API. Domyślnie ten sam serwer co frontend (Vite przekierowuje /api na backend). */
const base = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export type User = {
  id: string;
  email: string;
  name: string;
  created_at: string;
};
export type ServerLibrary = AppData & { revision: number };
export type AnalysisResult = {
  duration: number;
  bpm: number;
  energy: number;
  key: string;
  key_confidence: number;
  analyzed_seconds: number;
};

export class ApiError extends Error {
  status: number;
  /** Treść odpowiedzi — np. przy konflikcie (409) zawiera najnowszą bibliotekę. */
  data: unknown;
  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
  /** Brak połączenia z serwerem (backend wyłączony albo brak sieci). */
  get offline() {
    return this.status === 0;
  }
}

export const OFFLINE_MESSAGE =
  "Nie możemy się teraz połączyć. Spróbuj ponownie za chwilę albo korzystaj bez konta.";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(base + "/api" + path, {
      ...init,
      credentials: "include",
      headers: {
        // Przy wysyłaniu pliku (FormData) przeglądarka sama ustawia nagłówek multipart.
        ...(init.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        // Wymagany przez backend przy zmianach danych (ochrona przed CSRF).
        "X-PlaylistLab": "1",
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(OFFLINE_MESSAGE, 0);
  }
  if (response.status === 204) return undefined as T;
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    /* Odpowiedź bez JSON — zostaje sam kod HTTP. */
  }
  if (!response.ok) {
    // 502–504 zwraca serwer deweloperski Vite, gdy backend nie działa.
    if (response.status >= 502 && response.status <= 504)
      throw new ApiError(OFFLINE_MESSAGE, 0);
    const detail =
      data &&
      typeof data === "object" &&
      "detail" in data &&
      typeof data.detail === "string"
        ? data.detail
        : "Nie udało się wykonać operacji.";
    throw new ApiError(detail, response.status, data);
  }
  return data as T;
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(body),
});

export const api = {
  me: () => request<User>("/auth/me"),
  register: (
    name: string,
    email: string,
    password: string,
    library?: AppData,
  ) =>
    request<User>(
      "/auth/register",
      json({ name, email, password, library, accept_terms: true }),
    ),
  login: (email: string, password: string) =>
    request<User>("/auth/login", json({ email, password })),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>(
      "/auth/password",
      json({ current_password: currentPassword, new_password: newPassword }),
    ),
  /** Wszystkie dane konta jako plik JSON (RODO). */
  exportData: async (): Promise<Blob> => {
    let response: Response;
    try {
      response = await fetch(base + "/api/auth/export", { credentials: "include" });
    } catch {
      throw new ApiError(OFFLINE_MESSAGE, 0);
    }
    if (!response.ok)
      throw new ApiError(
        response.status === 401
          ? "Wylogowano Cię. Zaloguj się ponownie."
          : "Nie udało się pobrać danych.",
        response.status >= 502 ? 0 : response.status,
      );
    return response.blob();
  },
  resetInfo: () => request<{ email_enabled: boolean; local?: boolean }>("/auth/reset/info"),
  requestReset: (email: string) =>
    request<void>("/auth/reset/request", json({ email })),
  confirmReset: (token: string, newPassword: string) =>
    request<void>("/auth/reset/confirm", json({ token, new_password: newPassword })),
  updateAccount: (changes: { name?: string; email?: string; password?: string }) =>
    request<User>("/auth/account", { method: "PATCH", body: JSON.stringify(changes) }),
  deleteAccount: (password: string) =>
    request<void>("/auth/delete-account", json({ password })),
  getLibrary: () => request<ServerLibrary>("/library"),
  analysisStatus: () =>
    request<{ available: boolean; librosa_version: string | null }>(
      "/analyze/status",
    ),
  analyze: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<AnalysisResult>("/analyze", { method: "POST", body });
  },
  saveLibrary: (data: AppData, revision: number) =>
    request<{ revision: number }>("/library", {
      method: "PUT",
      body: JSON.stringify({
        tracks: data.tracks,
        playlists: data.playlists,
        revision,
      }),
    }),
};
