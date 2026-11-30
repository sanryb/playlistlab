import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { Link, NavLink } from "react-router-dom";
import { bpmOf, formatTime } from "./lib";
import { useStore } from "./store";
import { audioStore } from "./services/storage";
import type { Track } from "./types";
const assets: Record<string, string> = {
  library: "93822",
  settings: "a26d7",
  search: "f4dd5",
  chevron: "1ffdc",
  play: "710b5",
  playWhite: "0eeae",
  skip: "1e24f",
  volume: "66bdb",
  upload: "b207e",
  file: "d1393",
  info: "94d4e",
  error: "2e24c",
  grip: "64e53",
  spark: "f3955",
  check: "cf1a2",
  arrow: "04268",
  close: "88c87",
  more: "bf42e",
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <img
      className="icon"
      src={`/assets/${assets[name] || assets.info}.svg`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
    />
  );
}
export function Cover({
  size = 40,
  green = false,
}: {
  size?: number;
  green?: boolean;
}) {
  const asset =
    size === 24
      ? green
        ? "1c418"
        : "0780e"
      : size === 44
        ? "a675c"
        : size === 42
          ? "30e74"
          : size === 144
            ? "c1364"
            : "35e54";
  return (
    <img
      className="cover"
      src={`/assets/${asset}.svg`}
      width={size}
      height={size}
      alt=""
    />
  );
}
export function Logo() {
  return (
    <Link to="/library" className="logo" aria-label="PlaylistLab — biblioteka">
      <span className="logo-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <strong>PlaylistLab</strong>
    </Link>
  );
}
export function Wave({
  seed = 1,
  bars = 76,
  height = 100,
}: {
  seed?: number;
  bars?: number;
  height?: number;
}) {
  return (
    <div className="wave" style={{ height }} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <i
          key={i}
          style={{
            height: `${8 + Math.abs(Math.sin(i * 0.67 + seed) * Math.sin(i * 0.23 + 1)) * 88}%`,
            opacity: 0.45 + 0.5 * Math.abs(Math.sin(i * 0.34 + seed)),
          }}
        />
      ))}
    </div>
  );
}
export function Button({
  children,
  secondary = false,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { secondary?: boolean }) {
  return (
    <button
      className={`button ${secondary ? "secondary" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
export function Badge({
  children,
  tone = "accent",
}: {
  children: ReactNode;
  tone?: "accent" | "mint" | "amber" | "danger";
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const panel = ref.current;
    const focusable = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a,input,select,textarea,[tabindex="0"]',
        ) || [],
      );
    (
      panel?.querySelector<HTMLElement>(
        '[autofocus],input:not([type="checkbox"]):not([type="radio"]),textarea',
      ) || focusable()[0]
    )?.focus();
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const els = focusable();
        if (!els.length) return;
        if (e.shiftKey && document.activeElement === els[0]) {
          e.preventDefault();
          els.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === els.at(-1)) {
          e.preventDefault();
          els[0].focus();
        }
      }
    };
    document.addEventListener("keydown", handle);
    const prior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handle);
      document.body.style.overflow = prior;
      previous?.focus();
    };
  }, [onClose]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
      >
        <div className="row between">
          <h2 id="dialog-title">{title}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Zamknij okno"
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Sidebar() {
  const { playlists } = useStore();
  return (
    <aside className="sidebar">
      <Logo />
      <nav aria-label="Główna nawigacja">
        {[
          ["/library", "Biblioteka", "library", "Biblioteka"],
          ["/playlists", "Moje playlisty", "file", "Playlisty"],
          ["/upload", "Prześlij pliki", "upload", "Dodaj pliki"],
        ].map(([to, label, icon, shortLabel]) => (
          <NavLink
            key={to}
            to={to}
            aria-label={label}
            title={label}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Icon name={icon} />
            <span className="nav-label">{label}</span>
            <span className="nav-short" aria-hidden="true">
              {shortLabel}
            </span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-playlists">
        <p className="eyebrow">TWOJE PLAYLISTY</p>
        {playlists.length ? (
          playlists.slice(0, 6).map((p, i) => (
            <Link key={p.id} to={`/playlist/${p.id}`}>
              <Cover size={24} green={i % 2 === 1} />
              <span>{p.title}</span>
            </Link>
          ))
        ) : (
          <small>Tutaj pojawią się Twoje pierwsze playlisty.</small>
        )}
      </div>
      <div className="sidebar-bottom">
        <div className="local-note">
          <strong>Przetwarzanie lokalne</strong>
          <small>
            Twoje nagrania zostają
            <br />
            na tym komputerze.
          </small>
        </div>
        <Link to="/login" className="profile">
          <span className="avatar">SR</span>
          <span>
            Sandra<small>Podgląd demonstracyjny</small>
          </span>
        </Link>
      </div>
    </aside>
  );
}
export function Player() {
  const { tracks, current, setCurrent, notify } = useStore();
  const track = tracks.find((t) => t.id === current);
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState("");
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [volume, setVolume] = useState(0.7);
  useEffect(() => {
    let active = true;
    let objectUrl = "";
    setPlaying(false);
    setPosition(0);
    setUrl("");
    if (track && !track.demo)
      audioStore
        .get(track.id)
        .then((file) => {
          if (file && active) {
            objectUrl = URL.createObjectURL(file);
            setUrl(objectUrl);
          }
        })
        .catch(() =>
          notify("Nie można odczytać nagrania z pamięci przeglądarki."),
        );
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [current, track?.demo]);
  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);
  const play = async () => {
    if (!track) return;
    if (!url) {
      notify(
        track.demo
          ? "To przykładowy utwór bez pliku audio. Dodaj własny MP3/WAV, aby odsłuchać nagranie."
          : "Plik audio nie jest dostępny. Prześlij go ponownie.",
      );
      return;
    }
    if (playing) audio.current?.pause();
    else
      try {
        await audio.current?.play();
      } catch {
        notify("Przeglądarka nie może odtworzyć tego pliku.");
      }
  };
  const skip = (delta: number) => {
    const index = tracks.findIndex((t) => t.id === current);
    const next = tracks[(index + delta + tracks.length) % tracks.length];
    if (next) setCurrent(next.id);
  };
  if (!track)
    return (
      <footer className="player">
        <Icon name="play" />
        <span className="muted">Dodaj utwór, aby rozpocząć odsłuch.</span>
      </footer>
    );
  return (
    <footer className="player" aria-label="Odtwarzacz">
      <audio
        ref={audio}
        src={url || undefined}
        onTimeUpdate={() => setPosition(audio.current?.currentTime || 0)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          if (url) notify("Nie można odtworzyć nagrania.");
        }}
      />
      <div className="player-track">
        <Cover size={44} />
        <div>
          <strong>{track.title}</strong>
          <small>{track.artist}</small>
        </div>
      </div>
      <div className="playback">
        <button
          className="icon-button reverse"
          onClick={() => skip(-1)}
          aria-label="Poprzedni utwór"
        >
          <Icon name="skip" />
        </button>
        <button
          className="play-button"
          onClick={play}
          aria-label={playing ? "Pauza" : "Odtwórz"}
        >
          {playing ? (
            <span className="pause-mark">Ⅱ</span>
          ) : (
            <Icon name="playWhite" />
          )}
        </button>
        <button
          className="icon-button"
          onClick={() => skip(1)}
          aria-label="Następny utwór"
        >
          <Icon name="skip" />
        </button>
      </div>
      <span className="player-time">{formatTime(position)}</span>
      <input
        className="seek"
        aria-label="Pozycja odtwarzania"
        type="range"
        min={0}
        max={track.duration || 1}
        step={0.1}
        value={position}
        onChange={(e) => {
          if (url && audio.current) {
            audio.current.currentTime = Number(e.target.value);
            setPosition(Number(e.target.value));
          }
        }}
      />
      <span className="player-time">{formatTime(track.duration)}</span>
      <label className="volume">
        <Icon name="volume" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          aria-label="Głośność"
        />
      </label>
      <small className="player-bpm">{bpmOf(track) ?? "—"} BPM</small>
    </footer>
  );
}
export function TrackStatus({ track }: { track: Track }) {
  return (
    <span
      className={`status ${track.status === "ready" ? "mint" : track.status === "failed" ? "danger" : "amber"}`}
    >
      {track.status === "ready"
        ? "Gotowe"
        : track.status === "failed"
          ? "Błąd pliku"
          : "Oczekuje na analizę"}
    </span>
  );
}
