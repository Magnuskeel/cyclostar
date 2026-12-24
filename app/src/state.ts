import type { RunResult, Settings } from './run'

/** S: what the user can change. R: what a run gives back. */
export interface State<S = Settings, R = RunResult> {
  settings: S
  result: R | null
  busy: boolean
  error: string | null
  view: 'static' | 'reveal'
}

export type Action<S = Settings, R = RunResult> =
  | { type: 'change'; settings: Partial<Omit<S, 'seed'>> }
  | { type: 'newRun'; seed: number }
  | { type: 'result'; result: R }
  | { type: 'error'; message: string }
  | { type: 'reveal' }
  | { type: 'back' }

export function startWith<S, R>(settings: S): State<S, R> {
  return {
    settings,
    result: null,
    busy: true,
    error: null,
    view: 'static',
  }
}

export function initialState(seed: number): State {
  return startWith({ seed, signal: true, snrDb: -13, receiver: 'uneven' })
}

export function reduce<S extends { seed: number }, R>(s: State<S, R>, a: Action<S, R>): State<S, R> {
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
