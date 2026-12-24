import './style.css'
import { mountPage, randomSeed, type Tab } from './page'
import type { RacePoint, RaceResult, RaceSettings } from './race'
import { initialRace, reduceRace, type RaceAction } from './race-state'
import { mountRaceUi, RACE_CAPTION } from './race-ui'
import type { RunResult, Settings } from './run'
import { Runner } from './runner'
import { RaceScene } from './scene/race'
import { Stage, type View } from './scene/stage'
import { TerrainScene, type Terrain, type TerrainOptions } from './scene/terrain'
import { initialState, reduce, startWith, type Action, type State } from './state'
import { AVERAGE_GAIN, captionFor, mountUi } from './ui'
import { SAMPLE_RATE, type VoyagerResult, type VoyagerSettings } from './voyager'
import { mountVoyagerUi, VOYAGER_GAIN, voyagerBadge, voyagerCaption } from './voyager-ui'

const NO_WEBGL = "This page needs WebGL, which your browser has turned off or doesn't support."

/** How long a finished race stays on screen before the next queued one, in milliseconds. */
const RACE_PAUSE = 1000

/** What the page needs from each tab. */
interface TabView {
  view: View
  /** Called each time the tab is opened. */
  open(): void
  caption(): string
  /** Where its data comes from. */
  badge(): string
  /** The picture no longer matches the settings. */
  stale(): boolean
}

/** A tab that shows a terrain and then reveals the rhythm in it. */
function terrainTab<S extends { seed: number }, R extends Terrain>(
  changed: () => void,
  parts: {
    options: TerrainOptions
    settings: S
    makeWorker: () => Worker
    mount: (dispatch: (a: Action<S, R>) => void) => (s: State<S, R>, transitioning: boolean) => void
    caption: (s: State<S, R>, transitioning: boolean) => string
    badge: (s: State<S, R>) => string
  },
): TabView {
  const scene = new TerrainScene(matchMedia('(prefers-reduced-motion: reduce)').matches, parts.options)
  let state = startWith<S, R>(parts.settings)
  let transitioning = false
  let started = false
  const render = parts.mount(dispatch)
  const runner = new Runner<S, R>(
    parts.makeWorker,
    (result) => dispatch({ type: 'result', result }),
    (message) => dispatch({ type: 'error', message }),
  )

  function update(): void {
    render(state, transitioning)
    changed()
  }

  function dispatch(action: Action<S, R>): void {
    const before = state
    state = reduce(state, action)
    if (state.view !== before.view) {
      transitioning = true
      scene.setView(state.view, () => {
        transitioning = false
        update()
      })
    }
    if (action.type === 'result') scene.show(action.result)
    if (state.settings !== before.settings) runner.request(state.settings)
    update()
  }

  return {
    view: scene,
    open() {
      if (!started) runner.request(state.settings)
      started = true
      render(state, transitioning)
    },
    caption: () => parts.caption(state, transitioning),
    badge: () => parts.badge(state),
    stale: () => state.busy || state.error !== null,
  }
}

function revealTab(panel: HTMLElement, changed: () => void): TabView {
  return terrainTab<Settings, RunResult>(changed, {
    options: {
      averageGain: AVERAGE_GAIN,
      spectrumTicks: [-0.5, -0.25, 0, 0.25, 0.5].map((f) => [String(f), f]),
      rhythmTicks: [0.1, 0.2, 0.3, 0.4, 0.5].map((f) => [f.toFixed(1), f]),
    },
    settings: initialState(randomSeed()).settings,
    makeWorker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    mount: (dispatch) => mountUi(panel, dispatch),
    caption: captionFor,
    badge: () => 'SIMULATED',
  })
}

function voyagerTab(panel: HTMLElement, changed: () => void): TabView {
  return terrainTab<VoyagerSettings, VoyagerResult>(changed, {
    options: {
      averageGain: VOYAGER_GAIN,
      spectrumTicks: [-300, -150, 0, 150, 300].map((hz) => [String(hz), hz / SAMPLE_RATE]),
      rhythmTicks: [50, 100, 150, 200, 250, 300].map((hz) => [String(hz), hz / SAMPLE_RATE]),
    },
    settings: { seed: randomSeed(), noise: 0 },
    // The worker needs the page's address to find the recording, wherever the app is hosted.
    makeWorker: () =>
      new Worker(new URL('./voyager-worker.ts', import.meta.url), { type: 'module', name: document.baseURI }),
    mount: (dispatch) => mountVoyagerUi(panel, dispatch),
    caption: voyagerCaption,
    badge: voyagerBadge,
  })
}

function raceTab(panel: HTMLElement, changed: () => void): TabView {
  const scene = new RaceScene()
  let state = initialRace(randomSeed())
  let started = false
  let next: ReturnType<typeof setTimeout> | undefined
  const render = mountRaceUi(panel, dispatch)
  const runner = new Runner<RaceSettings, RaceResult, RacePoint>(
    () => new Worker(new URL('./race-worker.ts', import.meta.url), { type: 'module' }),
    (result) => dispatch({ type: 'result', result }),
    (message) => dispatch({ type: 'error', message }),
    { onProgress: (point) => dispatch({ type: 'point', point }), restart: true },
  )

  function dispatch(action: RaceAction): void {
    clearTimeout(next)
    const before = state
    state = reduceRace(state, action)
    if (state.settings !== before.settings) runner.request(state.settings)
    render(state)
    if (state.points !== before.points) scene.show(state.points, state.settings.size)
    changed()
    if (action.type === 'result' && state.queued > 0) {
      const queued = state.queued - 1
      next = setTimeout(() => dispatch({ type: 'run', seed: randomSeed(), queued }), RACE_PAUSE)
    }
  }

  return {
    view: scene,
    open() {
      if (!started) runner.request(state.settings)
      started = true
      render(state)
      scene.show(state.points, state.settings.size)
    },
    caption: () => (state.error ? '' : RACE_CAPTION),
    badge: () => 'SIMULATED',
    stale: () => state.error !== null,
  }
}

function start(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
  const root = document.querySelector<HTMLElement>('#ui')!

  let stage: Stage
  try {
    stage = new Stage(canvas)
  } catch {
    canvas.remove()
    root.innerHTML = '<p class="fatal" role="alert"></p>'
    root.firstElementChild!.textContent = NO_WEBGL
    return
  }

  const page = mountPage(root, open)
  let current: Tab | null = null
  const changed = (tab: Tab) => () => {
    if (tab !== current) return
    page.setCaption(tabs[tab].caption())
    page.setBadge(tabs[tab].badge())
    canvas.classList.toggle('stale', tabs[tab].stale())
  }
  const tabs: Record<Tab, TabView> = {
    reveal: revealTab(page.panels.reveal, changed('reveal')),
    race: raceTab(page.panels.race, changed('race')),
    voyager: voyagerTab(page.panels.voyager, changed('voyager')),
  }

  function open(tab: Tab): void {
    current = tab
    page.select(tab)
    stage.show(tabs[tab].view)
    tabs[tab].open()
    changed(tab)()
  }

  open('reveal')
  new ResizeObserver(() => stage.resize()).observe(canvas)
}

start()
