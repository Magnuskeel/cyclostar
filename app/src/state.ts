import type { RunResult, Settings } from './run'

export interface State {
  settings: Settings
  result: RunResult | null
  busy: boolean
  error: string | null
  view: 'static' | 'reveal'
}

export type Action =
  | { type: 'change'; settings: Partial<Omit<Settings, 'seed'>> }
  | { type: 'newRun'; seed: number }
  | { type: 'result'; result: RunResult }
  | { type: 'error'; message: string }
  | { type: 'reveal' }
  | { type: 'back' }

export function initialState(seed: number): State {
  return {
    settings: { seed, signal: true, snrDb: -13, receiver: 'uneven' },
    result: null,
    busy: true,
    error: null,
    view: 'static',
  }
}

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'change':
      return { ...s, settings: { ...s.settings, ...a.settings }, busy: true, error: null, view: 'static' }
    case 'newRun':
      return { ...s, settings: { ...s.settings, seed: a.seed }, busy: true, error: null, view: 'static' }
    case 'result':
      return { ...s, result: a.result, busy: false, error: null }
    case 'error':
      return { ...s, result: null, busy: false, error: a.message }
    case 'reveal':
      return s.busy || !s.result ? s : { ...s, view: 'reveal' }
    case 'back':
      return { ...s, view: 'static' }
  }
}
