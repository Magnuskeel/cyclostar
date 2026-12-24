import { expect, test } from 'vitest'
import type { RacePoint, RaceResult } from '../src/race'
import { initialRace, laneText, raceVerdict, reduceRace, type RaceState } from '../src/race-state'

const point = (samples: number, plain: number, rhythm: number, squaring: number): RacePoint => ({
  samples, plain, rhythm, squaring,
})
const start = initialRace(5)
const done = (s: RaceState, points: RacePoint[]): RaceState =>
  reduceRace(s, { type: 'result', result: { settings: s.settings, points } as RaceResult })

test('points arrive while the race runs', () => {
  const s = reduceRace(start, { type: 'point', point: point(1, 0, 0, 3) })
  expect(s.points).toHaveLength(1)
  expect(s.busy).toBe(true)
})

test('results are counted, and a settings change starts the count again', () => {
  let s = done(start, [point(1, 0, 0, 3)])
  s = done(reduceRace(s, { type: 'run', seed: 6, queued: 0 }), [point(1, 3, 0, 3)])
  expect(s.tally).toEqual({ runs: 2, plain: 1, rhythm: 0, squaring: 2 })
  s = reduceRace(s, { type: 'change', settings: { snrDb: -15 } })
  expect(s).toMatchObject({ tally: { runs: 0, plain: 0, rhythm: 0, squaring: 0 }, points: [], busy: true, queued: 0 })
  expect(s.settings.seed).toBe(6)
})

test('a detector is only called "Not found" when the race is over', () => {
  const racing = reduceRace(start, { type: 'point', point: point(16384, 0, 0, 3) })
  expect(laneText(racing, 'plain')).toBe('...')
  expect(laneText(racing, 'squaring')).toBe('From 16,384 samples')
  expect(laneText(done(start, racing.points), 'plain')).toBe('Not found')
  const failed = reduceRace(racing, { type: 'error', message: 'm' })
  expect(laneText(failed, 'plain')).toBe('-')
  expect(laneText(failed, 'squaring')).toBe('-')
})

test('an error stops queued races', () => {
  const s = reduceRace({ ...start, queued: 4 }, { type: 'error', message: 'm' })
  expect(s).toMatchObject({ busy: false, queued: 0, error: 'm' })
})

test('verdict names whoever crosses first and stays above', () => {
  const p = [point(16384, 0, 0, 0), point(32768, 0, 3, 3), point(65536, 3, 3, 3)]
  expect(raceVerdict(done(start, p))).toBe('Tie at 32,768 samples: Rhythm and Squaring.')
  expect(raceVerdict(done(start, [point(16384, 3, 0, 0)]))).toBe('Plain power is first, at 16,384 samples.')
  expect(raceVerdict(done(start, [point(16384, 0, 0, 0)]))).toBe('No detector found the signal.')
  expect(raceVerdict(start)).toBe('Racing...')
})

test('without a signal, a detection is called a false alarm', () => {
  const empty = reduceRace(start, { type: 'change', settings: { signal: false } })
  expect(raceVerdict(done(empty, [point(16384, 3, 0, 0)]))).toBe('False alarm: Plain power. There was no signal.')
  expect(raceVerdict(done(empty, [point(16384, 0, 0, 0)]))).toBe('Correct: nothing found, and there was no signal.')
})
