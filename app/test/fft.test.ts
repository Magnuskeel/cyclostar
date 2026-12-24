import { expect, test } from 'vitest'
import { cx, dft, fft, ifft, type Cx } from '../src/dsp/fft'
import { Rng } from '../src/dsp/rng'

function random(n: number): Cx {
  const rng = new Rng(1)
  const x = cx(n)
  for (let i = 0; i < n; i++) {
    x.re[i] = rng.normal()
    x.im[i] = rng.normal()
  }
  return x
}

function directSum(x: Cx): Cx {
  const n = x.re.length
  const out = cx(n)
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      const a = (-2 * Math.PI * ((i * k) % n)) / n
      out.re[k] += x.re[i] * Math.cos(a) - x.im[i] * Math.sin(a)
      out.im[k] += x.re[i] * Math.sin(a) + x.im[i] * Math.cos(a)
    }
  }
  return out
}

function largestError(a: Cx, b: Cx): number {
  let worst = 0
  for (let i = 0; i < a.re.length; i++) {
    worst = Math.max(worst, Math.abs(a.re[i] - b.re[i]), Math.abs(a.im[i] - b.im[i]))
  }
  return worst
}

test('fft matches a direct sum', () => {
  const x = random(64)
  const expected = directSum(x)
  fft(x)
  expect(largestError(x, expected)).toBeLessThan(1e-9)
})

test('dft matches a direct sum for lengths that are not a power of two', () => {
  const x = random(45)
  expect(largestError(dft(x), directSum(x))).toBeLessThan(1e-9)
})

test('a small fft is right after a larger one', () => {
  fft(random(1024))
  const x = random(16)
  const expected = directSum(x)
  fft(x)
  expect(largestError(x, expected)).toBeLessThan(1e-9)
})

test('ifft undoes fft', () => {
  const x = random(1024)
  fft(x)
  ifft(x)
  expect(largestError(x, random(1024))).toBeLessThan(1e-12)
})

test('fft rejects other lengths', () => {
  expect(() => fft(cx(12))).toThrow(RangeError)
})
