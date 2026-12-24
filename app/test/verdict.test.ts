import { expect, test } from 'vitest'
import type { RunResult } from '../src/run'
import { rhythmVerdict, spectrumVerdict } from '../src/verdict'

function result(receiver: 'uneven' | 'flat', bump: number, score = 0, freq = 0.1): RunResult {
  return {
    settings: { seed: 1, signal: true, snrDb: -13, receiver },
    n: 1024,
    trueRate: null,
    terrain: new Float32Array(),
    average: new Float32Array(),
    bump,
    rhythm: { score, freq, lag: 0, ridge: new Float32Array() },
  }
}

test('spectrum verdict', () => {
  const unsure = "Can't tell. This receiver makes bumps of its own."
  expect(spectrumVerdict(result('uneven', 50))).toBe(unsure)
  expect(spectrumVerdict(result('uneven', 1))).toBe(unsure)
  expect(spectrumVerdict(result('flat', 8.1))).toBe("Signal visible. A flat receiver doesn't make this bump.")
  expect(spectrumVerdict(result('flat', 8))).toBe('Nothing visible.')
})

test('rhythm verdict', () => {
  expect(rhythmVerdict(result('flat', 1, 2.01, 0.5312))).toBe('Rhythm found at 0.4688 cycles per sample.')
  expect(rhythmVerdict(result('flat', 1, 2))).toBe('No rhythm found.')
})
