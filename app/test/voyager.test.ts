import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { analyse, parseRecording, voyagerVerdict, type VoyagerResult } from '../src/voyager'
import expected from './fixtures/voyager.json'

const file = readFileSync(new URL('../public/voyager1_sideband.c64', import.meta.url))
const recording = parseRecording(new Uint8Array(file).buffer)

test('the untouched recording matches Python, at 320 symbols per second', () => {
  const r = analyse(recording, { seed: 1, noise: 0 })
  expect(r.rhythm.score).toBeCloseTo(expected.score, 4)
  expect(r.rhythm.lag).toBe(expected.lag)
  expect(r.squaring).toBeCloseTo(expected.squaring, 3)
  expect(Math.min(r.rhythm.freq, 1 - r.rhythm.freq) * r.sampleRate).toBeCloseTo(320, 1)
})

test('noise hides it: found at 2 times the power, lost at 16', () => {
  let weak = 0
  let lost = 0
  for (let seed = 0; seed < 20; seed++) {
    if (analyse(recording, { seed, noise: 2 }).rhythm.score > 2) weak++
    if (analyse(recording, { seed, noise: 16 }).rhythm.score > 2) lost++
  }
  expect(weak).toBe(20)
  expect(lost).toBeLessThanOrEqual(3)
})

test('the terrain slides over the whole recording', () => {
  const r = analyse(recording, { seed: 1, noise: 0 })
  expect(r.average.length).toBe(64)
  expect(r.terrain.length).toBe((14848 / 64 - 7) * 64)
  // Voyager's signal is the hump in the middle.
  expect(r.average[32]).toBeGreaterThan(2 * r.average[1])
})

test('a file of the wrong size is refused', () => {
  expect(() => parseRecording(new ArrayBuffer(16))).toThrow('recording')
})

test('verdicts', () => {
  const at = (score: number, perSecond: number, noise: number) =>
    voyagerVerdict({
      settings: { seed: 1, noise },
      sampleRate: 1000,
      rhythm: { score, freq: 1 - perSecond / 1000 },
    } as VoyagerResult)
  expect(at(9, 320.02, 0)).toBe('Rhythm found: 320.0 symbols per second. That is the real rate Voyager 1 was using.')
  expect(at(2, 320, 5)).toBe('No rhythm found. The added noise hides it.')
  expect(at(3, 150, 5)).toBe('False alarm at 150.0 per second. The real rate is 320.')
})
