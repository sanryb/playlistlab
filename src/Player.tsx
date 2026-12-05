import { useEffect, useRef, useState } from "react";
import type { Track } from "./types";
import { Button } from "./components";
import { audioStore } from "./services/storage";
import { formatTime } from "./lib";
import { fadeGains, fadeLength } from "./crossfade";

/** Dostępne długości przejścia (sekundy); 0 = bez przejścia. */
export const FADE_OPTIONS = [0, 3, 6, 10] as const;
const FADE_KEY = "playlistlab-crossfade";
const VOLUME_KEY = "playlistlab-volume";

function readVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    const v = raw === null ? 1 : Number(raw);
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
  } catch {
    return 1;
  }
}

export function readFade(): number {
  try {
    const v = Number(localStorage.getItem(FADE_KEY));
    return (FADE_OPTIONS as readonly number[]).includes(v) ? v : 0;
  } catch {
    return 0;
  }
}

type Deck = { id: string; audio: HTMLAudioElement; url: string };

async function openDeck(id: string): Promise<Deck | null> {
  const file = await audioStore.get(id).catch(() => undefined);
  if (!file) return null;
  const url = URL.createObjectURL(file);
  const audio = new Audio(url);
  audio.preload = "auto";
  return { id, audio, url };
}
function dispose(deck: Deck | null) {
  if (!deck) return;
  deck.audio.pause();
  deck.audio.removeAttribute("src");
  deck.audio.load();
  URL.revokeObjectURL(deck.url);
}

/**
 * Odtwarzacz planu. Sam zarządza nagraniami (poza Reactem), żeby przejście
 * między utworami mogło grać dwa pliki naraz: kończący się cichnie, następny
 * się pojawia.
 */
