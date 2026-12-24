import { expect, test } from 'vitest'
import { ROW_DATA, ROW_PLACE, ridgeHeight, terrainHeight } from '../src/scene/heights'

test('scales are fixed, so noise never looks like a spike', () => {
  expect(ridgeHeight(0)).toBe(0)
  expect(ridgeHeight(15)).toBeLessThan(0.35 * ridgeHeight(45))
  expect(ridgeHeight(500)).toBe(ridgeHeight(60))
  expect(terrainHeight(1)).toBeCloseTo(0.5 * terrainHeight(2), 9)
  expect(terrainHeight(50)).toBe(terrainHeight(3.5))
})

test('rows flow smoothly towards the viewer', () => {
  // The shader's own expressions are also valid JavaScript, so this checks what is really drawn.
  const run = (code: string, aRow: number, uScroll: number): number =>
    new Function('aRow', 'uScroll', 'floor', 'fract', `return ${code}`)(
      aRow, uScroll, Math.floor, (v: number) => v - Math.floor(v),
    )
  const place = (data: number, scroll: number) => {
    const row = Array.from({ length: 128 }, (_, r) => r).find((r) => run(ROW_DATA, r, scroll) === data)!
    return run(ROW_PLACE, row, scroll)
  }
  for (let scroll = 200; scroll < 205; scroll += 0.125) {
    expect(place(150, scroll + 0.125) - place(150, scroll)).toBeCloseTo(0.125, 9)
  }
})
