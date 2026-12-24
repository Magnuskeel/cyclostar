type Reply<R, P> = { id: number; result: R } | { id: number; error: string } | { id: number; progress: P }

export interface RunnerOptions<P> {
  onProgress?: (p: P) => void
  /** Stop a running request when a newer one arrives, instead of letting it finish. For long jobs. */
  restart?: boolean
}

const FAILED = 'This run failed. Try New run.'

/** Runs one request at a time in a worker. While one runs, only the newest later request waits. */
export class Runner<S, R, P = never> {
  private worker: Worker | null = null
  private running = false
  private waiting: S | null = null
  private lastId = 0

  constructor(
    private readonly makeWorker: () => Worker,
    private readonly onResult: (r: R) => void,
    private readonly onError: (message: string) => void,
    private readonly options: RunnerOptions<P> = {},
  ) {}

  request(settings: S): void {
    if (this.running && this.options.restart) {
      this.worker?.terminate()
      this.worker = null
      this.running = false
    }
    if (this.running) this.waiting = settings
    else this.start(settings)
  }

  private start(settings: S): void {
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
    worker.onmessage = (e: MessageEvent<Reply<R, P>>) => {
      const reply = e.data
      if (worker !== this.worker || reply.id !== this.lastId) return
      if ('progress' in reply) {
        if (this.waiting === null) this.options.onProgress?.(reply.progress)
        return
      }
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
    if (next !== null) this.start(next)
    else report()
  }
}
