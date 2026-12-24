import { expect, test } from 'vitest'
import { simulate } from '../src/run'

const fold = (f: number) => Math.min(f, 1 - f)

for (const seed of [1, 2, 3, 4, 5]) {
  test(`finds the default signal, seed ${seed}`, () => {
    const r = simulate({ seed, signal: true, snrDb: -13, receiver: 'uneven' })
    console.log(`seed ${seed}: score ${r.rhythm.score.toFixed(1)}, bump ${r.bump.toFixed(1)}`)
    expect(r.rhythm.score).toBeGreaterThan(2)
    expect(Math.abs(fold(r.rhythm.freq) - fold(r.trueRate!))).toBeLessThan(2 / r.n)
    expect(r.terrain.length).toBe(256 * 256)
    expect(simulate({ seed, signal: true, snrDb: -13, receiver: 'flat' }).bump).toBeGreaterThan(8)
  })
}
