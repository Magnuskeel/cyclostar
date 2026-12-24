import { DETECTED } from './dsp/detect'
import type { RunResult } from './run'

/** Above this, a bump is too large to be noise in a flat receiver. */
const VISIBLE = 8

export function spectrumVerdict(r: RunResult): string {
  if (r.settings.receiver === 'uneven') return "Can't tell. This receiver makes bumps of its own."
  return r.bump > VISIBLE ? "Signal visible. A flat receiver doesn't make this bump." : 'Nothing visible.'
}

export function rhythmVerdict(r: RunResult): string {
  if (r.rhythm.score <= DETECTED) return 'No rhythm found.'
  const rate = Math.min(r.rhythm.freq, 1 - r.rhythm.freq)
  return `Rhythm found at ${rate.toFixed(4)} cycles per sample.`
}
