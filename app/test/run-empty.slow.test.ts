import { expect, test } from 'vitest'
import { simulate } from '../src/run'

test('false alarms stay near 1%', () => {
  let alarms = 0
  for (let seed = 0; seed < 1000; seed++) {
    const r = simulate({ seed, signal: false, snrDb: -13, receiver: 'uneven' }, 2 ** 14)
    if (r.rhythm.score > 2) alarms++
  }
  console.log(`${alarms} false alarms in 1000 empty runs`)
  expect(alarms).toBeGreaterThanOrEqual(1)
  expect(alarms).toBeLessThanOrEqual(25)
})

test('a flat receiver with no signal shows no bump', () => {
  for (let seed = 0; seed < 5; seed++) {
    expect(simulate({ seed, signal: false, snrDb: -13, receiver: 'flat' }).bump).toBeLessThanOrEqual(8)
  }
})
