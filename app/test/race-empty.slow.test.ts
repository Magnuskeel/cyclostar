import { expect, test } from 'vitest'
import { LANES, simulateRace } from '../src/race'

test('every detector keeps to about 1% false alarms', () => {
  const alarms = { plain: 0, rhythm: 0, squaring: 0 }
  for (let seed = 0; seed < 1000; seed++) {
    const { points } = simulateRace({ seed, signal: false, snrDb: -19, type: 'bpsk', steadiness: 0.01, size: 14 })
    for (const lane of LANES) if (points[0][lane] > 2) alarms[lane]++
  }
  for (const lane of LANES) {
    expect(alarms[lane], lane).toBeGreaterThanOrEqual(1)
    expect(alarms[lane], lane).toBeLessThanOrEqual(25)
  }
})
