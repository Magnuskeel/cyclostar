# Cyclostar Stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser app that shows a simulated digital signal as an ambiguous bump in a 3D spectrum terrain, then reveals its symbol rate as one spike.

**Architecture:** Pure signal-processing functions produce one `RunResult` per run inside a Web Worker. The page keeps a small state object and passes results to a Three.js scene and an HTML overlay. The Python code is the reference for the detector.

**Tech Stack:** TypeScript 7.1, Vite 8.4, Vitest 5.1, Three.js 0.188, Python 3.12 with NumPy and SciPy (test data only).

**Spec:** `docs/superpowers/specs/2026-12-24-cyclostar-stage-1-design.md`

## Global Constraints

- App code lives in `app/`. No server and no runtime dependency except `three`.
- Every moving thing comes from computed values; the collapse shows "Transition: animation only" while it plays.
- `SIMULATED` is always visible, as is "Test signal made by this app. Not a telescope recording."
- No wording that suggests aliens were found or that this detector is the first.
- Do not copy code from SetiYeti or SignalScope SETI.
- n = 2^20; QPSK, rolloff 0.35, carrier offset 0.03; samples per symbol random in 2.05 to 2.25.
- Strength default -13 dB, range -20 to -8, step 0.5. Uneven receiver ripple 0.1.
- Detected means score > 2. Visible (flat receiver only) means bump > 8.
- Work on branch `stage-1`. Do not push or publish without the owner's yes: the GitHub repo is public.
- Tests taking more than a few seconds go in `*.slow.test.ts`, run by `npm run test:slow` in parallel files.

## Review Focus

1. No WebGL: a readable message, not a blank page (Task 5).
2. Moving the slider quickly: only the newest settings are shown, never an older result (Task 4).
3. The worker fails, for example from low memory on a phone: an error message, and "New run" works again (Task 4).
4. Signal off, then Reveal: "No rhythm found", with no dramatic spike from auto-scaling (Tasks 3 and 5).
5. Reduced-motion setting on: no flowing terrain, instant reveal (Task 5).

---

### Task 1: Project setup, random numbers and FFT

**Files:**
- Create: `app/package.json`, `app/tsconfig.json`, `app/vite.config.ts`, `app/index.html`, `.gitignore` (`node_modules`, `dist`, `__pycache__`)
- Create: `app/src/dsp/rng.ts`, `app/src/dsp/fft.ts`
- Modify: `CLAUDE.md` (status and Scene 1 wording only)
- Test: `app/test/fft.test.ts`, `app/test/rng.test.ts`

**Interfaces:**
- Produces: `interface Cx { re: Float64Array; im: Float64Array }`
- Produces: `fft(x: Cx): void` in place, power-of-two length, throws `RangeError` otherwise; `ifft(x: Cx): void` scaled by 1/n
- Produces: `dft(x: Cx): Cx` for any length (Bluestein, built on `fft`)
- Produces: `class Rng { constructor(seed: number); uniform(lo?: number, hi?: number): number; int(n: number): number; normal(): number }`

- [ ] **Step 1: Set up the project.** Create branch `stage-1`. Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `test` (Vitest excluding `*.slow.test.ts`), `test:slow` (only those). Set Vite `base: './'`. Commit the lock file.
- [ ] **Step 2: Update `CLAUDE.md`.** Say that Stage 1 is approved, link the spec and this plan, and replace "The signal is in there and cannot be seen" with "The receiver makes bumps of its own, so you can't tell which bump is a signal".
- [ ] **Step 3: Write the failing tests**

```ts
test('fft and dft match a direct sum', () => {
  // direct O(n^2) DFT of Rng(1) normals; n = 64 for fft, n = 45 for dft; every bin within 1e-9
})
test('ifft undoes fft', () => { /* n = 1024, every sample within 1e-12 */ })
test('fft rejects other lengths', () => { expect(() => fft(cx(12))).toThrow(RangeError) })
test('same seed, same numbers', () => { expect(new Rng(7).normal()).toBe(new Rng(7).normal()) })
test('normal has mean 0 and variance 1', () => { /* 100000 draws: |mean| < 0.02, |variance-1| < 0.03 */ })
```

