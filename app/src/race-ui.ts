import { randomSeed } from './page'
import { foundFrom, LANES, type RaceSettings } from './race'
import { count, LANE_NAMES, raceVerdict, type RaceAction, type RaceState } from './race-state'

const TEMPLATE = `
  <p class="verdict" data-id="verdict" aria-live="polite"></p>
  <table>
    <thead><tr><th scope="col">Detector</th><th scope="col">This race</th><th scope="col" data-id="tally"></th></tr></thead>
    <tbody>${LANES.map(
      (lane) => `<tr class="${lane}"><th scope="row">${LANE_NAMES[lane]}</th>
        <td data-id="${lane}"></td><td data-id="${lane}-tally"></td></tr>`,
    ).join('')}</tbody>
  </table>
  <p class="error" data-id="error" role="alert" hidden></p>
  <div class="controls">
    <label class="check"><input type="checkbox" data-id="signal"> Signal</label>
    <label>Type
      <select data-id="type">
        <option value="bpsk">BPSK</option>
        <option value="qpsk">QPSK</option>
        <option value="16qam">16-QAM</option>
        <option value="msk">MSK</option>
      </select></label>
    <div class="slider"><label for="race-snr">Strength</label> <output for="race-snr" data-id="strength"></output>
      <input type="range" id="race-snr" data-id="snr" min="-26" max="-4" step="1"></div>
    <label>Samples
      <select data-id="size">
        <option value="16">65,536</option>
        <option value="18">262,144</option>
        <option value="20">1,048,576</option>
        <option value="22">4,194,304 (slow)</option>
      </select></label>
    <label>Receiver level known to
      <select data-id="steadiness">
        <option value="0">Exactly</option>
        <option value="0.001">0.1%</option>
        <option value="0.01">1%</option>
      </select></label>
    <button type="button" data-id="one">New race</button>
    <button type="button" class="primary" data-id="ten">Run 10 races</button>
  </div>
  <p class="note">Test signal made by this app. Not a telescope recording. <span data-id="seed"></span></p>
  <details>
    <summary>About the race</summary>
    <p>All three detectors get the same samples. Each has its own 1% limit for false alarms at every length, so one
      race can still be luck: run ten to compare them.</p>
    <p><strong>Plain power</strong> measures total power. It already knows which channel to look in, which is an
      advantage. It can't see anything smaller than the uncertainty in the receiver's level.
      In the real recording behind the Voyager 1 tab, neighbouring frequencies predicted that level to about 0.1%.</p>
    <p><strong>Rhythm</strong> looks for the symbol rate and works on every type here.</p>
    <p><strong>Squaring</strong> looks for a line in the squared signal. It works on BPSK and MSK, not on QPSK or
      16-QAM.</p>
  </details>
`

export const RACE_CAPTION =
  'Samples used, doubling each step. Height: detector score, cut off at 12. Orange line: 1% false-alarm level'

/** Builds the Race tab's panel and returns a function that updates it. */
export function mountRaceUi(root: HTMLElement, dispatch: (a: RaceAction) => void): (s: RaceState) => void {
  root.innerHTML = TEMPLATE
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`[data-id="${id}"]`)!
  const signal = get<HTMLInputElement>('signal')
  const snr = get<HTMLInputElement>('snr')
  const type = get<HTMLSelectElement>('type')
  const size = get<HTMLSelectElement>('size')
  const steadiness = get<HTMLSelectElement>('steadiness')
  const change = (settings: Partial<RaceSettings>) => dispatch({ type: 'change', settings })
  const showStrength = (value: string) => {
    get('strength').textContent = `${value} dB`
    snr.setAttribute('aria-valuetext', `${value} dB`)
  }

  signal.addEventListener('change', () => change({ signal: signal.checked }))
  // Every step would restart the race, so wait until the slider is let go.
  snr.addEventListener('input', () => showStrength(snr.value))
  snr.addEventListener('change', () => change({ snrDb: Number(snr.value) }))
  type.addEventListener('change', () => change({ type: type.value as RaceSettings['type'] }))
  size.addEventListener('change', () => change({ size: Number(size.value) }))
  steadiness.addEventListener('change', () => change({ steadiness: Number(steadiness.value) }))
  get('one').addEventListener('click', () => dispatch({ type: 'run', seed: randomSeed(), queued: 0 }))
  get('ten').addEventListener('click', () => dispatch({ type: 'run', seed: randomSeed(), queued: 9 }))

  let shown: RaceSettings | null = null
  return (s) => {
    // Redraw the controls only when settings change, so progress never moves a slider being dragged.
    if (s.settings !== shown) {
      shown = s.settings
      signal.checked = s.settings.signal
      snr.value = String(s.settings.snrDb)
      snr.disabled = type.disabled = !s.settings.signal
      type.value = s.settings.type
      size.value = String(s.settings.size)
      steadiness.value = String(s.settings.steadiness)
      showStrength(snr.value)
      get('seed').textContent = `Seed ${s.settings.seed}.`
    }
    get('verdict').textContent = s.error
      ? ''
      : raceVerdict(s) + (s.queued ? ` ${s.queued} more to run.` : '')
    get('tally').textContent = `Found in ${s.tally.runs} ${s.tally.runs === 1 ? 'race' : 'races'}`
    for (const lane of LANES) {
      const from = foundFrom(s.points, lane)
      get(lane).textContent = s.points.length === 0 ? '...' : from === null ? 'Not found' : `From ${count(from)} samples`
      get(`${lane}-tally`).textContent = s.tally.runs ? String(s.tally[lane]) : '-'
    }
    get('error').hidden = !s.error
    get('error').textContent = s.error ?? ''
  }
}
