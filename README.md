# Cyclostar

A browser app that shows how a digital radio signal can be found by its hidden rhythm.

Digital transmissions repeat at a steady pace, the symbol rate. A bump in the spectrum could come from the receiver
itself. A rhythm can't.

1. **The Static:** a 3D terrain made from the spectrum of noise, a weak signal and an uneven receiver. You can't tell
   which bump is the signal.
2. **The Reveal:** the same samples go through a rhythm detector, and one spike rises at the symbol rate.
3. **The honest part:** switch to a flat receiver, and the plain averaged spectrum shows the signal without any of this.
4. **The Race:** three detectors get the same samples while you change the signal's type, strength and length. Which one
   wins depends mostly on how well the receiver's level is known.
5. **Voyager 1:** the same detector on a real recording of the spacecraft. It finds the true rate, 320 symbols per
   second. Add noise to see when it fails.

The first two tabs use data simulated in your browser. The Voyager 1 tab uses a real telescope recording. The badge at
the top right always says which.

## Run it

Needs Node.js 22.12 or later.

```
cd app
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Quick tests |
| `npm run test:slow` | Full-size runs and the false-alarm rate (about 40 seconds) |
| `npm run build` | Type check and build into `app/dist` |

`hidden_rhythm.py` is the Python reference. The app's detector must match `fine_rhythm()` in `make_fixtures.py`. To
rebuild that test data, run `python make_fixtures.py` from the repo root (needs NumPy and SciPy).
`check_raw_recording.py` repeats the checks on raw telescope data, which it downloads.

## Limits

- In simulation, the default signal (-13 dB) was found in 24 of 24 runs, and false alarms were about 1%.
- On 6,436 bands of real telescope noise, both the rhythm and squaring detectors gave about 1% false alarms.
- This does not show that the rhythm detector beats plain power. In the one recording we checked, the receiver was steady
  enough to favour plain power. What the rhythm adds is proof that a bump is a digital transmission. Details:
  [Stage 3 notes](docs/superpowers/specs/2026-12-24-cyclostar-stage-3-design.md).
- The uneven receiver in The Reveal is one smooth shape that we chose.

## Credits

The Voyager 1 recording is from Breakthrough Listen and the Green Bank Telescope. The extract is by
[Daniel Estévez](https://destevez.net/2021/09/decoding-voyager-1/), under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

This kind of search is not new. See
[Breakthrough Listen's 2023 paper](https://arxiv.org/abs/2305.18527),
[SetiYeti](https://github.com/ephemara/SetiYeti) and
[seti-cookbook](https://github.com/Felbs/seti-cookbook).
