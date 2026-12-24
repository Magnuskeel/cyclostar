import { cx, dft, ifft, type Cx } from './fft'
import type { Rng } from './rng'

const ROLLOFF = 0.35
const CARRIER_OFFSET = 0.03

/** Root-raised-cosine amplitude; f is in symbol rates. */
function pulse(f: number): number {
  const a = Math.abs(f)
  const flatTo = (1 - ROLLOFF) / 2
  const zeroFrom = (1 + ROLLOFF) / 2
  if (a <= flatTo) return 1
  if (a >= zeroFrom) return 0
  return Math.cos((Math.PI / (2 * ROLLOFF)) * (a - flatTo))
}

/** Scale to an average power of 1. */
function normalise(x: Cx): void {
  const n = x.re.length
  let power = 0
  for (let i = 0; i < n; i++) power += x.re[i] ** 2 + x.im[i] ** 2
  const scale = Math.sqrt(n / power)
  for (let i = 0; i < n; i++) {
    x.re[i] *= scale
    x.im[i] *= scale
  }
}

/**
 * A QPSK signal of unit power with a random symbol rate (cycles per sample).
 * Twice the needed length is made and half of it kept, so the signal does not repeat at the edges.
 */
export function qpsk(n: number, rng: Rng): { x: Cx; rate: number } {
  const long = 2 * n
  const symbolCount = Math.round(long / rng.uniform(2.05, 2.25))
  const symbols = cx(symbolCount)
  for (let i = 0; i < symbolCount; i++) {
    symbols.re[i] = rng.int(2) ? Math.SQRT1_2 : -Math.SQRT1_2
    symbols.im[i] = rng.int(2) ? Math.SQRT1_2 : -Math.SQRT1_2
  }
  const spectrum = dft(symbols)
  const shaped = cx(long)
  for (let k = -n; k < n; k++) {
    const gain = pulse(k / symbolCount)
    if (gain === 0) continue
    const to = (k + long) % long
    const from = ((k % symbolCount) + symbolCount) % symbolCount
    shaped.re[to] = spectrum.re[from] * gain
    shaped.im[to] = spectrum.im[from] * gain
  }
  ifft(shaped)
  const x = cx(n)
  const phase = rng.uniform()
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * (CARRIER_OFFSET * i + phase)
    const c = Math.cos(a)
    const s = Math.sin(a)
    x.re[i] = shaped.re[i] * c - shaped.im[i] * s
    x.im[i] = shaped.re[i] * s + shaped.im[i] * c
  }
  normalise(x)
  return { x, rate: symbolCount / long }
}
