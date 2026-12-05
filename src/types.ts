export type TrackStatus = "ready" | "pending" | "failed";
export type Track = {
  id: string;
  title: string;
  artist: string;
  filename: string;
  duration: number;
  bpm: number | null;
  manualBpm?: number;
  energy: number | null;
  status: TrackStatus;
  size: number;
  demo?: boolean;
  error?: string;
  embedding?: number[];
  kind?: "song" | "talk" | "jingle" | "ad" | "break";
  /** Tonacja wykryta przez analizę (np. "a-moll"). */
  key?: string;
  note?: string;
  /** Własne etykiety, np. „house”, „wieczór” — do filtrowania w bibliotece. */
  tags?: string[];
};
export type EnergyProfile = {
  kind: "rising" | "steady" | "wave";
  start: number;
  peak: number;
  end: number;
  lockFirst: boolean;
};
export type Playlist = {
  id: string;
  title: string;
  description: string;
  trackIds: string[];
  version: number;
  updated: string;
  profile: EnergyProfile;
  mode?: "playlist" | "radio";
  startsAt?: string;
  targetSeconds?: number;
  /** Szablon — ukryty na liście planów, do wyboru przy tworzeniu nowego. */
  template?: boolean;
};
export type AppData = { tracks: Track[]; playlists: Playlist[] };
