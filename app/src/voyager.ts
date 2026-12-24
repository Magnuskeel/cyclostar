import { DETECTED, rhythm, squaring, type Rhythm } from './dsp/detect'
import { cx, dft, type Cx } from './dsp/fft'
import { normalise } from './dsp/signal'
import { slidingTerrain } from './dsp/spectrum'
import { stream } from './run'

export interface VoyagerSettings {
  seed: number
  /** Simulated noise added to the recording, as a multiple of the recording's own power. */
  noise: number
}

export interface VoyagerResult {
  settings: VoyagerSettings
  n: number
  /** Samples per second after trimming. */
  sampleRate: number
  terrain: Float32Array
  average: Float32Array
  rhythm: Rhythm
  squaring: number
}

/** Voyager 1 was sending 320 symbols per second. */
export const REAL_RATE = 320

const FILE_SAMPLES = 37786
/** Frequency bins kept: the flat part of the band. The file's empty edges would fool the detectors. */
const KEPT = 14848
/**
 * The telescope's sample rate, reduced 35 and then 50 times. The file repeats the 512-sample overlap in every
 * block of 516,608 raw samples, which stretches time slightly, so the true rate is higher by that ratio.
 */
const FILE_RATE = (2_929_687.5 / 35 / 50) * (516_608 / 516_096)
export const SAMPLE_RATE = (FILE_RATE * KEPT) / FILE_SAMPLES

/** Read the file (pairs of 32-bit floats) and keep its useful band, at unit power. */
export function parseRecording(buffer: ArrayBuffer): Cx {
  if (buffer.byteLength !== FILE_SAMPLES * 8) throw new Error('This is not the expected Voyager 1 recording.')
  const view = new DataView(buffer)
  const x = cx(FILE_SAMPLES)
  for (let i = 0; i < FILE_SAMPLES; i++) {
    x.re[i] = view.getFloat32(8 * i, true)
    x.im[i] = view.getFloat32(8 * i + 4, true)
  }
  const spectrum = dft(x)
  // The inverse transform is the forward one with real and imaginary parts swapped, before and after.
  const kept = cx(KEPT)
  for (let k = -KEPT / 2; k < KEPT / 2; k++) {
    const from = (k + FILE_SAMPLES) % FILE_SAMPLES
    const to = (k + KEPT) % KEPT
    kept.re[to] = spectrum.im[from]
    kept.im[to] = spectrum.re[from]
  }
  const swapped = dft(kept)
  const out = { re: swapped.im, im: swapped.re }
  normalise(out)
  return out
}

export function analyse(recording: Cx, settings: VoyagerSettings): VoyagerResult {
  const x = { re: recording.re.slice(), im: recording.im.slice() }
  const rng = stream(settings.seed, 5)
  const amplitude = Math.sqrt(settings.noise / 2)
  for (let i = 0; i < x.re.length; i++) {
    x.re[i] += amplitude * rng.normal()
    x.im[i] += amplitude * rng.normal()
  }
  return {
    settings,
    n: x.re.length,
    sampleRate: SAMPLE_RATE,
    ...slidingTerrain(x, 64, 8),
    rhythm: rhythm(x),
    squaring: squaring(x),
  }
}

export function voyagerVerdict(r: VoyagerResult): string {
  const hidden = r.settings.noise > 0 ? ' The added noise hides it.' : ''
  if (r.rhythm.score <= DETECTED) return `No rhythm found.${hidden}`
  const rate = Math.min(r.rhythm.freq, 1 - r.rhythm.freq) * r.sampleRate
  return Math.abs(rate - REAL_RATE) < 0.5
    ? `Rhythm found: ${rate.toFixed(1)} symbols per second. That is the real rate Voyager 1 was using.`
    : `False alarm at ${rate.toFixed(1)} per second. The real rate is ${REAL_RATE}.`
}
