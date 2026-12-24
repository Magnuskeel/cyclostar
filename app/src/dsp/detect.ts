import { cx, fft, type Cx } from './fft'

export type Lag = 0 | 1 | 2

export interface Rhythm {
  /** -log10 of the chance that noise alone gives a line this strong anywhere in the search. */
  score: number
  /** Cycles per sample, 0 to 1. */
  freq: number
  lag: Lag
  /** Strongest line in each of RIDGE_COLUMNS steps of folded frequency, for the winning lag. */
  ridge: Float32Array
}

export const RIDGE_COLUMNS = 1024
export const RIDGE_LOW = 0.02
export const RIDGE_HIGH = 0.5
/** Above this, a line counts as found: a 1% false-alarm chance per search. */
export const DETECTED = 2

const BLOCK = 2048

interface Line {
  score: number
  freq: number
  strength: Float64Array
  first: number
}

/** How many bins of an n-point transform are searched: whole blocks between the two edges. */
function searched(n: number, low = RIDGE_LOW): number {
  return Math.floor((n - 2 * Math.trunc(low * n)) / BLOCK) * BLOCK
}

/** A power of two, at least twice the data length, so a tone between two bins is not weakened. */
function transformSize(samples: number): number {
  return 2 ** Math.ceil(Math.log2(2 * samples))
}

/** Line strength at which a search over this many samples counts as a detection. */
export function strengthNeeded(samples: number): number {
  return Math.log(searched(transformSize(samples))) + (DETECTED + Math.log10(3)) * Math.LN10
}

/** Same steps as line_stat() in hidden_rhythm.py, which is the reference. */
function strongestLine(y: Cx, low = RIDGE_LOW): Line {
  const n = y.re.length
  fft(y)
  const first = Math.trunc(low * n)
  const count = searched(n, low)
  const strength = new Float64Array(count)
  const block = new Float64Array(BLOCK)
  let best = 0
  for (let start = 0; start < count; start += BLOCK) {
    for (let i = 0; i < BLOCK; i++) {
      const j = first + start + i
      block[i] = strength[start + i] = y.re[j] * y.re[j] + y.im[j] * y.im[j]
    }
    block.sort()
    const background = (block[BLOCK / 2 - 1] + block[BLOCK / 2]) / 2 / Math.LN2
    for (let i = start; i < start + BLOCK; i++) {
      strength[i] /= background
      if (strength[i] > strength[best]) best = i
    }
  }
  const score = (strength[best] - Math.log(count)) / Math.LN10
  return { score, freq: (best + first) / n, strength, first }
}

function foldedRidge(line: Line, n: number): Float32Array {
  const ridge = new Float32Array(RIDGE_COLUMNS)
  for (let i = 0; i < line.strength.length; i++) {
    const f = (i + line.first) / n
    const folded = Math.min(f, 1 - f)
    const position = ((folded - RIDGE_LOW) / (RIDGE_HIGH - RIDGE_LOW)) * RIDGE_COLUMNS
    const column = Math.max(0, Math.min(RIDGE_COLUMNS - 1, Math.floor(position)))
    if (line.strength[i] > ridge[column]) ridge[column] = line.strength[i]
  }
  return ridge
}

/**
 * Look for a symbol rate: a spectral line in x(t) times the conjugate of x(t - lag).
 */
export function rhythm(x: Cx): Rhythm {
  const n = x.re.length
  const size = transformSize(n)
  let best: Line | null = null
  let bestLag: Lag = 0
  for (const lag of [0, 1, 2] as const) {
    const y = cx(size)
    for (let i = 0; i < n - lag; i++) {
      const j = i + lag
      y.re[i] = x.re[j] * x.re[i] + x.im[j] * x.im[i]
      y.im[i] = x.im[j] * x.re[i] - x.re[j] * x.im[i]
    }
    const line = strongestLine(y)
    if (!best || line.score > best.score) {
      best = line
      bestLag = lag
    }
  }
  return {
    score: best!.score - Math.log10(3),
    freq: best!.freq,
    lag: bestLag,
    ridge: foldedRidge(best!, size),
  }
}

/** Squaring detector: the square of a two-phase signal has a line at twice its carrier. Returns the score. */
export function squaring(x: Cx): number {
  const n = x.re.length
  const y = cx(transformSize(n))
  for (let i = 0; i < n; i++) {
    y.re[i] = x.re[i] * x.re[i] - x.im[i] * x.im[i]
    y.im[i] = 2 * x.re[i] * x.im[i]
  }
  return strongestLine(y, 0).score
}

/** -log10 of the chance that a standard normal value exceeds z. Works far beyond where the chance underflows. */
export function tailScore(z: number): number {
  const a = Math.abs(z) / Math.SQRT2
  // erfc by the Chebyshev fit in Numerical Recipes, kept as a logarithm; relative error below 1.2e-7.
  const t = 1 / (1 + a / 2)
  const fit = [
    -1.26551223, 1.00002368, 0.37409196, 0.09678418, -0.18628806, 0.27886807, -1.13520398, 1.48851587, -0.82215223,
    0.17087277,
  ].reduceRight((sum, c) => sum * t + c, 0)
  const logTail = Math.log(t / 2) - a * a + fit
  return -(z >= 0 ? logTail : Math.log1p(-Math.exp(logTail))) / Math.LN10
}

/**
 * Total power against the known noise level of 1. steadiness is how far off that level may be,
 * as a fraction: a detector can't call anything smaller than that a signal.
 */
export function plainPower(x: Cx, steadiness: number): number {
  const n = x.re.length
  let power = 0
  for (let i = 0; i < n; i++) power += x.re[i] ** 2 + x.im[i] ** 2
  return tailScore((power / n - 1) / Math.hypot(1 / Math.sqrt(n), steadiness))
}