- [ ] **Step 4:** Run `npm test` in `app/`. Expected: FAIL, modules not found.
- [ ] **Step 5: Implement.** Iterative radix-2 FFT with a twiddle table cached per length. In Bluestein, compute the chirp phase from `(k*k) % (2*m)` so it stays exact for m near 10^6. `Rng` is mulberry32 with Box-Muller.
- [ ] **Step 6:** Run `npm test` and `npm run build`. Expected: PASS.
- [ ] **Step 7: Commit** `feat: project setup, seeded random numbers and FFT`

### Task 2: Detector that matches Python

**Files:**
- Create: `make_fixtures.py`, `app/test/fixtures/rhythm.json`, `app/src/dsp/detect.ts`
- Test: `app/test/detect.test.ts`

**Interfaces:**
- Consumes: `Cx`, `fft`
- Produces: `interface Rhythm { score: number; freq: number; lag: 0 | 1 | 2; ridge: Float32Array }`
- Produces: `rhythm(x: Cx): Rhythm`. `ridge` has 1024 columns over folded frequency 0.02 to 0.5; each is the largest line strength z in that column for the winning lag.

- [ ] **Step 1: Write `make_fixtures.py`.** Import `noise`, `linear` and `line_stat` from `hidden_rhythm.py`. The reference detector is:

```python
def fine_rhythm(x):
    n = len(x); r = []
    for l in (0, 1, 2):
        y = np.zeros(2*n, complex); y[:n-l] = x[l:]*np.conj(x[:n-l]); r.append(line_stat(y))
    b = max(r); return b[0]-np.log10(3), b[1], r.index(b)
```

  Save two cases with n = 4096 and `default_rng(1)`: noise only, and noise plus QPSK at +3 dB. Store samples at full float32 precision, plus score, frequency and lag. Convert samples to complex128 before calling `fine_rhythm`.
- [ ] **Step 2: Write the failing tests**

```ts
for (const c of fixture.cases) test(`matches Python: ${c.name}`, () => {
  const r = rhythm(c.x)
  expect(r.score).toBeCloseTo(c.score, 6)
  expect(r.lag).toBe(c.lag)
  expect(Math.min(r.freq, 1 - r.freq)).toBeCloseTo(Math.min(c.freq, 1 - c.freq), 9)
})
test('ridge peak is at the detected frequency', () => {
  // signal case: the largest ridge column contains the folded r.freq
})
```

