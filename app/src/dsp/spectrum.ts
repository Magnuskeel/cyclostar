import { cx, fft, ifft, type Cx } from './fft'
import type { Rng } from './rng'

export const BINS = 256
const MAX_ROWS = 256
const BUMP_BINS = 16
const RIPPLE = 0.1

/** Pass x through a receiver whose gain varies smoothly with frequency. */
export function unevenReceiver(x: Cx, rng: Rng): void {
  const n = x.re.length
  const cycles = rng.uniform(0.5, 3)
  const phase = rng.uniform()
  fft(x)
  for (let k = 0; k < n; k++) {
    const f = (k < n / 2 ? k : k - n) / n
    const gain = Math.sqrt(1 + RIPPLE * Math.cos(2 * Math.PI * (f * cycles + phase)))
    x.re[k] *= gain
    x.im[k] *= gain
  }
  ifft(x)
}

/** Add the power spectrum of size samples starting at from into out, lowest frequency first. */
function addSpectrum(x: Cx, from: number, size: number, out: Float64Array, at: number, work: Cx): void {
  work.re.set(x.re.subarray(from, from + size))
  work.im.set(x.im.subarray(from, from + size))
  fft(work)
  for (let k = 0; k < size; k++) {
    out[at + ((k + size / 2) % size)] += work.re[k] ** 2 + work.im[k] ** 2
  }
}

/** Rows of averaged spectra over time, and the average of all rows. 1 means average power. */
export function terrain(x: Cx): { terrain: Float32Array; average: Float32Array } {
  const spectra = x.re.length / BINS
  const rows = Math.min(MAX_ROWS, spectra)
  const sums = new Float64Array(rows * BINS)
  const work = cx(BINS)
  for (let s = 0; s < spectra; s++) {
    addSpectrum(x, s * BINS, BINS, sums, Math.floor((s * rows) / spectra) * BINS, work)
  }
  const mean = sums.reduce((a, b) => a + b) / sums.length
  const average = new Float64Array(BINS)
  sums.forEach((v, i) => (average[i % BINS] += v / mean / rows))
  return { terrain: Float32Array.from(sums, (v) => v / mean), average: Float32Array.from(average) }
}

/** Like terrain(), for short recordings: each row averages the next `depth` spectra, so rows overlap. */
export function slidingTerrain(x: Cx, bins: number, depth: number): { terrain: Float32Array; average: Float32Array } {
  const spectra = Math.floor(x.re.length / bins)
  const rows = spectra - depth + 1
  const each = new Float64Array(spectra * bins)
  const work = cx(bins)
  for (let s = 0; s < spectra; s++) addSpectrum(x, s * bins, bins, each, s * bins, work)
  const mean = each.reduce((a, b) => a + b) / each.length
  const average = new Float32Array(bins)
  each.forEach((v, i) => (average[i % bins] += v / mean / spectra))
  const sliding = new Float32Array(rows * bins)
  for (let i = 0; i < sliding.length; i++) {
    for (let d = 0; d < depth; d++) sliding[i] += each[i + d * bins] / mean / depth
  }
  return { terrain: sliding, average }
}

/** Highest minus lowest part of the averaged spectrum, in units of the expected noise scatter. */
export function bump(x: Cx): number {
  const spectra = x.re.length / BUMP_BINS
  const sums = new Float64Array(BUMP_BINS)
  const work = cx(BUMP_BINS)
  for (let s = 0; s < spectra; s++) addSpectrum(x, s * BUMP_BINS, BUMP_BINS, sums, 0, work)
  const mean = sums.reduce((a, b) => a + b) / BUMP_BINS
  return ((Math.max(...sums) - Math.min(...sums)) / mean) * Math.sqrt(spectra)
}
