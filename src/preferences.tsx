import { createContext, useContext, useState, type ReactNode } from "react";

export type Preferences = {
  displayName: string;
  bio: string;
  avatar: string;
  radioStart: string;
  radioMinutes: number;
  compact: boolean;
  reduceMotion: boolean;
};
const defaults: Preferences = {
  displayName: "",
  bio: "",
  avatar: "",
  radioStart: "18:00",
  radioMinutes: 60,
  compact: false,
  reduceMotion: false,
};
const key = "playlistlab-preferences-v1";
function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (!saved || typeof saved !== "object") return defaults;
    return {
      displayName:
        typeof saved.displayName === "string"
          ? saved.displayName.slice(0, 60)
          : "",
      bio: typeof saved.bio === "string" ? saved.bio.slice(0, 280) : "",
      avatar:
        typeof saved.avatar === "string" &&
        saved.avatar.length <= 710000 &&
        /^data:image\/(png|jpeg|webp);base64,/.test(saved.avatar)
          ? saved.avatar
          : "",
      radioStart:
        typeof saved.radioStart === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(saved.radioStart)
          ? saved.radioStart
          : defaults.radioStart,
      radioMinutes:
        Number.isInteger(saved.radioMinutes) &&
        saved.radioMinutes >= 1 &&
        saved.radioMinutes <= 1440
          ? saved.radioMinutes
          : defaults.radioMinutes,
      compact: saved.compact === true,
      reduceMotion: saved.reduceMotion === true,
    };
  } catch {
    return defaults;
  }
}
const Context = createContext<{
  preferences: Preferences;
  save: (next: Preferences) => boolean;
} | null>(null);
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(readPreferences);
  const save = (next: Preferences) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setPreferences(next);
      return true;
    } catch {
      return false;
    }
  };
  return (
    <Context.Provider value={{ preferences, save }}>
      {children}
    </Context.Provider>
  );
}
export function usePreferences() {
  const value = useContext(Context);
  if (!value) throw new Error("PreferencesProvider is required");
  return value;
}
