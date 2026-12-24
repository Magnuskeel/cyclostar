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

**All data is simulated in your browser.** Nothing here is a telescope recording.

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

## Limits

- In simulation, the default signal (-13 dB) was found in 24 of 24 runs, and false alarms were about 1%.
- The uneven receiver is one smooth shape that we chose. How uneven real receivers are is still unknown, so this does
  not show that the method beats others on real data.

## Credits

This kind of search is not new. See
[Breakthrough Listen's 2023 paper](https://arxiv.org/abs/2305.18527),
[SetiYeti](https://github.com/ephemara/SetiYeti) and
[seti-cookbook](https://github.com/Felbs/seti-cookbook).
