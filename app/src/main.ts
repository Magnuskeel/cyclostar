import './style.css'
import { Runner } from './runner'
import { TerrainScene } from './scene/terrain'
import { initialState, reduce, type Action } from './state'
import { mountUi, randomSeed } from './ui'

const NO_WEBGL = "This page needs WebGL, which your browser has turned off or doesn't support."

function start(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
  const root = document.querySelector<HTMLElement>('#ui')!

  let scene: TerrainScene
  try {
    scene = new TerrainScene(canvas, matchMedia('(prefers-reduced-motion: reduce)').matches)
  } catch {
    canvas.remove()
    root.innerHTML = '<p class="fatal" role="alert"></p>'
    root.firstElementChild!.textContent = NO_WEBGL
    return
  }

  let state = initialState(randomSeed())
  let transitioning = false
  const render = mountUi(root, dispatch)
  const runner = new Runner(
    () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    (result) => dispatch({ type: 'result', result }),
    (message) => dispatch({ type: 'error', message }),
  )

  function dispatch(action: Action): void {
    const before = state
    state = reduce(state, action)
    if (state.view !== before.view) {
      transitioning = true
      scene.setView(state.view, () => {
        transitioning = false
        render(state, transitioning)
      })
    }
    if (action.type === 'result') scene.show(action.result)
    if (state.settings !== before.settings) runner.request(state.settings)
    canvas.classList.toggle('stale', state.busy || state.error !== null)
    render(state, transitioning)
  }

  render(state, transitioning)
  canvas.classList.add('stale')
  runner.request(state.settings)
  new ResizeObserver(() => scene.resize()).observe(canvas)
}

start()
