import type { Cx } from './dsp/fft'
import { analyse, parseRecording, type VoyagerSettings } from './voyager'

let recording: Promise<Cx> | null = null

async function load(): Promise<Cx> {
  const response = await fetch(new URL(/* @vite-ignore */ `${import.meta.env.BASE_URL}voyager1_sideband.c64`, self.name))
  if (!response.ok) throw new Error(`Recording not loaded: ${response.status}`)
  return parseRecording(await response.arrayBuffer())
}

self.onmessage = async (e: MessageEvent<{ id: number; settings: VoyagerSettings }>) => {
  const { id, settings } = e.data
  try {
    recording ??= load()
    const result = analyse(await recording, settings)
    self.postMessage({ id, result })
  } catch (error) {
    recording = null
    self.postMessage({ id, error: String(error) })
  }
}
