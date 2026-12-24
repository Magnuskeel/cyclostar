import { expect, test } from 'vitest'
import type { RunResult } from '../src/run'
import { initialState, reduce, type State } from '../src/state'

const result = { bump: 1 } as RunResult
const ready: State = { ...initialState(42), busy: false, result }

test('starts with the default settings', () => {
  expect(initialState(42)).toEqual({
    settings: { seed: 42, signal: true, snrDb: -13, receiver: 'uneven' },
    result: null,
    busy: true,
    error: null,
    view: 'static',
  })
})

test('change keeps the seed and returns to static', () => {
  const s = reduce({ ...ready, view: 'reveal' }, { type: 'change', settings: { snrDb: -10 } })
  expect(s.settings).toEqual({ ...ready.settings, snrDb: -10 })
  expect(s.view).toBe('static')
  expect(s.busy).toBe(true)
})

test('newRun changes only the seed', () => {
  const s = reduce({ ...ready, view: 'reveal', error: 'x' }, { type: 'newRun', seed: 9 })
  expect(s.settings).toEqual({ ...ready.settings, seed: 9 })
  expect(s).toMatchObject({ view: 'static', busy: true, error: null })
})

test('result and error end the wait', () => {
  expect(reduce(initialState(1), { type: 'result', result })).toMatchObject({ busy: false, result, error: null })
  expect(reduce(ready, { type: 'error', message: 'm' })).toMatchObject({ busy: false, result: null, error: 'm' })
})

test('reveal needs a finished run', () => {
  const busy = { ...ready, busy: true }
  expect(reduce(busy, { type: 'reveal' })).toBe(busy)
  const empty = { ...ready, result: null }
  expect(reduce(empty, { type: 'reveal' })).toBe(empty)
  expect(reduce(ready, { type: 'reveal' }).view).toBe('reveal')
  expect(reduce({ ...ready, view: 'reveal' }, { type: 'back' }).view).toBe('static')
})
