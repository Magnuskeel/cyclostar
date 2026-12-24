import { expect, test } from 'vitest'
import { rhythm } from '../src/dsp/detect'
import fixture from './fixtures/rhythm.json'

const fold = (f: number) => Math.min(f, 1 - f)
const samples = (c: (typeof fixture.cases)[number]) => ({
  re: Float64Array.from(c.re),
  im: Float64Array.from(c.im),
})

for (const c of fixture.cases) {
  test(`matches Python: ${c.name}`, () => {
    const r = rhythm(samples(c))
    expect(r.score).toBeCloseTo(c.score, 6)
    expect(r.lag).toBe(c.lag)
    expect(fold(r.freq)).toBeCloseTo(fold(c.freq), 9)
  })
}

test('ridge peak is at the detected frequency', () => {
  const r = rhythm(samples(fixture.cases[1]))
  expect(r.ridge.length).toBe(1024)
  const peak = r.ridge.indexOf(Math.max(...r.ridge))
  const column = ((fold(r.freq) - 0.02) / 0.48) * 1024
  expect(Math.abs(peak + 0.5 - column)).toBeLessThanOrEqual(1)
})
