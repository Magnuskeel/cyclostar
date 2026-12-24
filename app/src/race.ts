import { DETECTED, plainPower, rhythm, squaring } from './dsp/detect'
import { cx, type Cx } from './dsp/fft'
import { makeSignal, type SignalType } from './dsp/signal'
import { stream } from './run'

export const LANES = ['plain', 'rhythm', 'squaring'] as const
export type Lane = (typeof LANES)[number]

export interface RaceSettings {
  seed: number
  signal: boolean
  /** Signal power over noise power in the channel, in dB. */
  snrDb: number
  type: SignalType
  /** How far off the receiver's level may be, as a fraction. The real error is drawn at random from this. */
  steadiness: number
  /** The race ends at 2^size samples. */
  size: number
}

/** Each detector's score on the first `samples` samples. Above 2 is a detection. */
export type RacePoint = { samples: number } & Record<Lane, number>

export interface RaceResult {
  settings: RaceSettings
  points: RacePoint[]
}

/** The shortest length tested. The detectors' false-alarm rates were checked from here up. */
export const START_SIZE = 14

function first(x: Cx, n: number): Cx {
  return { re: x.re.subarray(0, n), im: x.im.subarray(0, n) }
}

/** Run every detector on the same samples, doubling the length each time. */
export function simulateRace(settings: RaceSettings, onPoint: (p: RacePoint) => void = () => {}): RaceResult {
  const n = 2 ** settings.size
  const noise = stream(settings.seed, 1)
  const level = Math.sqrt(Math.max(0, 1 + settings.steadiness * stream(settings.seed, 4).normal()))
  const x = cx(n)
  for (let i = 0; i < n; i++) {
    x.re[i] = noise.normal() * Math.SQRT1_2 * level
    x.im[i] = noise.normal() * Math.SQRT1_2 * level
  }
  if (settings.signal) {
    const signal = makeSignal(settings.type, n, stream(settings.seed, 2)).x
    const amplitude = 10 ** (settings.snrDb / 20) * level
    for (let i = 0; i < n; i++) {
      x.re[i] += signal.re[i] * amplitude
      x.im[i] += signal.im[i] * amplitude
    }
  }
  const points: RacePoint[] = []
  for (let size = START_SIZE; size <= settings.size; size++) {
    const part = first(x, 2 ** size)
    const point = {
      samples: 2 ** size,
      plain: plainPower(part, settings.steadiness),
      rhythm: rhythm(part).score,
      squaring: squaring(part),
    }
    points.push(point)
    onPoint(point)
  }
  return { settings, points }
}

/** The length from which a detector stays above its line until the end, or null. */
export function foundFrom(points: RacePoint[], lane: Lane): number | null {
  let from: number | null = null
  for (const p of points) {
    if (p[lane] <= DETECTED) from = null
    else from ??= p.samples
  }
  return from
}
