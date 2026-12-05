"""Testy analizy nagrań.

Obliczenia na cechach (BPM, energia, tonacja) działają bez librosa.
Test na prawdziwym nagraniu wymaga: pip install -r requirements-audio.txt
"""

import numpy as np
import pytest

from app import analysis


def test_fold_tempo_fixes_half_and_double_time():
    assert analysis.fold_tempo(120) == 120
    assert analysis.fold_tempo(60) == 120
    assert analysis.fold_tempo(45) == 90
    assert analysis.fold_tempo(256) == 128
    assert analysis.fold_tempo(400) == 100
    for bad in (0, -5, float("nan"), float("inf")):
        with pytest.raises(ValueError):
            analysis.fold_tempo(bad)


def test_energy_score_is_bounded_and_ordered():
    calm = analysis.energy_score(loudness_db=-30, brightness_hz=900, onsets_per_second=0.8, bpm=72)
    mid = analysis.energy_score(loudness_db=-18, brightness_hz=2000, onsets_per_second=3, bpm=110)
    loud = analysis.energy_score(loudness_db=-8, brightness_hz=3500, onsets_per_second=6, bpm=175)
    assert 0 <= calm < mid < loud <= 100
    assert analysis.energy_score(-90, 0, 0, 0) == 0
    assert analysis.energy_score(0, 20_000, 50, 300) == 100


@pytest.mark.parametrize("tonic", range(12))
def test_estimate_key_recognizes_all_major_and_minor_keys(tonic):
    major = np.roll(analysis.MAJOR_PROFILE, tonic)
    minor = np.roll(analysis.MINOR_PROFILE, tonic)
    assert analysis.estimate_key(major)[0] == analysis.MAJOR_NAMES[tonic] + "-dur"
    assert analysis.estimate_key(minor)[0] == analysis.MINOR_NAMES[tonic] + "-moll"


def test_estimate_key_polish_names_and_confidence():
    c_major = np.zeros(12)
    c_major[[0, 4, 7]] = 1.0  # akord C-dur
    key, confidence = analysis.estimate_key(c_major)
    assert key == "C-dur" and 0 <= confidence <= 1
    assert analysis.estimate_key(np.roll(analysis.MINOR_PROFILE, 9))[0] == "a-moll"
    assert analysis.estimate_key(np.roll(analysis.MAJOR_PROFILE, 11))[0] == "H-dur"
    with pytest.raises(ValueError):
        analysis.estimate_key(np.zeros(12))
    with pytest.raises(ValueError):
        analysis.estimate_key(np.ones(7))


# ---------- prawdziwe nagranie (wymaga librosa i soundfile) ----------


def _click_track(path, bpm, seconds=30, sr=22_050, loud=True):
    sf = pytest.importorskip("soundfile")
    t = np.arange(int(seconds * sr)) / sr
    y = np.zeros_like(t)
    beat = 60.0 / bpm
    click = np.sin(2 * np.pi * 1000 * np.arange(int(0.03 * sr)) / sr) * np.hanning(int(0.03 * sr))
    for start in np.arange(0, seconds, beat):
        i = int(start * sr)
        y[i:i + len(click)] += click[: len(y) - i]
    tone = 0.25 * np.sin(2 * np.pi * 220 * t)  # A — tło dla tonacji
    y = (y * (0.9 if loud else 0.08)) + tone * (1 if loud else 0.1)
    sf.write(path, y.astype(np.float32), sr)


def test_analyze_click_track_detects_tempo(tmp_path):
    pytest.importorskip("librosa")
    path = tmp_path / "klik-120.wav"
    _click_track(path, 120)
    result = analysis.analyze_file(str(path))
    assert abs(result["bpm"] - 120) <= 2, result
    assert abs(result["duration"] - 30) < 0.1
    assert 0 <= result["energy"] <= 100
    assert result["key"].endswith(("-dur", "-moll"))


def test_loud_dense_track_has_more_energy_than_quiet_slow_one(tmp_path):
    pytest.importorskip("librosa")
    fast, slow = tmp_path / "fast.wav", tmp_path / "slow.wav"
    _click_track(fast, 150, loud=True)
    _click_track(slow, 80, loud=False)
    assert analysis.analyze_file(str(fast))["energy"] > analysis.analyze_file(str(slow))["energy"]


def test_silent_file_is_rejected(tmp_path):
    pytest.importorskip("librosa")
    sf = pytest.importorskip("soundfile")
    path = tmp_path / "cisza.wav"
    sf.write(path, np.zeros(22_050 * 5, dtype=np.float32), 22_050)
    with pytest.raises(ValueError):
        analysis.analyze_file(str(path))


def test_refine_tempo_removes_grid_error():
    # Uderzenia co 0,5 s (120 BPM) zaokrąglone do ramek 512 próbek, jak w librosa.
    frame = 512 / 22_050
    beats = np.round(np.arange(0, 30, 0.5) / frame) * frame
    assert abs(analysis.refine_tempo(beats, 117.45) - 120) < 0.5


def test_refine_tempo_ignores_missed_beats_and_keeps_rough_when_unsure():
    beats = list(np.arange(0, 20, 60 / 128))
    del beats[10]  # zgubione uderzenie
    assert abs(analysis.refine_tempo(beats, 123.0) - 128) < 0.5
    assert analysis.refine_tempo([0.0, 0.5, 1.0], 120.0) == 120.0  # za mało uderzeń
    # beat tracker złapał zupełnie inne tempo (100 zamiast 120) — zostaje wynik estymatora
    assert analysis.refine_tempo(np.arange(0, 30, 0.6), 120.0) == 120.0
