import { expect, test } from 'vitest'
import { Rng } from '../src/dsp/rng'

test('same seed, same numbers', () => {
  expect(new Rng(7).normal()).toBe(new Rng(7).normal())
  expect(new Rng(7).normal()).not.toBe(new Rng(8).normal())
})

test('normal has mean 0 and variance 1', () => {
  const rng = new Rng(3)
  const n = 100_000
  let sum = 0
  let squares = 0
  for (let i = 0; i < n; i++) {
    const v = rng.normal()
    sum += v
    squares += v * v
  }
  expect(Math.abs(sum / n)).toBeLessThan(0.02)
  expect(Math.abs(squares / n - 1)).toBeLessThan(0.03)
})
