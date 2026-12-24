import { DETECTED } from './dsp/detect'
import { randomSeed } from './page'
import type { Action, State } from './state'
import { voyagerVerdict, type VoyagerResult, type VoyagerSettings } from './voyager'

type VState = State<VoyagerSettings, VoyagerResult>
type VAction = Action<VoyagerSettings, VoyagerResult>

const TEMPLATE = `
  <dl aria-live="polite">
    <dt>Rhythm detector</dt><dd data-id="rhythm"></dd>
    <dt>Squaring detector</dt><dd data-id="squaring"></dd>
  </dl>
  <p class="error" data-id="error" role="alert" hidden></p>
  <div class="controls">
    <div class="slider"><label for="v-noise">Added noise</label> <output for="v-noise" data-id="amount"></output>
      <input type="range" id="v-noise" data-id="noise" min="0" max="16" step="1"></div>
    <button type="button" data-id="new">New noise</button>
    <button type="button" class="primary" data-id="reveal"></button>
  </div>
  <p class="note">Voyager 1's telemetry, received by the Green Bank Telescope on 30 December 2015, about 20 billion km
    from Earth. It is a human spacecraft.</p>
  <details>
    <summary>About this recording</summary>
    <p>The hump in the middle is the spacecraft's data signal. It is strong here, so nothing is hidden until you add
      noise. Added noise is simulated; the recording under it is real. We haven't identified the two sharp peaks beside
      the hump, but they are in the raw telescope data too.</p>
    <p>This is a small extract, 22.5 seconds long. Its author had already cut it down to this signal and removed the
      slow drift in frequency. We trim it to the flat part of the band.</p>
    <p>Recording: Breakthrough Listen. Extract:
      <a href="https://destevez.net/2021/09/decoding-voyager-1/">Daniel Estévez</a>,
      <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
  </details>
`

export const VOYAGER_GAIN = 1

export function voyagerCaption(s: VState, transitioning: boolean): string {
  if (s.error) return ''
  if (transitioning) return 'Transition: animation only'
  if (s.busy) return 'Working...'
  if (s.view === 'reveal') return 'Rhythm frequency per second, mirror images combined. Tall spikes are cut off'
  return 'Frequency in hertz from the signal\'s centre. Orange line: average of all rows. Tall spikes are cut off'
}

export function voyagerBadge(s: VState): string {
  return s.settings.noise > 0 ? 'RECORDED + SIMULATED NOISE' : 'RECORDED'
}

/** Builds the Voyager 1 tab's panel and returns a function that updates it. */
export function mountVoyagerUi(
  root: HTMLElement,
  dispatch: (a: VAction) => void,
): (s: VState, transitioning: boolean) => void {
  root.innerHTML = TEMPLATE
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`[data-id="${id}"]`)!
  const noise = get<HTMLInputElement>('noise')
  const reveal = get<HTMLButtonElement>('reveal')
  let revealed = false

  noise.addEventListener('input', () => dispatch({ type: 'change', settings: { noise: Number(noise.value) } }))
  get('new').addEventListener('click', () => dispatch({ type: 'newRun', seed: randomSeed() }))
  reveal.addEventListener('click', () => dispatch({ type: revealed ? 'back' : 'reveal' }))

  return (s, transitioning) => {
    const result = s.busy ? null : s.result
    const show = (text: (r: VoyagerResult) => string) =>
      !result || transitioning ? '...' : s.view === 'reveal' ? text(result) : 'Not run yet.'
    revealed = s.view === 'reveal'
    const amount = s.settings.noise === 0 ? 'None' : `${s.settings.noise}x the recording`
    noise.value = String(s.settings.noise)
    noise.setAttribute('aria-valuetext', amount)
    get('amount').textContent = amount
    const again = get<HTMLButtonElement>('new')
    again.disabled = s.settings.noise === 0 && !s.error
    again.textContent = s.error ? 'Try again' : 'New noise'
    get('rhythm').textContent = show(voyagerVerdict)
    get('squaring').textContent = show((r) => (r.squaring > DETECTED ? 'Signal found.' : 'Nothing found.'))
    get('error').hidden = !s.error
    get('error').textContent = s.error ?? ''
    reveal.disabled = !result
    reveal.textContent = revealed ? 'Back' : 'Reveal'
  }
}
