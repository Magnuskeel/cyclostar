import { expect, test } from 'vitest'
import { plainPower, squaring, tailScore } from '../src/dsp/detect'
import { cx } from '../src/dsp/fft'
import { Rng } from '../src/dsp/rng'
import { makeSignal, SIGNAL_TYPES } from '../src/dsp/signal'
import { foundFrom, simulateRace, type RacePoint, type RaceSettings } from '../src/race'

const base: RaceSettings = { seed: 3, signal: true, snrDb: -8, type: 'bpsk', steadiness: 0, size: 16 }

test('tailScore is -log10 of the upper normal tail', () => {
  // scipy.stats.norm.logsf(z) / -ln(10)
  expect(tailScore(0)).toBeCloseTo(0.30103, 5)
  expect(tailScore(2.3263479)).toBeCloseTo(2, 5)
  expect(tailScore(10)).toBeCloseTo(23.11805, 4)
  expect(tailScore(-3)).toBeCloseTo(0.000587, 5)
  expect(tailScore(100)).toBeCloseTo(2173.87154, 3)
})

test('every signal type has unit power and a rate in range', () => {
  for (const type of SIGNAL_TYPES) {
    const n = 2 ** 14
    const { x, rate } = makeSignal(type, n, new Rng(2))
    let power = 0
    for (let i = 0; i < n; i++) power += x.re[i] ** 2 + x.im[i] ** 2
    expect(power / n).toBeCloseTo(1, 9)
    expect(rate).toBeGreaterThan(0.44)
    expect(rate).toBeLessThan(0.49)
  }
})

test('plain power allows for an uncertain receiver level', () => {
  const n = 10_000
  const x = cx(n)
  x.re.fill(Math.sqrt(1.05))
  expect(plainPower(x, 0)).toBeCloseTo(tailScore(5), 6)
  expect(plainPower(x, 0.01)).toBeCloseTo(tailScore(0.05 / Math.hypot(0.01, 0.01)), 6)
})

test('squaring finds BPSK but not QPSK', () => {
  const n = 2 ** 14
  expect(squaring(makeSignal('bpsk', n, new Rng(1)).x)).toBeGreaterThan(100)
  const noisy = makeSignal('qpsk', n, new Rng(1)).x
  const rng = new Rng(9)
  for (let i = 0; i < n; i++) {
    noisy.re[i] += rng.normal() * 2
    noisy.im[i] += rng.normal() * 2
  }
  expect(squaring(noisy)).toBeLessThan(2)
})

test('a race reports each doubling of the data, in order', () => {
  const seen: RacePoint[] = []
  const r = simulateRace(base, (p) => seen.push(p))
  expect(r.points.map((p) => p.samples)).toEqual([2 ** 14, 2 ** 15, 2 ** 16])
  expect(seen).toEqual(r.points)
})

test('a longer race starts with the same noise', () => {
  const quiet = { ...base, signal: false }
  const short = simulateRace(quiet)
  const long = simulateRace({ ...quiet, size: 18 })
  expect(long.points.slice(0, 3)).toEqual(short.points)
})

test('found means above the line from some length to the end', () => {
  const points = [1, 3, 1, 3, 4].map((s, i) => ({ samples: i, plain: s, rhythm: 0, squaring: 5 }))
  expect(foundFrom(points, 'plain')).toBe(3)
  expect(foundFrom(points, 'rhythm')).toBeNull()
  expect(foundFrom(points, 'squaring')).toBe(0)
})
