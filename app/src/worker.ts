import { simulate, type Settings } from './run'

self.onmessage = (e: MessageEvent<{ id: number; settings: Settings }>) => {
  const { id, settings } = e.data
  try {
    const result = simulate(settings)
    const buffers = [result.terrain.buffer, result.average.buffer, result.rhythm.ridge.buffer]
    self.postMessage({ id, result }, { transfer: buffers })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
