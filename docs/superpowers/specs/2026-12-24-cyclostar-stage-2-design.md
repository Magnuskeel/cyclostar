# Cyclostar Stage 2: The Race

Status: the owner asked for Stage 2, then Stage 3, on 2026-12-24. The choices below were made while building.

## What the user sees

A second tab. Three detectors get the same simulated samples and race: the data doubles from 2^14 samples up to the
chosen length, and each detector's score appears as soon as it is computed. Above 2 is a detection, a 1% false-alarm
chance at that length.

| Detector | How it works | Weakness |
|---|---|---|
| Plain power | Total power in a channel it already knows | Can't see less than the uncertainty in the receiver's level |
| Rhythm | The same detector as The Reveal | Needs a stronger signal |
| Squaring | A line in the squared signal | Only works on BPSK and MSK |

Controls: signal on or off, type (BPSK, QPSK, 16-QAM, MSK), strength (-26 to -4 dB), samples (2^16 to 2^22), and how
well the receiver's level is known (exactly, 0.1%, 1%).

## Choices

- **One race can be luck.** "Run 10 races" and a running count show how often each detector finds the signal.
- **"Found" is strict.** A detector counts as having found the signal from the length where it goes above the line and
  stays there to the end. A lucky crossing that falls back doesn't count.
- **The receiver is honest.** Its real level error is drawn at random from the stated uncertainty, once per race. The
  uneven response from Stage 1 is left out here, to keep to one receiver problem at a time.
- **The starting settings favour squaring** (BPSK, -19 dB, 1%). Choosing "Exactly" makes plain power win, and the
  text says that plain power starts with an advantage: it knows the channel.
- Changing a setting stops the running race and starts a new one with the same seed.

## Checked

- Each detector gave between 1 and 25 false alarms in 1,000 empty runs at 2^14 samples (automated test).
- At -19 dB with 1% uncertainty and 2^20 samples, squaring finds BPSK in at least 5 of 6 runs and plain power in at
  most 3. With an exact level, plain power finds it in 6 of 6 at 2^18 (automated tests).
