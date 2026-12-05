"""Analiza nagrań biblioteką librosa: tempo (BPM), energia i tonacja.

librosa jest opcjonalna — bez niej reszta backendu działa, a ten moduł
zgłasza, że analiza jest niedostępna. Nagranie jest analizowane z pliku
tymczasowego, który jest usuwany zaraz po analizie (nic nie jest zapisywane).
"""

from __future__ import annotations

import importlib.util
import math

import numpy as np

SAMPLE_RATE = 22_050
MAX_ANALYZED_SECONDS = 180  # analizujemy do 3 minut ze środka utworu — szybciej, a wynik ten sam
BPM_RANGE = (70.0, 180.0)   # typowy zakres tempa muzyki; poza nim wynik składamy ×2 / ÷2

# Profile tonacji Krumhansla–Kesslera (dur i moll) — klasyczna metoda szacowania tonacji z chromagramu.
MAJOR_PROFILE = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MINOR_PROFILE = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
# Polskie nazwy dźwięków: B = b-flat, H = h (b w notacji angielskiej).
MAJOR_NAMES = ["C", "Cis", "D", "Es", "E", "F", "Fis", "G", "As", "A", "B", "H"]
MINOR_NAMES = ["c", "cis", "d", "es", "e", "f", "fis", "g", "gis", "a", "b", "h"]


def librosa_version() -> str | None:
    if importlib.util.find_spec("librosa") is None:
        return None
    try:
        import librosa  # noqa: PLC0415 — import dopiero gdy potrzebny (ładowanie trwa kilka sekund)
    except Exception:  # noqa: BLE001 — np. brak zależności binarnych
        return None
    return str(librosa.__version__)


# ---------- obliczenia na cechach (czysty numpy, łatwe do testowania) ----------


def fold_tempo(bpm: float, low: float = BPM_RANGE[0], high: float = BPM_RANGE[1]) -> float:
    """Detektory tempa często mylą się o połowę lub dwukrotność — sprowadzamy wynik do typowego zakresu."""
    if not math.isfinite(bpm) or bpm <= 0:
        raise ValueError("Nie udało się wykryć tempa.")
    while bpm < low:
        bpm *= 2
    while bpm > high:
        bpm /= 2
    return bpm


def refine_tempo(beat_times, rough_bpm: float) -> float:
    """Dokładniejsze tempo z odstępów między wykrytymi uderzeniami.

    librosa.feature.tempo zwraca tempo z siatki (przy 22 050 Hz sąsiednie wartości
    to np. 117,5 i 123 BPM). Średni odstęp między wieloma uderzeniami usuwa ten błąd.
    Odstępy różniące się o ponad 10% od mediany (zgubione lub dodatkowe uderzenia) pomijamy.
    """
    times = np.asarray(beat_times, dtype=float)
    if times.size < 8:
        return rough_bpm
    intervals = np.diff(times)
    intervals = intervals[intervals > 0]
    if intervals.size < 6:
        return rough_bpm
    median = float(np.median(intervals))
    steady = intervals[np.abs(intervals - median) <= 0.1 * median]
    if steady.size < 6:
        return rough_bpm
    refined = 60.0 / float(np.mean(steady))
    # Gdy beat tracker złapał inne tempo niż estymator (np. połowę), ufamy estymatorowi.
    ratio = fold_tempo(refined) / fold_tempo(rough_bpm)
    return refined if 0.94 <= ratio <= 1.06 else rough_bpm


def _scale(value: float, low: float, high: float) -> float:
    return float(min(1.0, max(0.0, (value - low) / (high - low))))


def energy_score(loudness_db: float, brightness_hz: float, onsets_per_second: float, bpm: float) -> int:
    """Energia 0–100 z czterech cech: głośność, jasność brzmienia, gęstość uderzeń i tempo."""
    score = (
        0.45 * _scale(loudness_db, -35.0, -8.0)
        + 0.20 * _scale(brightness_hz, 800.0, 3_500.0)
        + 0.20 * _scale(onsets_per_second, 0.5, 6.0)
        + 0.15 * _scale(bpm, 60.0, 180.0)
    )
    return int(round(100 * score))


def estimate_key(chroma_mean: np.ndarray) -> tuple[str, float]:
    """Zwraca (tonacja, pewność 0–1) — najlepiej skorelowany profil dur/moll po 12 transpozycjach."""
    chroma = np.asarray(chroma_mean, dtype=float)
    if chroma.shape != (12,) or not np.any(chroma > 0):
        raise ValueError("Za mało informacji o wysokości dźwięków.")
    scores = []
    for tonic in range(12):
        for names, profile in ((MAJOR_NAMES, MAJOR_PROFILE), (MINOR_NAMES, MINOR_PROFILE)):
            correlation = float(np.corrcoef(chroma, np.roll(profile, tonic))[0, 1])
            suffix = "-dur" if names is MAJOR_NAMES else "-moll"
            scores.append((correlation, names[tonic] + suffix))
    scores.sort(reverse=True)
    best, second = scores[0][0], scores[1][0]
    confidence = max(0.0, min(1.0, (best - second) * 5 + best * 0.5))
    return scores[0][1], round(confidence, 2)


# ---------- analiza pliku (wymaga librosa) ----------


def analyze_file(path: str) -> dict:
    """Analizuje plik audio (MP3, WAV, FLAC, OGG). Zwraca czas, BPM, energię i tonację."""
    import librosa  # noqa: PLC0415

    duration = float(librosa.get_duration(path=path))
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError("Nagranie jest puste albo uszkodzone.")
    window = min(duration, MAX_ANALYZED_SECONDS)
    offset = max(0.0, (duration - window) / 2)  # środek utworu: bez ciszy na początku i wyciszenia na końcu
    y, sr = librosa.load(path, sr=SAMPLE_RATE, mono=True, offset=offset, duration=window)
    if y.size < sr * 2 or not np.any(np.abs(y) > 1e-4):
        raise ValueError("Nagranie jest za krótkie albo zbyt ciche do analizy.")

    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    raw_bpm = float(np.atleast_1d(librosa.feature.tempo(onset_envelope=onset_env, sr=sr, aggregate=np.median))[0])
    _, beat_times = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr, start_bpm=raw_bpm, units="time")
    bpm = fold_tempo(refine_tempo(beat_times, raw_bpm))
    onsets = librosa.onset.onset_detect(onset_envelope=onset_env, sr=sr, units="time")

    rms = librosa.feature.rms(y=y)[0]
    loudness = float(np.mean(librosa.amplitude_to_db(np.maximum(rms, 1e-6), ref=1.0)))
    brightness = float(np.mean(librosa.feature.spectral_centroid(y=y, sr=sr)[0]))
    energy = energy_score(loudness, brightness, len(onsets) / (len(y) / sr), bpm)

    chroma = librosa.feature.chroma_stft(y=y, sr=sr)
    key, key_confidence = estimate_key(np.mean(chroma, axis=1))

    return {
        "duration": round(duration, 2),
        "bpm": round(bpm, 1),
        "energy": energy,
        "key": key,
        "key_confidence": key_confidence,
        "analyzed_seconds": round(window, 1),
    }
