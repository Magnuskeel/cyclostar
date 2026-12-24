import { simulateRace, type RaceSettings } from './race'

self.onmessage = (e: MessageEvent<{ id: number; settings: RaceSettings }>) => {
  const { id, settings } = e.data
  try {
    const result = simulateRace(settings, (progress) => self.postMessage({ id, progress }))
    self.postMessage({ id, result })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
