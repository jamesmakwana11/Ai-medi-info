export interface PulseSample {
  t: number; // ms timestamp
  value: number; // average red-channel brightness (0-255)
}

export interface PulseResult {
  bpm: number;
  hrvRmssd: number;
  stressScore: number; // 0-100, higher = calmer (HRV-based, not clinical)
  confidence: "low" | "medium" | "high";
}

const MIN_PEAK_GAP_MS = 300; // caps detection at 200 bpm
const MAX_PEAK_GAP_MS = 2000; // floor at 30 bpm

/** Simple moving-average smoothing. */
function movingAverage(values: number[], windowSize: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - windowSize + 1);
    const slice = values.slice(start, i + 1);
    out.push(slice.reduce((a, b) => a + b, 0) / slice.length);
  }
  return out;
}

/**
 * Detects heartbeats from a series of camera-brightness samples and derives
 * BPM + a simple HRV-based calm score. Returns null if there isn't enough
 * usable signal yet (e.g. finger not covering the lens properly).
 */
export function detectPulse(samples: PulseSample[]): PulseResult | null {
  if (samples.length < 20) return null;

  const values = samples.map((s) => s.value);
  const times = samples.map((s) => s.t);

  // Detrend: remove slow drift (finger pressure / ambient light changes) by
  // subtracting a slow moving average, then smooth out high-frequency noise.
  const slowTrend = movingAverage(values, Math.min(15, Math.floor(values.length / 2)));
  const detrended = values.map((v, i) => v - slowTrend[i]);
  const smoothed = movingAverage(detrended, 3);

  // Peak detection: local maxima above a small positive threshold, with a
  // minimum spacing to avoid double-counting noise as separate beats.
  const std = Math.sqrt(smoothed.reduce((a, v) => a + v * v, 0) / smoothed.length);
  const threshold = std * 0.4;

  const peakTimes: number[] = [];
  let lastPeakTime = -Infinity;
  for (let i = 1; i < smoothed.length - 1; i++) {
    const v = smoothed[i];
    if (v > threshold && v >= smoothed[i - 1] && v >= smoothed[i + 1]) {
      if (times[i] - lastPeakTime >= MIN_PEAK_GAP_MS) {
        peakTimes.push(times[i]);
        lastPeakTime = times[i];
      }
    }
  }

  if (peakTimes.length < 4) return null;

  const intervals: number[] = [];
  for (let i = 1; i < peakTimes.length; i++) {
    const gap = peakTimes[i] - peakTimes[i - 1];
    if (gap >= MIN_PEAK_GAP_MS && gap <= MAX_PEAK_GAP_MS) intervals.push(gap);
  }

  if (intervals.length < 3) return null;

  const meanInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const bpm = Math.round(60000 / meanInterval);
  if (bpm < 35 || bpm > 200) return null;

  // HRV: RMSSD of successive beat-to-beat interval differences.
  let sumSquaredDiffs = 0;
  for (let i = 1; i < intervals.length; i++) {
    const diff = intervals[i] - intervals[i - 1];
    sumSquaredDiffs += diff * diff;
  }
  const hrvRmssd = intervals.length > 1 ? Math.sqrt(sumSquaredDiffs / (intervals.length - 1)) : 0;

  // Rough, non-clinical mapping of RMSSD to a 0-100 "calm score". Typical
  // resting RMSSD ranges roughly 10-80ms across the population.
  const stressScore = Math.round(Math.max(0, Math.min(100, ((hrvRmssd - 10) / (80 - 10)) * 100)));

  const intervalVariance =
    intervals.reduce((a, v) => a + Math.pow(v - meanInterval, 2), 0) / intervals.length;
  const intervalStdDev = Math.sqrt(intervalVariance);
  const relativeNoise = intervalStdDev / meanInterval;

  let confidence: PulseResult["confidence"] = "low";
  if (peakTimes.length >= 15 && relativeNoise < 0.12) confidence = "high";
  else if (peakTimes.length >= 8 && relativeNoise < 0.25) confidence = "medium";

  return { bpm, hrvRmssd: Math.round(hrvRmssd), stressScore, confidence };
}
