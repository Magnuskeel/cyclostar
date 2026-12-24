import { expect, test } from 'vitest'
import { initialState } from '../src/state'
import { captionFor } from '../src/ui'

test('the collapse is always captioned, even while a new run is working', () => {
  const busy = initialState(1)
  expect(captionFor(busy, true)).toBe('Transition: animation only')
  expect(captionFor(busy, false)).toBe('Working...')
})
