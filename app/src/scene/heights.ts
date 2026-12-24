// Fixed scales. Scaling to the data's own maximum would turn plain noise into a "spike".

const RIDGE_CAP = 60

/** Scene height of a terrain point; power is relative to the average. */
export function terrainHeight(power: number): number {
  return 1.5 * power
}

/** Scene height of a line in the rhythm spectrum; z is its strength over the local background. */
export function ridgeHeight(z: number): number {
  return 0.1 * Math.min(z, RIDGE_CAP)
}
