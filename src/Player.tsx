import { useEffect, useRef, useState } from "react";
import type { Track } from "./types";
import { Button } from "./components";
import { audioStore } from "./services/storage";
import { formatTime } from "./lib";
import { fadeLength } from "./crossfade";
import {
  BASS_CUT_DB,
  crossfadeCurves,
  measureLevels,
  type TrackLevels,
} from "./audioMix";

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

// ---- Silnik dźwięku (Web Audio): plik → filtr basu → głośność utworu → głośność ogólna ----
let sharedContext: AudioContext | null = null;
function audioContext() {
  if (!sharedContext) sharedContext = new AudioContext();
  if (sharedContext.state === "suspended") void sharedContext.resume();
  return sharedContext;
}
/** Pomiary nagrań w tej sesji (start/koniec muzyki, wyrównanie głośności). */
const levelsCache = new Map<string, TrackLevels>();
const pending = new Map<string, Promise<TrackLevels | null>>();
/** Większych plików nie mierzymy (dekodowanie całego nagrania zajęłoby dużo pamięci). */
export const MEASURE_LIMIT = 60 * 1024 * 1024;
function measure(id: string, file: File): Promise<TrackLevels | null> {
  const known = levelsCache.get(id);
  if (known) return Promise.resolve(known);
  if (file.size > MEASURE_LIMIT) return Promise.resolve(null);
  if (!pending.has(id))
    pending.set(
      id,
      file
        .arrayBuffer()
        .then((data) => audioContext().decodeAudioData(data))
        .then((buffer) => {
          const channels = Array.from(
            { length: Math.min(2, buffer.numberOfChannels) },
            (_, i) => buffer.getChannelData(i),
          );
          const levels = measureLevels(channels, buffer.sampleRate);
          levelsCache.set(id, levels);
          return levels;
        })
        .catch(() => null)
        .finally(() => pending.delete(id)),
    );
  return pending.get(id)!;
}

type Deck = {
  id: string;
  audio: HTMLAudioElement;
  url: string;
  source: MediaElementAudioSourceNode;
  bass: BiquadFilterNode;
  gain: GainNode;
  levels: TrackLevels | null;
};

