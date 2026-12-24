import { expect, test, vi } from 'vitest'
import type { RunResult, Settings } from '../src/run'
import { Runner } from '../src/runner'

class FakeWorker {
  sent: { id: number; settings: Settings }[] = []
  terminated = false
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: ErrorEvent) => void) | null = null
  onmessageerror: ((e: MessageEvent) => void) | null = null
  postMessage(m: { id: number; settings: Settings }) {
    this.sent.push(m)
  }
  terminate() {
    this.terminated = true
  }
  finish(i: number) {
    const { id, settings } = this.sent[i]
    this.onmessage?.({ data: { id, result: { settings } } } as MessageEvent)
  }
  fail(i: number) {
    this.onmessage?.({ data: { id: this.sent[i].id, error: 'boom' } } as MessageEvent)
  }
}

const settings = (seed: number): Settings => ({ seed, signal: true, snrDb: -13, receiver: 'uneven' })

function setup() {
  const workers: FakeWorker[] = []
  const onResult = vi.fn<(r: RunResult) => void>()
  const onError = vi.fn<(m: string) => void>()
  const runner = new Runner<Settings, RunResult>(
    () => {
      const w = new FakeWorker()
      workers.push(w)
      return w as unknown as Worker
    },
    onResult,
    onError,
  )
  return { runner, workers, onResult, onError }
}

test('only the newest request is shown', () => {
  const { runner, workers, onResult } = setup()
  runner.request(settings(1))
  runner.request(settings(2))
  runner.request(settings(3))
  expect(workers[0].sent.map((m) => m.settings.seed)).toEqual([1])
  workers[0].finish(0)
  expect(onResult).not.toHaveBeenCalled()
  expect(workers[0].sent.map((m) => m.settings.seed)).toEqual([1, 3])
  workers[0].finish(1)
  expect(onResult).toHaveBeenCalledTimes(1)
  expect(onResult.mock.calls[0][0].settings.seed).toBe(3)
})

test('recovers after a worker crash', () => {
  const { runner, workers, onResult, onError } = setup()
  runner.request(settings(1))
  workers[0].onerror?.({ preventDefault() {} } as ErrorEvent)
  expect(onError).toHaveBeenCalledExactlyOnceWith('This run failed. Try New run.')
  expect(workers[0].terminated).toBe(true)
  runner.request(settings(2))
  workers[1].finish(0)
  expect(onResult).toHaveBeenCalledTimes(1)
})

test('a crash still runs the request that was waiting', () => {
  const { runner, workers, onResult, onError } = setup()
  runner.request(settings(1))
  runner.request(settings(2))
  workers[0].onerror?.({ preventDefault() {} } as ErrorEvent)
  expect(onError).not.toHaveBeenCalled()
  workers[1].finish(0)
  expect(onResult.mock.calls[0][0].settings.seed).toBe(2)
})

test('an error reported by the worker is shown', () => {
  const { runner, workers, onError } = setup()
  runner.request(settings(1))
  workers[0].fail(0)
  expect(onError).toHaveBeenCalledTimes(1)
})

test('a worker that cannot start is reported, and the next request tries again', () => {
  const onError = vi.fn<(m: string) => void>()
  let attempts = 0
  const runner = new Runner<Settings, RunResult>(
    () => {
      attempts++
      throw new Error('blocked')
    },
    vi.fn(),
    onError,
  )
  runner.request(settings(1))
  runner.request(settings(2))
  expect(onError).toHaveBeenCalledTimes(2)
  expect(attempts).toBe(2)
})

test('progress is passed on, but not for a request that has been replaced', () => {
  const worker = new FakeWorker()
  const onProgress = vi.fn()
  const runner = new Runner<Settings, RunResult, number>(() => worker as unknown as Worker, vi.fn(), vi.fn(), { onProgress })
  runner.request(settings(1))
  const progress = (p: number) => worker.onmessage?.({ data: { id: worker.sent[0].id, progress: p } } as MessageEvent)
  progress(1)
  runner.request(settings(2))
  progress(2)
  expect(onProgress.mock.calls).toEqual([[1]])
})

test('with restart, a new request stops the running one', () => {
  const workers: FakeWorker[] = []
  const onResult = vi.fn()
  const make = () => {
    workers.push(new FakeWorker())
    return workers.at(-1) as unknown as Worker
  }
  const runner = new Runner<Settings, RunResult>(make, onResult, vi.fn(), { restart: true })
  runner.request(settings(1))
  runner.request(settings(2))
  expect(workers[0].terminated).toBe(true)
  workers[0].finish(0)
  expect(onResult).not.toHaveBeenCalled()
  workers[1].finish(0)
  expect(onResult).toHaveBeenCalledTimes(1)
})
