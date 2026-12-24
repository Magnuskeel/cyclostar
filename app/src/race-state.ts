import { foundFrom, LANES, type Lane, type RacePoint, type RaceResult, type RaceSettings } from './race'

export const LANE_NAMES: Record<Lane, string> = { plain: 'Plain power', rhythm: 'Rhythm', squaring: 'Squaring' }

export interface RaceState {
  settings: RaceSettings
  points: RacePoint[]
  busy: boolean
  error: string | null
  /** Races still to run after this one. */
  queued: number
  /** Finished races with these settings, and in how many each detector found something. */
  tally: { runs: number } & Record<Lane, number>
}

export type RaceAction =
  | { type: 'change'; settings: Partial<Omit<RaceSettings, 'seed'>> }
  | { type: 'run'; seed: number; queued: number }
  | { type: 'point'; point: RacePoint }
  | { type: 'result'; result: RaceResult }
  | { type: 'error'; message: string }

const NO_RUNS = { runs: 0, plain: 0, rhythm: 0, squaring: 0 }

export function initialRace(seed: number): RaceState {
  return {
    settings: { seed, signal: true, snrDb: -19, type: 'bpsk', steadiness: 0.01, size: 20 },
    points: [],
    busy: true,
    error: null,
    queued: 0,
    tally: NO_RUNS,
  }
}

export function reduceRace(s: RaceState, a: RaceAction): RaceState {
  const fresh = { points: [], busy: true, error: null }
  switch (a.type) {
    case 'change':
      return { ...s, ...fresh, settings: { ...s.settings, ...a.settings }, queued: 0, tally: NO_RUNS }
    case 'run':
      return { ...s, ...fresh, settings: { ...s.settings, seed: a.seed }, queued: a.queued }
    case 'point':
      return { ...s, points: [...s.points, a.point] }
    case 'result': {
      const tally = { ...s.tally, runs: s.tally.runs + 1 }
      for (const lane of LANES) if (foundFrom(a.result.points, lane) !== null) tally[lane]++
      return { ...s, points: a.result.points, busy: false, tally }
    }
    case 'error':
      return { ...s, busy: false, queued: 0, error: a.message }
  }
}

export function count(n: number): string {
  return n.toLocaleString('en-US')
}

/** What the table says about one detector in this race. */
export function laneText(s: RaceState, lane: Lane): string {
  if (s.error) return '-'
  const from = foundFrom(s.points, lane)
  if (from !== null) return `From ${count(from)} samples`
  return s.busy ? '...' : 'Not found'
}

function join(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

export function raceVerdict(s: RaceState): string {
  if (s.busy) return 'Racing...'
  const found = LANES.map((lane) => ({ name: LANE_NAMES[lane], from: foundFrom(s.points, lane) })).filter(
    (f): f is { name: string; from: number } => f.from !== null,
  )
  if (!s.settings.signal) {
    return found.length
      ? `False alarm: ${join(found.map((f) => f.name))}. There was no signal.`
      : 'Correct: nothing found, and there was no signal.'
  }
  if (!found.length) return 'No detector found the signal.'
  const from = Math.min(...found.map((f) => f.from))
  const winners = found.filter((f) => f.from === from).map((f) => f.name)
  return winners.length === 1
    ? `${winners[0]} is first, at ${count(from)} samples.`
    : `Tie at ${count(from)} samples: ${join(winners)}.`
}
