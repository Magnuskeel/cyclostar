# Project brief (working name: Cyclostar)

Read this first. It carries over what was learned before the move to Claude Code.

## Working rules
- Give a proposal first. Do not build until the owner approves it. Stage 1 was approved on 2026-12-24: see `docs/superpowers/specs/2026-12-24-cyclostar-stage-1-design.md` and the plan in `docs/superpowers/plans/`. Stages 2 and 3 were requested the same day; each has a design doc in the same folder.
- Be direct, say what is wrong early, and check whether something already exists before building it.

## Goal
A visually heavy, sci-fi looking app that shows how a digital radio signal hidden in noise can be found.
Digital transmissions have a hidden rhythm (the symbol rate) even when their spectrum looks like plain noise.

## App (all three stages approved)
- Runs in the browser with no server: TypeScript, Vite, Three.js, signal processing in a Web Worker. Can be hosted on GitHub Pages.
- Scene 1, The Static: a flowing 3D terrain made from the live spectrum. The receiver makes bumps of its own, so you can't tell which bump is a signal.
- Scene 2, The Reveal: the same samples go through the detector, the terrain collapses, and one spike rises at the symbol rate.
- Scene 3, The Race: the detectors run side by side on the same data while the user changes strength, length and signal type.
- Rule: every moving thing on screen comes from real computed values. Pure decoration is kept separate and labelled. Always show whether data is SIMULATED or RECORDED. Never imply that aliens were found.
- Stage 1: scenes 1 and 2 on simulated data. Stage 2: scene 3 and the full interface. Stage 3: load a real raw Voyager 1 recording.

## Science so far (simulation only)
Faintest signal found half the time, as signal power over noise power in the channel, in dB. Lower is better.
Thresholds are set for a 1% false-alarm chance per search. "Plain" is a total-power detector that already knows the right channel;
its columns are a formula, 10*log10(2.326*sqrt(1/n + e^2)), where e is how uncertain the receiver level is.

| Samples | Plain, perfect receiver | Plain, 0.1% uncertainty | Plain, 1% uncertainty | Rhythm detector (QPSK) | Squaring detector (BPSK) |
|---|---|---|---|---|---|
| 2^14 | -17.4 | -17.4 | -15.3 | -4.9 | -13.8 |
| 2^16 | -20.4 | -20.3 | -16.0 | -8.2 | -16.5 |
| 2^18 | -23.4 | -22.9 | -16.3 | -11.2 | -18.5 |
| 2^20 | -26.4 | -24.9 | -16.3 | -14.3 | -21.0 |
| 2^22 | -29.4 | -25.9 | -16.3 | -17.3 | -24.7 |

Trials per row, top to bottom: 60, 60, 40, 24, 12.
Rhythm detector on other signal types at 2^20 samples (12 trials each):
- qpsk rolloff 0.1: -9.1 dB
- qpsk rolloff 0.9: -17.8 dB
- 16qam 0.35: -14.1 dB
- msk: -13.5 dB

What it means:
- With a perfectly steady receiver the plain detector wins every row.
- With 1% uncertainty, squaring is level or just ahead at 2^16 samples and clearly ahead from 2^18; the rhythm detector is only about 1 dB ahead at 2^22.
- With 0.1% uncertainty, neither had overtaken it by 2^22.
- The kill test: in the raw Voyager 1 recording, neighbouring bands gave the receiver level to better than 0.1%, which favours the plain detector at every length above. One recording only. See the Stage 3 design doc.
- False alarms for the rhythm and squaring detectors stayed between 0.67% and 1.33% in 1,500 trials each, for five receiver types (ideal, uneven, drifting gain, 2-bit, all three).

## Known problems and unfinished work
- `narrowband()` in hidden_rhythm.py is a flawed stand-in: an uneven receiver fools it (18% false alarms). Its numbers are left out. Fix it with a local median, or use real turboSETI.
- Interstellar dispersion and Doppler drift tests were stopped before finishing.
- Real data so far: one recording, Voyager 1 (Stage 3). In the raw file, channels run from high to low frequency (Voyager is in channel 57).
- Band edges fool the rhythm detector: always trim data to the flat part of the band first.

## Prior work to credit and check
- SetiYeti, https://github.com/ephemara/SetiYeti : already runs squaring, fourth-power and spectral-correlation scans on raw Breakthrough Listen data. Its page shows no sensitivity curves, no comparison with a plain detector and no web interface. Do not claim our detector is the first. No licence was seen: do not copy its code.
- seti-cookbook, https://github.com/Felbs/seti-cookbook (MIT): has a small cyclic detector.
- SignalScope SETI, https://github.com/my-pwa-apps/signalscope-seti : browser app with waterfall and 3D star map.
- Breakthrough Listen's 2023 paper, https://arxiv.org/abs/2305.18527 , names this kind of search as a natural next step.
- Raw Voyager 1 recording (about 16 GB): start from https://destevez.net/2021/09/decoding-voyager-1/
