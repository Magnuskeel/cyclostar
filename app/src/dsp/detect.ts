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
function searched(n: number): number {
  return Math.floor((n - 2 * Math.trunc(RIDGE_LOW * n)) / BLOCK) * BLOCK
}

/** Line strength at which a search over this many samples counts as a detection. */
export function strengthNeeded(samples: number): number {
  return Math.log(searched(2 * samples)) + (DETECTED + Math.log10(3)) * Math.LN10
}

/** Same steps as line_stat() in hidden_rhythm.py, which is the reference. */
function strongestLine(y: Cx): Line {
  const n = y.re.length
  fft(y)
  const first = Math.trunc(RIDGE_LOW * n)
  const count = searched(n)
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
 * The transform is twice the data length, so a tone between two bins is not weakened.
 */
export function rhythm(x: Cx): Rhythm {
  const n = x.re.length
  let best: Line | null = null
  let bestLag: Lag = 0
  for (const lag of [0, 1, 2] as const) {
    const y = cx(2 * n)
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
    ridge: foldedRidge(best!, 2 * n),
  }
}
