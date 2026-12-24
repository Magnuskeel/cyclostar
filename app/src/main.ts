import './style.css'
import { mountPage, randomSeed, type Tab } from './page'
import type { RacePoint, RaceResult, RaceSettings } from './race'
import { initialRace, reduceRace, type RaceAction } from './race-state'
import { mountRaceUi, RACE_CAPTION } from './race-ui'
import type { RunResult, Settings } from './run'
import { Runner } from './runner'
import { RaceScene } from './scene/race'
import { Stage, type View } from './scene/stage'
import { TerrainScene } from './scene/terrain'
import { initialState, reduce, type Action } from './state'
import { captionFor, mountUi } from './ui'

const NO_WEBGL = "This page needs WebGL, which your browser has turned off or doesn't support."

/** What the page needs from each tab. */
interface TabView {
  view: View
  /** Called each time the tab is opened. */
  open(): void
  caption(): string
  /** The picture no longer matches the settings. */
  stale(): boolean
}

function revealTab(panel: HTMLElement, changed: () => void): TabView {
  const scene = new TerrainScene(matchMedia('(prefers-reduced-motion: reduce)').matches)
  let state = initialState(randomSeed())
  let transitioning = false
  let started = false
  const render = mountUi(panel, dispatch)
  const runner = new Runner<Settings, RunResult>(
    () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    (result) => dispatch({ type: 'result', result }),
    (message) => dispatch({ type: 'error', message }),
  )

  function update(): void {
    render(state, transitioning)
    changed()
  }

  function dispatch(action: Action): void {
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
    caption: () => captionFor(state, transitioning),
    stale: () => state.busy || state.error !== null,
  }
}

function raceTab(panel: HTMLElement, changed: () => void): TabView {
  const scene = new RaceScene()
  let state = initialRace(randomSeed())
  let started = false
  const render = mountRaceUi(panel, dispatch)
  const runner = new Runner<RaceSettings, RaceResult, RacePoint>(
    () => new Worker(new URL('./race-worker.ts', import.meta.url), { type: 'module' }),
    (result) => dispatch({ type: 'result', result }),
    (message) => dispatch({ type: 'error', message }),
    { onProgress: (point) => dispatch({ type: 'point', point }), restart: true },
  )

  function dispatch(action: RaceAction): void {
    const before = state
    state = reduceRace(state, action)
    if (state.settings !== before.settings) runner.request(state.settings)
    render(state)
    if (state.points !== before.points) scene.show(state.points, state.settings.size)
    changed()
    if (action.type === 'result' && state.queued > 0) {
      dispatch({ type: 'run', seed: randomSeed(), queued: state.queued - 1 })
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
    canvas.classList.toggle('stale', tabs[tab].stale())
  }
  const tabs: Record<Tab, TabView> = {
    reveal: revealTab(page.panels.reveal, changed('reveal')),
    race: raceTab(page.panels.race, changed('race')),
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
