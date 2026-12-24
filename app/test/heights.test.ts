import { expect, test } from 'vitest'
import { ridgeHeight, terrainHeight } from '../src/scene/heights'

test('scales are fixed, so noise never looks like a spike', () => {
  expect(ridgeHeight(0)).toBe(0)
  expect(ridgeHeight(15)).toBeLessThan(0.35 * ridgeHeight(45))
  expect(ridgeHeight(500)).toBe(ridgeHeight(60))
  expect(terrainHeight(1)).toBeCloseTo(0.5 * terrainHeight(2), 9)
})