export function Player({
  track,
  version,
  attach,
  close,
  position,
  nextId,
  onPrev,
  onNext,
  onAdvance,
  onFinished,
}: {
  track: Track;
  /** Zmienia się po wskazaniu nowego pliku. */
  version: number;
  attach: () => void;
  close: () => void;
  position?: string;
  /** Następna pozycja z plikiem (w trybie całej playlisty). */
  nextId?: string;
  onPrev?: () => void;
  onNext?: () => void;
  /** Odtwarzacz sam przeszedł do następnej pozycji. */
  onAdvance: (id: string) => void;
  /** Skończył się ostatni utwór. */
  onFinished?: () => void;
}) {
  const current = useRef<Deck | null>(null),
    leaving = useRef<Deck | null>(null),
    upcoming = useRef<Deck | null>(null),
    crossing = useRef(false),
    /** Pozycja, która weszła przejściem — jej zmiana w rodzicu nie przeładowuje pliku. */
    adopted = useRef(""),
    frame = useRef(0);
  const [hasFile, setHasFile] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState({ at: 0, length: 0 });
  const [fade, setFade] = useState(readFade);
  const [mixing, setMixing] = useState(false);
  const [volume, setVolume] = useState(readVolume);
  const [muted, setMuted] = useState(false);
  /** Głośność ustawiona przez użytkownika (0–1) — przejście ją tylko mnoży. */
  const level = useRef(1);
  level.current = muted ? 0 : volume;
  // Aktualne wartości dla pętli odtwarzania (bez ponownego uruchamiania efektów).
  const live = useRef({ fade, nextId, onAdvance, onFinished });
  live.current = { fade, nextId, onAdvance, onFinished };

  const stopFade = () => {
    clearInterval(frame.current);
    crossing.current = false;
    setMixing(false);
    dispose(leaving.current);
    leaving.current = null;
    if (current.current) current.current.audio.volume = level.current;
  };

  function attachEvents(deck: Deck) {
    const a = deck.audio;
    a.onplay = () => current.current === deck && setPlaying(true);
    a.onpause = () => current.current === deck && setPlaying(false);
    a.onloadedmetadata = a.ontimeupdate = () => {
      if (current.current !== deck) return;
      setTime({ at: a.currentTime, length: a.duration || 0 });
      maybeCrossfade(deck);
    };
    a.onended = () => {
      if (current.current !== deck) return;
      const next = live.current.nextId;
      if (next) live.current.onAdvance(next);
      else live.current.onFinished?.();
    };
  }

  /** Rozpocznij przejście, gdy do końca utworu zostało tyle, ile trwa przejście. */
  function maybeCrossfade(deck: Deck) {
    const { fade, nextId } = live.current;
    const a = deck.audio;
    if (!fade || !nextId || crossing.current || !a.duration || a.paused) return;
    const pre = upcoming.current;
    const length = fadeLength(fade, a.duration, pre?.audio.duration || undefined);
    if (a.duration - a.currentTime > length || length < 0.5) return;
    if (!pre || pre.id !== nextId) return; // następny jeszcze się nie wczytał
    crossing.current = true;
    setMixing(true);
    upcoming.current = null;
    leaving.current = deck;
    current.current = pre;
    attachEvents(pre);
    pre.audio.currentTime = 0;
    pre.audio.volume = 0;
    void pre.audio.play().catch(() => {});
    const started = performance.now();
    // Zegar zamiast requestAnimationFrame: działa też, gdy karta jest w tle.
    const step = () => {
      const g = fadeGains((performance.now() - started) / (length * 1000));
      if (leaving.current) leaving.current.audio.volume = g.out * level.current;
      pre.audio.volume = g.in * level.current;
      if (g.in >= 1) stopFade();
    };
    frame.current = window.setInterval(step, 40);
    step();
    adopted.current = pre.id;
    live.current.onAdvance(pre.id);
  }

  // Zmiana utworu: jeśli to ten, który właśnie wszedł przejściem — nic nie robimy.
  useEffect(() => {
    let active = true;
    if (adopted.current === track.id && current.current?.id === track.id) {
      adopted.current = "";
      return;
    }
    adopted.current = "";
    stopFade();
    dispose(current.current);
    current.current = null;
    setHasFile(null);
    setTime({ at: 0, length: 0 });
    void openDeck(track.id).then((deck) => {
      if (!active) return dispose(deck);
      setHasFile(!!deck);
      if (!deck) return;
      current.current = deck;
      deck.audio.volume = level.current;
      attachEvents(deck);
      void deck.audio.play().catch(() => setPlaying(false));
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.id, version]);

  // Wczytaj z wyprzedzeniem następny utwór (potrzebny do przejścia).
  useEffect(() => {
    let active = true;
    if (upcoming.current?.id === nextId) return;
    dispose(upcoming.current);
    upcoming.current = null;
    if (!nextId || !fade) return;
    void openDeck(nextId).then((deck) => {
      if (active) upcoming.current = deck;
      else dispose(deck);
    });
    return () => {
      active = false;
    };
  }, [nextId, fade]);

  // Zmiana głośności (poza przejściem — wtedy uwzględnia ją pętla przejścia).
  useEffect(() => {
    if (!crossing.current && current.current)
      current.current.audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  // Sprzątanie po zamknięciu odtwarzacza.
  useEffect(
    () => () => {
      clearInterval(frame.current);
      [current, leaving, upcoming].forEach((d) => {
        dispose(d.current);
        d.current = null;
      });
    },
    [],
  );

  const toggle = () => {
    const a = current.current?.audio;
    if (!a) return;
    if (a.paused) {
      void a.play().catch(() => {});
      void leaving.current?.audio.play().catch(() => {});
    } else {
      a.pause();
      leaving.current?.audio.pause();
    }
  };
  const chooseVolume = (value: number) => {
    setVolume(value);
    setMuted(false);
    try {
      localStorage.setItem(VOLUME_KEY, String(value));
    } catch {
      /* bez zapisu */
    }
  };
  const chooseFade = (value: number) => {
    setFade(value);
    try {
      localStorage.setItem(FADE_KEY, String(value));
    } catch {
      /* bez zapisu w trybie prywatnym — ustawienie działa do zamknięcia */
    }
  };
  const inQueue = !!(onPrev || onNext || nextId || position);

  return (
    <section className="fl-preview ux-player" aria-label="Odtwarzacz">
      <div>
        <strong>{track.title}</strong>
        <small>
          {position ? position + " · " : ""}
          {mixing
            ? "Przejście…"
            : hasFile === false
              ? "Odsłuch jest opcjonalny. Wskaż lokalny plik."
              : "Odsłuch z Twojego komputera"}
        </small>
      </div>
      {inQueue && (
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
      {hasFile === false ? (
        <Button secondary onClick={attach}>
          Wskaż plik
        </Button>
      ) : (
        <div className="ux-player-controls">
          <button
            className="ux-player-play"
            aria-label={playing ? "Pauza" : "Odtwarzaj"}
            onClick={toggle}
            disabled={!hasFile}
          >
            {playing ? "❚❚" : "▶︎"}
          </button>
          <span className="ux-player-time">{formatTime(time.at)}</span>
          <input
            type="range"
            aria-label="Pozycja w utworze"
            min={0}
            max={time.length || 1}
            step={0.1}
            value={Math.min(time.at, time.length || 1)}
            disabled={!hasFile || mixing}
            onChange={(e) => {
              const a = current.current?.audio;
              if (a) a.currentTime = Number(e.target.value);
            }}
          />
          <span className="ux-player-time">{formatTime(time.length)}</span>
          <span className="ux-player-volume">
            <button
              className="fl-icon"
              aria-label={muted || volume === 0 ? "Włącz dźwięk" : "Wycisz"}
              title={muted || volume === 0 ? "Włącz dźwięk" : "Wycisz"}
              onClick={() =>
                volume === 0 ? chooseVolume(0.8) : setMuted((m) => !m)
              }
            >
              {muted || volume === 0 ? "🔇\uFE0E" : volume < 0.5 ? "🔉\uFE0E" : "🔊\uFE0E"}
            </button>
            <input
              type="range"
              aria-label="Głośność"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => chooseVolume(Number(e.target.value))}
            />
          </span>
        </div>
      )}
      {inQueue && (
        <label className="ux-player-fade" title="Płynne przejście między utworami">
          Przejście
          <select
            value={fade}
            onChange={(e) => chooseFade(Number(e.target.value))}
          >
            {FADE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s ? `${s} s` : "brak"}
              </option>
            ))}
          </select>
        </label>
      )}
      <button className="fl-icon" aria-label="Zamknij odsłuch" onClick={close}>
        ×
      </button>
    </section>
  );
}