- [ ] **Step 3:** Run `npm test -- detect`. Expected: FAIL.
- [ ] **Step 4: Implement `rhythm`.** Follow `line_stat` exactly: `lo = 0.02`, blocks of 2048, median as the mean of the two middle values, leftover bins dropped, `score = (z - ln k)/ln 10`, minus `log10(3)` at the end. Frequencies are compared folded because lag 0 is symmetric and rounding decides which mirror wins.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: rhythm detector matching the Python reference`

### Task 3: One simulated run, with verdicts

**Files:**
- Create: `app/src/dsp/signal.ts`, `app/src/dsp/spectrum.ts`, `app/src/run.ts`, `app/src/verdict.ts`
- Test: `app/test/signal.test.ts`, `app/test/verdict.test.ts`, `app/test/run-signal.slow.test.ts`, `app/test/run-empty.slow.test.ts`

**Interfaces:**
- Consumes: `Rng`, `Cx`, `fft`, `ifft`, `dft`, `rhythm`
- Produces: `interface Settings { seed: number; signal: boolean; snrDb: number; receiver: 'uneven' | 'flat' }`
- Produces: `interface RunResult { settings: Settings; n: number; trueRate: number | null; terrain: Float32Array; average: Float32Array; bump: number; rhythm: Rhythm }`
- Produces: `simulate(s: Settings, n?: number): RunResult`, n defaulting to 2^20
- Produces: `qpsk(n: number, rng: Rng): { x: Cx; rate: number }`, unit power, rate in cycles per sample
- Produces: `spectrumVerdict(r: RunResult): string`, `rhythmVerdict(r: RunResult): string`

- [ ] **Step 1: Write the failing tests**

```ts
test('qpsk has unit power', () => { /* n = 2^14: mean |x|^2 within 1e-9 of 1 */ })
test('qpsk rate is in range', () => { /* 20 seeds: 1/2.25 - 1e-3 < rate < 1/2.05 + 1e-3 */ })
test('a setting change keeps the noise', () => {
  // n = 2^14, flat receiver, seed 5: signal off and signal on at -200 dB
  // give terrains equal within 1e-6
})
test('verdict wording', () => {
  // uneven, any bump:            "Can't tell. This receiver makes bumps of its own."
  // flat, bump 8.1:              "Signal visible. A flat receiver doesn't make this bump."
  // flat, bump 8.0:              "Nothing visible."
  // score 2.01, freq 0.5312:     "Rhythm found at 0.4688 cycles per sample."
  // score 2.0:                   "No rhythm found."
})
// run-signal.slow: seeds 1 to 5, defaults (signal on, -13 dB, uneven):
//   score > 2 and folded freq within 2/n of folded trueRate; same seeds, flat: bump > 8
// run-empty.slow: 1000 empty runs at n = 2^14, uneven: between 1 and 25 with score > 2
//   and 5 empty runs at n = 2^20, flat: bump <= 8
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement `qpsk`** like `linear()` in `hidden_rhythm.py`, with these changes: build 2n samples and keep the first n; `m = round(2n/sps)` symbols; `rate = m/(2n)`; use `dft` for the symbols.
- [ ] **Step 4: Implement `simulate`.** Derive separate `Rng`s from the seed for noise, signal and receiver, so one setting never shifts another's numbers. Noise has unit power; signal amplitude is `10^(snrDb/20)`. Apply the receiver last, as `sqrt(gain)` on the full-length FFT.
- [ ] **Step 5: Implement the spectra.** `terrain` is 256 rows by 256 frequency bins, stored row by row, lowest frequency first. At n = 2^20, each row averages 16 transforms of 256 samples; in general `n/65536`, with fewer rows when n is below 65536. Divide by the overall mean, so 1 means average power. `average` is the mean of the rows. `bump` uses 16-bin transforms and the formula in the spec.
- [ ] **Step 6:** Run `npm test` and `npm run test:slow`. Expected: PASS. If a slow test misses its limit, report it; don't change seeds or limits to make it pass.
- [ ] **Step 7: Commit** `feat: simulated run with honest verdicts`

### Task 4: Worker and page state

**Files:**
- Create: `app/src/worker.ts`, `app/src/runner.ts`, `app/src/state.ts`
- Test: `app/test/runner.test.ts`, `app/test/state.test.ts`

**Interfaces:**
- Consumes: `Settings`, `RunResult`, `simulate`
- Produces: worker messages `{ id: number; settings: Settings }` in, `{ id; result: RunResult } | { id; error: string }` out, arrays transferred
- Produces: `class Runner { constructor(makeWorker: () => Worker, onResult: (r: RunResult) => void, onError: (m: string) => void); request(s: Settings): void }`
- Produces: `interface State { settings: Settings; result: RunResult | null; busy: boolean; error: string | null; view: 'static' | 'reveal' }`
- Produces: `reduce(s: State, a: Action): State` with actions `change` (partial settings), `newRun` (seed), `result`, `error`, `reveal`, `back`

- [ ] **Step 1: Write the failing tests** (Runner uses a fake worker)

```ts
test('only the newest request is shown', () => {
  // request A, B, C while A is running: worker receives A then C; onResult is called once, with C
})
test('recovers after a worker crash', () => {
  // fire onerror: onError called once; the next request makes a new worker and its result arrives
})
test('change keeps the seed and returns to static', () => { /* view 'static', busy true, seed same */ })
test('newRun changes only the seed', () => { /* other settings same, view 'static', error null */ })
test('reveal needs a finished run', () => { /* busy or no result: state unchanged */ })
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** One request runs at a time and only the newest waits. On a crash, terminate the worker and create a new one on the next request. The error text is "This run failed. Try New run."
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: background runs that always show the newest settings`

