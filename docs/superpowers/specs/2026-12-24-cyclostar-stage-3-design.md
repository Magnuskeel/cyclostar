# Cyclostar Stage 3: Voyager 1

Status: requested by the owner on 2026-12-24, after Stage 2. The owner approved the downloads. The other choices below
were made while building.

## What the user sees

A third tab with a real recording: Voyager 1's telemetry, received by the Green Bank Telescope on 30 December 2015. It
works like The Reveal. The spike rises at 320 symbols per second, the rate Voyager 1 was using. A slider adds simulated
noise until the detectors lose it.

The badge says `RECORDED`, or `RECORDED + SIMULATED NOISE` as soon as noise is added. The text says that Voyager is a
human spacecraft and that its signal is strong here, not hidden.

## The data

- The app ships `voyager1_sideband.c64` (302 KB) by Daniel Estévez, unchanged, under CC BY 4.0. Credit is in the app
  and next to the file.
- Its author had already isolated the signal and removed the drift in frequency.
- It keeps the 512 samples that each raw block repeats, which stretches time by 0.1%. We correct the sample rate for
  that: 319.7 per second becomes 320.0.
- We keep only the middle 658 Hz. The file's empty band edges fooled the rhythm detector into strong false detections.
- Two sharp peaks near ±165 Hz are also in the raw telescope data. We haven't identified them.

## Checked on the raw telescope data

`check_raw_recording.py` reproduces these from the 16.9 GB original, downloading 132 MB per channel. That data has no
clear licence, so it isn't in the repo.

| Check | Result |
|---|---|
| Voyager's two signal bands, 11 s, no drift correction | Found in both at 320.000 per second (scores 56 and 54; 2 is a detection) |
| Four empty patches near Voyager | Nothing found |
| False alarms in 6,436 bands of real noise, 2^14 samples (channels 6 and 7 together) | Rhythm 1.0%, squaring 1.1% (designed for 1%) |
| How well neighbouring bands predict a band's level, 2^18 samples (same channels) | Within 0.06% beyond the noise itself |

## What this says about the open question

The brief left open whether these detectors can beat plain power, because that depends on how steady real receivers
are. In this recording, neighbouring bands gave the level to better than 0.1%. At that steadiness, plain power stayed
ahead of both detectors at every length in the brief's table, up to 2^22 samples.

So **for finding a signal in a known channel, this recording favours plain power**. What the rhythm detector adds is
different: it shows that a bump is a digital transmission, and at what rate. This is one recording from one telescope,
and it assumes the channel is known and its neighbours are empty.
