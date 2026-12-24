import { rhythm, type Rhythm } from './dsp/detect'
import { cx } from './dsp/fft'
import { Rng } from './dsp/rng'
import { qpsk } from './dsp/signal'
import { bump, terrain, unevenReceiver } from './dsp/spectrum'

export interface Settings {
  seed: number
  signal: boolean
  /** Signal power over noise power in the channel, in dB. */
  snrDb: number
  receiver: 'uneven' | 'flat'
}

export interface RunResult {
  settings: Settings
  n: number
  /** Cycles per sample; null when there is no signal. The detector never sees it. */
  trueRate: number | null
  terrain: Float32Array
  average: Float32Array
  bump: number
  rhythm: Rhythm
}

export const SAMPLES = 2 ** 20

/** Separate random streams, so changing one setting leaves the others' numbers alone. */
export function stream(seed: number, tag: number): Rng {
  return new Rng(Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(tag, 0x85ebca6b))
}

export function simulate(settings: Settings, n = SAMPLES): RunResult {
  const noise = stream(settings.seed, 1)
  const x = cx(n)
  for (let i = 0; i < n; i++) {
    x.re[i] = noise.normal() * Math.SQRT1_2
    x.im[i] = noise.normal() * Math.SQRT1_2
  }
  let trueRate: number | null = null
  if (settings.signal) {
    const signal = qpsk(n, stream(settings.seed, 2))
    const amplitude = 10 ** (settings.snrDb / 20)
    for (let i = 0; i < n; i++) {
      x.re[i] += signal.x.re[i] * amplitude
      x.im[i] += signal.x.im[i] * amplitude
    }
    trueRate = signal.rate
  }
  if (settings.receiver === 'uneven') unevenReceiver(x, stream(settings.seed, 3))
  return { settings, n, trueRate, ...terrain(x), bump: bump(x), rhythm: rhythm(x) }
}