### Task 5: The scene, the controls and the reveal

**Files:**
- Create: `app/src/scene/heights.ts`, `app/src/scene/terrain.ts`, `app/src/ui.ts`, `app/src/main.ts`, `app/src/style.css`
- Modify: `app/index.html`
- Test: `app/test/heights.test.ts`

**Interfaces:**
- Consumes: `State`, `reduce`, `Runner`, `RunResult`, both verdict functions
- Produces: `terrainHeight(power: number): number` and `ridgeHeight(z: number): number`, scene units
- Produces: `class TerrainScene { constructor(canvas: HTMLCanvasElement, reducedMotion: boolean); show(r: RunResult): void; setView(v: 'static' | 'reveal', onDone: () => void): void; resize(): void; dispose(): void }`
- Produces: `mountUi(root: HTMLElement, dispatch: (a: Action) => void): (s: State, transitioning: boolean) => void`

- [ ] **Step 1: Write the failing tests**

```ts
test('scales are fixed, so noise never looks like a spike', () => {
  expect(ridgeHeight(0)).toBe(0)
  expect(ridgeHeight(15)).toBeLessThan(0.35 * ridgeHeight(45))
  expect(ridgeHeight(500)).toBe(ridgeHeight(60))   // capped
  expect(terrainHeight(1)).toBeCloseTo(0.5 * terrainHeight(2), 9)
})
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement the heights.** Both are linear with fixed scales: terrain 1.5 units per unit of mean power, ridge 0.1 units per unit of z, capped at z = 60. Never scale to the data's own maximum.
- [ ] **Step 4: Build the scene.** A 256 by 256 grid whose shader colours by height (deep blue to cyan to white) with Three.js `UnrealBloomPass`. Rows scroll through the run and loop. The averaged spectrum is a brighter line in front, magnified 10 times around its mean and labelled "Average, 10x". Reveal takes 2.5 s: rows merge into one line while heights go from the terrain to `ridge`. No starfield or other decoration.
- [ ] **Step 5: Build the page.** Use the layout and wording in the spec, plus the seed, axis labels ("frequency" and "rhythm frequency, mirror images combined"), and "Working..." while busy. The Reveal button reads "Back" in the reveal view. The rhythm verdict reads "Not run yet" until Reveal. A small "About" section credits the three prior projects in the spec. Controls are native inputs with labels, usable by keyboard. Phone width 375 px: controls stack under the picture.
- [ ] **Step 6: Handle limits.** Without WebGL show "This page needs WebGL, which your browser has turned off or doesn't support." With reduced motion, the terrain stands still and the reveal is instant.
- [ ] **Step 7:** Run `npm test` and `npm run build`. Expected: PASS.
- [ ] **Step 8: Check in a real browser** with `npm run dev`, desktop and 375 px, and save screenshots of each:
  - default run: ambiguous terrain, then one spike, and the frequency in the text matches the spike
  - signal off: no tall spike, "No rhythm found."
  - flat receiver: "Signal visible..."
  - dragging the slider quickly ends on the last value
  - reduced motion on, and WebGL unavailable (temporarily make `getContext` return null)
  - no console errors; note the time from "New run" to result, and report it if above 6 s
- [ ] **Step 9: Commit** `feat: terrain, reveal and controls`

### Task 6: README and final check

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write `README.md`:** what it shows, that the data is simulated, how to run and test it, how to rebuild the fixtures, the measured limits from the spec, and credits.
- [ ] **Step 2:** Follow the README from a fresh clone in a temporary folder. Run `npm ci`, `npm test`, `npm run test:slow` and `npm run build`. Expected: PASS.
- [ ] **Step 3: Commit** `docs: README`
