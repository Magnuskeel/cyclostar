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
export function normalise(x: Cx): void {
  const n = x.re.length
  let power = 0
  for (let i = 0; i < n; i++) power += x.re[i] ** 2 + x.im[i] ** 2
  const scale = Math.sqrt(n / power)
  for (let i = 0; i < n; i++) {
    x.re[i] *= scale
    x.im[i] *= scale
  }
}

export const SIGNAL_TYPES = ['bpsk', 'qpsk', '16qam', 'msk'] as const
export type SignalType = (typeof SIGNAL_TYPES)[number]

export interface Signal {
  x: Cx
  /** Symbols per sample. */
  rate: number
}

/** A unit-power signal with a random symbol rate. */
export function makeSignal(type: SignalType, n: number, rng: Rng): Signal {
  switch (type) {
    case 'bpsk':
      return shaped(n, rng, (r) => [r.int(2) * 2 - 1, 0])
    case 'qpsk':
      return qpsk(n, rng)
    case '16qam':
      return shaped(n, rng, (r) => [r.int(4) * 2 - 3, r.int(4) * 2 - 3])
    case 'msk':
      return msk(n, rng)
  }
}

export function qpsk(n: number, rng: Rng): Signal {
  return shaped(n, rng, (r) => [r.int(2) * 2 - 1, r.int(2) * 2 - 1])
}

/** Constant-envelope signal: the phase turns a quarter circle each way, one symbol at a time. */
function msk(n: number, rng: Rng): Signal {
  const rate = 1 / rng.uniform(2.05, 2.25)
  const start = rng.uniform()
  const x = cx(n)
  let symbol = -1
  let before = 0
  let step = 0
  for (let i = 0; i < n; i++) {
    const t = i * rate
    if (Math.floor(t) > symbol) {
      symbol = Math.floor(t)
      before += step
      step = rng.int(2) * 2 - 1
    }
    const a = (Math.PI / 2) * (before + step * (t - symbol)) + 2 * Math.PI * (CARRIER_OFFSET * i + start)
    x.re[i] = Math.cos(a)
    x.im[i] = Math.sin(a)
  }
  return { x, rate }
}

/**
 * Symbols with root-raised-cosine shaping.
 * Twice the needed length is made and half of it kept, so the signal does not repeat at the edges.
 */
function shaped(n: number, rng: Rng, symbol: (rng: Rng) => [number, number]): Signal {
  const long = 2 * n
  const symbolCount = Math.round(long / rng.uniform(2.05, 2.25))
  const symbols = cx(symbolCount)
  for (let i = 0; i < symbolCount; i++) {
    ;[symbols.re[i], symbols.im[i]] = symbol(rng)
  }
  const spectrum = dft(symbols)
  const wide = cx(long)
  for (let k = -n; k < n; k++) {
    const gain = pulse(k / symbolCount)
    if (gain === 0) continue
    const to = (k + long) % long
    const from = ((k % symbolCount) + symbolCount) % symbolCount
    wide.re[to] = spectrum.re[from] * gain
    wide.im[to] = spectrum.im[from] * gain
  }
  ifft(wide)
  const x = cx(n)
  const phase = rng.uniform()
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * (CARRIER_OFFSET * i + phase)
    const c = Math.cos(a)
    const s = Math.sin(a)
    x.re[i] = wide.re[i] * c - wide.im[i] * s
    x.im[i] = wide.re[i] * s + wide.im[i] * c
  }
  normalise(x)
  return { x, rate: symbolCount / long }
}