async function openDeck(id: string, output: AudioNode): Promise<Deck | null> {
  const file = await audioStore.get(id).catch(() => undefined);
  if (!file) return null;
  const ctx = audioContext();
  const url = URL.createObjectURL(file);
  const audio = new Audio(url);
  audio.preload = "auto";
  const source = ctx.createMediaElementSource(audio);
  const bass = ctx.createBiquadFilter();
  bass.type = "lowshelf";
  bass.frequency.value = 220;
  bass.gain.value = 0;
  const gain = ctx.createGain();
  source.connect(bass).connect(gain).connect(output);
  const deck: Deck = { id, audio, url, source, bass, gain, levels: levelsCache.get(id) || null };
  gain.gain.value = deck.levels?.gain ?? 1;
  if (!deck.levels)
    void measure(id, file).then((levels) => {
      if (!levels) return;
      deck.levels = levels;
      // Płynne wyrównanie głośności, gdy pomiar przyjdzie w trakcie grania.
      const now = ctx.currentTime;
      deck.gain.gain.cancelScheduledValues(now);
      deck.gain.gain.setTargetAtTime(levels.gain, now, 0.4);
    });
  return deck;
}
function dispose(deck: Deck | null) {
  if (!deck) return;
  deck.audio.pause();
  try {
    deck.source.disconnect();
    deck.gain.disconnect();
  } catch {
    /* już odłączone */
  }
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
    frame = useRef(0),
    master = useRef<GainNode | null>(null);
  /** Wyjście odtwarzacza (głośność ogólna) — tworzone przy pierwszym użyciu. */
  const output = () => {
    if (!master.current) {
      const ctx = audioContext();
      master.current = ctx.createGain();
      master.current.gain.value = level.current;
      master.current.connect(ctx.destination);
    }
    return master.current;
  };
  /** Następny utwór włączony automatycznie (po końcu poprzedniego). */
  const autoNext = useRef(false);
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
    clearTimeout(frame.current);
    crossing.current = false;
    setMixing(false);
    dispose(leaving.current);
    leaving.current = null;
    const deck = current.current;
    if (deck) {
      const now = audioContext().currentTime;
      deck.gain.gain.cancelScheduledValues(now);
      deck.gain.gain.setValueAtTime(deck.levels?.gain ?? 1, now);
      deck.bass.gain.cancelScheduledValues(now);
      deck.bass.gain.setValueAtTime(0, now);
    }
  };

  function attachEvents(deck: Deck) {
    const a = deck.audio;
    a.onplay = () => current.current === deck && setPlaying(true);
    a.onpause = () => current.current === deck && setPlaying(false);
    a.onloadedmetadata = a.ontimeupdate = () => {
      if (current.current !== deck) return;
      setTime({ at: a.currentTime, length: a.duration || 0 });
      maybeCrossfade(deck);
      // Bez przejścia: nie czekamy na ciszę na końcu pliku.
      const { fade, nextId } = live.current;
      if (!fade && nextId && deck.levels && !a.paused && a.currentTime >= deck.levels.end && a.currentTime < a.duration - 0.05) {
        a.pause();
        autoNext.current = true;
        live.current.onAdvance(nextId);
      }
    };
    a.onended = () => {
      if (current.current !== deck) return;
      const next = live.current.nextId;
      if (next) {
        autoNext.current = true;
        live.current.onAdvance(next);
      }
      else live.current.onFinished?.();
    };
  }

  /** Rozpocznij przejście, gdy do końca muzyki zostało tyle, ile trwa przejście. */
  function maybeCrossfade(deck: Deck) {
    const { fade, nextId } = live.current;
    const a = deck.audio;
    if (!fade || !nextId || crossing.current || !a.duration || a.paused) return;
    const pre = upcoming.current;
    if (!pre || pre.id !== nextId) return; // następny jeszcze się nie wczytał
    // Koniec muzyki (bez ciszy na końcu pliku) i długość następnego utworu.
    const end = deck.levels?.end ?? a.duration,
      start = deck.levels?.start ?? 0;
    const preLength = pre.levels
      ? pre.levels.end - pre.levels.start
      : pre.audio.duration || undefined;
    const length = fadeLength(fade, end - start, preLength);
    const left = end - a.currentTime;
    if (left > length || length < 0.5) return;
    const span = Math.max(0.4, Math.min(length, left));

    crossing.current = true;
    setMixing(true);
    upcoming.current = null;
    leaving.current = deck;
    current.current = pre;
    attachEvents(pre);

    const ctx = audioContext(),
      t0 = ctx.currentTime + 0.03;
    const curves = crossfadeCurves(
      64,
      deck.levels?.gain ?? 1,
      pre.levels?.gain ?? 1,
    );
    const out = deck.gain.gain,
      inn = pre.gain.gain;
    out.cancelScheduledValues(0);
    out.setValueCurveAtTime(curves.out, t0, span);
    inn.cancelScheduledValues(0);
    inn.setValueAtTime(0, ctx.currentTime);
    inn.setValueCurveAtTime(curves.in, t0, span);
    // Wymiana basu: stary bas znika w pierwszej połowie, nowy wchodzi w połowie.
    deck.bass.gain.cancelScheduledValues(0);
    deck.bass.gain.setValueAtTime(0, t0);
    deck.bass.gain.linearRampToValueAtTime(BASS_CUT_DB, t0 + span * 0.5);
    pre.bass.gain.cancelScheduledValues(0);
    pre.bass.gain.setValueAtTime(BASS_CUT_DB, ctx.currentTime);
    pre.bass.gain.setValueAtTime(BASS_CUT_DB, t0 + span * 0.45);
    pre.bass.gain.linearRampToValueAtTime(0, t0 + span * 0.6);

    // Nowy utwór startuje od pierwszego dźwięku (bez ciszy na początku pliku).
    pre.audio.currentTime = pre.levels?.start ?? 0;
    void pre.audio.play().catch(() => {});
    frame.current = window.setTimeout(stopFade, (span + 0.2) * 1000);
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
    void openDeck(track.id, output()).then((deck) => {
      if (!active) return dispose(deck);
      setHasFile(!!deck);
      if (!deck) return;
      current.current = deck;
      // Po automatycznym przejściu (bez przejścia płynnego) pomijamy ciszę na początku.
      if (autoNext.current && deck.levels) deck.audio.currentTime = deck.levels.start;
      autoNext.current = false;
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
    if (!nextId) return; // wczytujemy też bez przejścia — pomiar ciszy na początku
    void openDeck(nextId, output()).then((deck) => {
      if (active) upcoming.current = deck;
      else dispose(deck);
    });
    return () => {
      active = false;
    };
  }, [nextId, fade]);

  // Zmiana głośności (poza przejściem — wtedy uwzględnia ją pętla przejścia).
  useEffect(() => {
    const m = master.current;
    if (!m) return;
    const now = m.context.currentTime;
    m.gain.cancelScheduledValues(now);
    m.gain.setTargetAtTime(muted ? 0 : volume, now, 0.03);
  }, [volume, muted]);

  // Sprzątanie po zamknięciu odtwarzacza.
  useEffect(
    () => () => {
      clearTimeout(frame.current);
      [current, leaving, upcoming].forEach((d) => {
        dispose(d.current);
        d.current = null;
      });
      master.current?.disconnect();
      master.current = null;
    },
    [],
  );

  const toggle = () => {
    const a = current.current?.audio;
    if (!a) return;
    if (a.paused) {
      audioContext();
      void a.play().catch(() => {});
      void leaving.current?.audio.play().catch(() => {});
    } else {
      // Pauza w trakcie przejścia: kończymy je od razu (stary utwór znika),
      // żeby po wznowieniu grał normalnie nowy utwór w pełnej głośności.
      if (crossing.current) stopFade();
      a.pause();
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
