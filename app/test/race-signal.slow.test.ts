import { expect, test } from 'vitest'
import { LANES, simulateRace, type RaceSettings } from '../src/race'

function finds(settings: Omit<RaceSettings, 'seed' | 'signal'>, runs: number) {
  const found = { plain: 0, rhythm: 0, squaring: 0 }
  for (let seed = 0; seed < runs; seed++) {
    const { points } = simulateRace({ ...settings, seed, signal: true })
    for (const lane of LANES) if (points.at(-1)![lane] > 2) found[lane]++
  }
  return found
}

test('BPSK with a 1% uncertain receiver: squaring wins', () => {
  const found = finds({ snrDb: -19, type: 'bpsk', steadiness: 0.01, size: 20 }, 6)
  expect(found.squaring).toBeGreaterThanOrEqual(5)
  expect(found.plain).toBeLessThanOrEqual(3)
  expect(found.rhythm).toBeLessThanOrEqual(1)
})

test('the same signal with a perfectly steady receiver: plain power finds it too', () => {
  expect(finds({ snrDb: -19, type: 'bpsk', steadiness: 0, size: 18 }, 6).plain).toBe(6)
})

test('the rhythm detector finds every signal type when it is strong enough', () => {
  for (const type of ['bpsk', 'qpsk', '16qam', 'msk'] as const) {
    expect(finds({ snrDb: -8, type, steadiness: 0, size: 18 }, 3).rhythm, type).toBe(3)
  }
})
