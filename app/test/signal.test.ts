import { expect, test } from 'vitest'
import { Rng } from '../src/dsp/rng'
import { qpsk } from '../src/dsp/signal'
import { simulate, type Settings } from '../src/run'

test('qpsk has unit power', () => {
  const n = 2 ** 14
  const { x } = qpsk(n, new Rng(1))
  let power = 0
  for (let i = 0; i < n; i++) power += x.re[i] ** 2 + x.im[i] ** 2
  expect(Math.abs(power / n - 1)).toBeLessThan(1e-9)
})

test('qpsk rate is in range and varies', () => {
  const rates = Array.from({ length: 20 }, (_, seed) => qpsk(2 ** 12, new Rng(seed)).rate)
  for (const rate of rates) {
    expect(rate).toBeGreaterThan(1 / 2.25 - 1e-3)
    expect(rate).toBeLessThan(1 / 2.05 + 1e-3)
  }
  expect(new Set(rates).size).toBeGreaterThan(10)
})

test('a setting change keeps the noise', () => {
  const base: Settings = { seed: 5, signal: false, snrDb: -200, receiver: 'flat' }
  const off = simulate(base, 2 ** 14).terrain
  const on = simulate({ ...base, signal: true }, 2 ** 14).terrain
  expect(off.length).toBe(64 * 256)
  expect(off.every((v, i) => Math.abs(v - on[i]) < 1e-6)).toBe(true)
})

test('the uneven receiver changes the average spectrum but not the overall level', () => {
  const base: Settings = { seed: 5, signal: false, snrDb: -13, receiver: 'flat' }
  const flat = simulate(base, 2 ** 16)
  const uneven = simulate({ ...base, receiver: 'uneven' }, 2 ** 16)
  expect(uneven.bump).toBeGreaterThan(flat.bump + 4)
  const mean = uneven.average.reduce((a, b) => a + b) / uneven.average.length
  expect(mean).toBeCloseTo(1, 5)
})
