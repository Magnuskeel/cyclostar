# Cyclostar Stage 1: design

Status: approach approved by the owner on 2026-12-24. Items marked *(my call)* were filled in while writing this up.

## Why

Digital transmissions have a hidden rhythm, the symbol rate, even when their spectrum looks like plain noise.
Cyclostar shows that in a sci-fi looking browser app where everything that carries meaning is really computed.

The first idea said the signal "cannot be seen" in the spectrum. That is untrue with a steady receiver: averaging the
spectrum shows it easily. The true story, and the one this stage tells: **a bump in the spectrum could come from the
receiver itself; a rhythm can't.**

## What the user sees

1. **The Static.** A flowing 3D terrain made from the spectrum of simulated samples, with the averaged spectrum drawn
   as a line. The receiver is uneven, so it makes bumps of its own, and you can't tell which bump is a signal.
2. **The Reveal.** The same samples go through the rhythm detector. The terrain collapses into one line and a single
   spike rises at the symbol rate. With no signal present, no spike rises and the app says so.
3. **Honesty switch.** With a flat receiver, the averaged spectrum shows the signal without any rhythm detector, and
   the app says that too.

```
+--------------------------------------------------------------+
| CYCLOSTAR                                        [SIMULATED] |
|                                                              |
|            /\  .  /\/\   .  /\    . terrain /\               |
|        /\/  \/\/\/    \/\/\/  \/\/\/\/\/\/\/  \/\            |
|      ------- averaged spectrum line ------------             |
|                                                              |
| Averaged spectrum: Can't tell. This receiver makes bumps of  |
|                    its own.                                  |
| Rhythm detector:   not run yet                               |
|                                                              |
| Signal [on]  Strength [-13 dB]  Receiver [uneven|flat]       |
| [New run]  [Reveal]                                          |
| Test signal made by this app. Not a telescope recording.     |
+--------------------------------------------------------------+
```

## Rules

- Every moving thing comes from computed values. The one exception is the collapse between two computed views, which is
  captioned "Transition: animation only" while it plays.
- `SIMULATED` is always on screen. Nothing suggests that aliens were found.
- Never choose flattering data: "New run" draws a random seed, and the seed is shown.
- Credit SetiYeti, seti-cookbook and Breakthrough Listen's 2023 paper. Don't claim to be first. Don't copy SetiYeti or
  SignalScope code, since neither shows a licence.

## Numbers

| Setting | Value |
|---|---|
| Samples per run | 2^20 |
| Signal | QPSK, rolloff 0.35, carrier offset 0.03 cycles/sample |
| Samples per symbol | random per run, 2.05 to 2.25; the detector isn't told |
| Strength (signal/noise power in the channel) | default -13 dB, range -20 to -8, step 0.5 |
| Uneven receiver (power gain) | `1 + 0.1*cos(2*pi*(f*c + p))`, c random in 0.5 to 3, p random in 0 to 1 |
| Detection rule | score > 2, meaning a 1% false-alarm chance per search |
| Averaged-spectrum rule, flat receiver only | 16 bins, `(max-min)/mean*sqrt(n/16)` > 8 means visible |

## What was measured

Simulation, 2026-12-24, using `hidden_rhythm.py` and variants of it.

- A direct port would be unreliable. When the tone falls between two frequency bins it weakens, and the default signal
  was found in only 17 and 18 of 24 runs (uneven and flat receiver).
- Padding the detector's transform to twice the length fixes this: 24 of 24 at -13 dB and 20 of 24 at -14 dB, both with
  the uneven receiver. False alarms at 2^14 samples were 1.1% (flat) and 1.0% (uneven) in 1,500 runs each.
  **The app uses this version**, so it is slightly more sensitive than the brief's table.
- Averaged-spectrum statistic, flat receiver: 6.6 at most in 1,000 empty runs at 2^14 samples and 5.5 at most in 24
  empty runs at 2^20; 25.5 at least with a -13 dB signal. Hence the threshold of 8. At -20 dB it is borderline (6.5 to 9.4).
- Uneven receiver at 2^20: 35.5 to 49.2 empty, 22.8 to 76.2 with a -13 dB signal. The ranges overlap.
- A plain JavaScript FFT here took 74 ms at 2^20 and 180 ms at 2^21, so a run should take a few seconds.

Limits: the ripple is one smooth shape, chosen by us. How uneven real receivers are is still unknown, so the app makes
no claim that this method beats others on real data.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Uneven receiver plus honesty switch (picked)** | True, and shows when each method wins. Needs a little more explaining |
| Keep "the signal cannot be seen" | Simplest story, but false with a flat receiver |
| Lead with the squaring detector | More sensitive, but only works for BPSK-type signals |

## How it is built

- TypeScript, Vite and Three.js in `app/`. No server. Signal processing runs in a Web Worker so the picture stays smooth.
- The Python stays as the reference. A script exports test data, and the TypeScript detector must match it.
- *(my call)* The reveal shows frequencies f and 1-f folded together, because the tone and its mirror image would
  otherwise look like two spikes. The axis is labelled.
- *(my call)* Changing a control keeps the seed, so only that one thing changes. "New run" changes the seed.
- *(my call)* With the system's reduced-motion setting on, the terrain stands still and the reveal is instant.

## Not in this stage

The detector race, real recordings, other signal types, sound, accounts, and publishing the site. For Stage 3, the
[Voyager 1 write-up](https://destevez.net/2021/09/decoding-voyager-1/) links a 127 MB extract, so the 16 GB file isn't
needed. Voyager's carrier is plainly visible: use it to test the detector on a known 320-baud signal, not as a hidden one.

## Done when

- The TypeScript detector matches the Python reference.
- The default signal is found, an empty run stays empty, and the flat-receiver switch shows the plain spectrum winning.
- The app has been run in a real browser at desktop and phone size, with no console errors.
