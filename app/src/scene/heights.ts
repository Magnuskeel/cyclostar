// Fixed scales. Scaling to the data's own maximum would turn plain noise into a "spike".

const RIDGE_CAP = 60
/** Simulated runs stay below this; Voyager's strongest lines don't. */
export const POWER_CAP = 3.5

// Shader expressions for the scrolling rows, kept here so a test can check that they agree.
/** Which row of data a grid row shows. */
export const ROW_DATA = 'floor(uScroll) - aRow'
/** How far forward that grid row sits, in rows. */
export const ROW_PLACE = 'aRow + fract(uScroll)'

/** Scene height of a terrain point; power is relative to the average. */
export function terrainHeight(power: number): number {
  return 1.5 * Math.min(power, POWER_CAP)
}

/** Scene height of a line in the rhythm spectrum; z is its strength over the local background. */
export function ridgeHeight(z: number): number {
  return 0.1 * Math.min(z, RIDGE_CAP)
}

const SCORE_CAP = 12

/** Scene height of a detector's score. A detection starts at 2; the drawing stops at 12. */
export function scoreHeight(score: number): number {
  return 0.35 * Math.max(0, Math.min(score, SCORE_CAP))
}
