import { AVERAGE_GAIN } from './scene/terrain'
import type { Action, State } from './state'
import { rhythmVerdict, spectrumVerdict } from './verdict'

const TEMPLATE = `
  <header>
    <h1>Cyclostar</h1>
    <span class="badge">SIMULATED</span>
  </header>
  <p class="caption" data-id="caption"></p>
  <section class="panel" aria-label="Results and controls">
    <dl aria-live="polite">
      <dt>Averaged spectrum</dt><dd data-id="spectrum"></dd>
      <dt>Rhythm detector</dt><dd data-id="rhythm"></dd>
    </dl>
    <p class="error" data-id="error" role="alert" hidden></p>
    <div class="controls">
      <label class="check"><input type="checkbox" data-id="signal"> Signal</label>
      <div class="slider"><label for="snr">Strength</label> <output for="snr" data-id="strength"></output>
        <input type="range" id="snr" data-id="snr" min="-20" max="-8" step="0.5"></div>
      <label>Receiver
        <select data-id="receiver">
          <option value="uneven">Uneven</option>
          <option value="flat">Flat</option>
        </select></label>
      <button type="button" data-id="new">New run</button>
      <button type="button" class="primary" data-id="reveal"></button>
    </div>
    <p class="note">Test signal made by this app. Not a telescope recording. <span data-id="seed"></span></p>
    <details>
      <summary>About</summary>
      <p>Digital transmissions repeat at a steady pace, the symbol rate. A bump in the spectrum could come from the
        receiver itself. A rhythm can't.</p>
      <p>Strength is signal power compared with noise power in the channel. The rhythm detector's limit is set for a
        1% chance of a false alarm per run.</p>
      <p>Earlier work on this kind of search:
        <a href="https://arxiv.org/abs/2305.18527">Breakthrough Listen (2023)</a>,
        <a href="https://github.com/ephemara/SetiYeti">SetiYeti</a> and
        <a href="https://github.com/Felbs/seti-cookbook">seti-cookbook</a>.</p>
    </details>
  </section>
`

export function captionFor(s: State, transitioning: boolean): string {
  if (transitioning) return 'Transition: animation only'
  if (s.busy) return 'Working...'
  if (s.view === 'reveal') return 'Rhythm frequency in cycles per sample, mirror images combined'
  return `Frequency in cycles per sample. Orange line: average of all rows, differences enlarged ${AVERAGE_GAIN}x`
}

function rhythmText(s: State): string {
  if (!s.result || s.view === 'static') return 'Not run yet.'
  const rate = s.result.trueRate
  const truth = rate === null ? 'No signal was added.' : `The real symbol rate is ${rate.toFixed(4)}.`
  return `${rhythmVerdict(s.result)} ${truth}`
}

/** Builds the page and returns a function that updates it. */
export function mountUi(
  root: HTMLElement,
  dispatch: (a: Action) => void,
): (s: State, transitioning: boolean) => void {
  root.innerHTML = TEMPLATE
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`[data-id="${id}"]`)!
  const signal = get<HTMLInputElement>('signal')
  const snr = get<HTMLInputElement>('snr')
  const receiver = get<HTMLSelectElement>('receiver')
  const reveal = get<HTMLButtonElement>('reveal')
  const error = get('error')
  let revealed = false

  signal.addEventListener('change', () => dispatch({ type: 'change', settings: { signal: signal.checked } }))
  snr.addEventListener('input', () => dispatch({ type: 'change', settings: { snrDb: Number(snr.value) } }))
  receiver.addEventListener('change', () =>
    dispatch({ type: 'change', settings: { receiver: receiver.value === 'flat' ? 'flat' : 'uneven' } }),
  )
  get('new').addEventListener('click', () => dispatch({ type: 'newRun', seed: randomSeed() }))
  reveal.addEventListener('click', () => dispatch({ type: revealed ? 'back' : 'reveal' }))

  return (s, transitioning) => {
    const ready = !s.busy && s.result !== null
    revealed = s.view === 'reveal'
    signal.checked = s.settings.signal
    snr.value = String(s.settings.snrDb)
    snr.disabled = !s.settings.signal
    receiver.value = s.settings.receiver
    get('strength').textContent = `${s.settings.snrDb} dB`
    snr.setAttribute('aria-valuetext', `${s.settings.snrDb} dB`)
    get('seed').textContent = `Seed ${s.settings.seed}.`
    get('caption').textContent = s.error ? '' : captionFor(s, transitioning)
    get('spectrum').textContent = ready ? spectrumVerdict(s.result!) : '...'
    get('rhythm').textContent = ready && !transitioning ? rhythmText(s) : '...'
    error.hidden = !s.error
    error.textContent = s.error ?? ''
    reveal.disabled = !ready
    reveal.textContent = revealed ? 'Back' : 'Reveal'
    root.classList.toggle('busy', s.busy)
  }
}

export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000
}
