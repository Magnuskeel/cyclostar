import type { RunResult, Settings } from './run'

type Reply = { id: number; result: RunResult } | { id: number; error: string }

const FAILED = 'This run failed. Try New run.'

/** Runs one request at a time in a worker. While one runs, only the newest later request waits. */
export class Runner {
  private worker: Worker | null = null
  private running = false
  private waiting: Settings | null = null
  private lastId = 0

  constructor(
    private readonly makeWorker: () => Worker,
    private readonly onResult: (r: RunResult) => void,
    private readonly onError: (message: string) => void,
  ) {}

  request(settings: Settings): void {
    if (this.running) this.waiting = settings
    else this.start(settings)
  }

  private start(settings: Settings): void {
    this.running = true
    try {
      this.worker ??= this.connect()
      this.worker.postMessage({ id: ++this.lastId, settings })
    } catch {
      this.finish(() => this.onError(FAILED))
    }
  }

  private connect(): Worker {
    const worker = this.makeWorker()
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const reply = e.data
      if (reply.id !== this.lastId) return
      this.finish(() => ('result' in reply ? this.onResult(reply.result) : this.onError(FAILED)))
    }
    const crashed = () => {
      worker.terminate()
      if (this.worker !== worker) return
      this.worker = null
      this.finish(() => this.onError(FAILED))
    }
    worker.onerror = crashed
    worker.onmessageerror = crashed
    return worker
  }

  /** A newer waiting request replaces whatever just finished, so an old result is never shown. */
  private finish(report: () => void): void {
    this.running = false
    const next = this.waiting
    this.waiting = null
    if (next) this.start(next)
    else report()
  }
}
