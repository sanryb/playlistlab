/**
 * Pomiar nagrania do przejść: gdzie naprawdę zaczyna się i kończy muzyka
 * (bez ciszy na początku i końcu pliku) oraz jak głośny jest utwór, żeby
 * wyrównać głośność między utworami.
 */
export type TrackLevels = {
  /** Pierwsza słyszalna sekunda. */
  start: number;
  /** Ostatnia słyszalna sekunda. */
  end: number;
  /** Mnożnik wyrównujący głośność (0,5–1,4). */
  gain: number;
};

const WINDOW = 0.05; // s
const SILENCE = Math.pow(10, -48 / 20); // RMS poniżej -48 dBFS = cisza
const TARGET_RMS = 0.12; // ok. -18 dBFS
export const GAIN_RANGE = [0.5, 1.4] as const;

/** Liczy poziomy z próbek (kanały mono/stereo). */
export function measureLevels(
  channels: Float32Array[],
  sampleRate: number,
): TrackLevels {
  const length = channels[0]?.length || 0;
  const size = Math.max(1, Math.round(sampleRate * WINDOW));
  let first = -1,
    last = -1,
    loudSum = 0,
    loudCount = 0;
  for (let w = 0, i = 0; i < length; w++, i += size) {
    let sum = 0;
    const stop = Math.min(length, i + size);
    for (const ch of channels)
      for (let j = i; j < stop; j++) sum += ch[j] * ch[j];
    const rms = Math.sqrt(sum / ((stop - i) * channels.length));
    if (rms >= SILENCE) {
      if (first < 0) first = w;
      last = w;
      loudSum += rms * rms;
      loudCount++;
    }
  }
  const duration = length / sampleRate;
  if (first < 0) return { start: 0, end: duration, gain: 1 };
  const rms = Math.sqrt(loudSum / loudCount);
  const gain = Math.min(GAIN_RANGE[1], Math.max(GAIN_RANGE[0], TARGET_RMS / rms));
  return {
    start: first * WINDOW,
    end: Math.min(duration, (last + 1) * WINDOW),
    gain: Math.round(gain * 100) / 100,
  };
}

/**
 * Krzywe głośności przejścia (equal power) i „wymiana basu”:
 * w pierwszej połowie przycina się bas kończącego utworu, a bas nowego
 * wchodzi dopiero w połowie — dwie stopy i dwa basy nie grają naraz.
 */
export function crossfadeCurves(points: number, gainOut = 1, gainIn = 1) {
  const out = new Float32Array(points),
    inn = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const x = i / (points - 1);
    out[i] = Math.cos((x * Math.PI) / 2) * gainOut;
    inn[i] = Math.sin((x * Math.PI) / 2) * gainIn;
  }
  return { out, in: inn };
}
export const BASS_CUT_DB = -20;
