"""Write test data for the TypeScript detector in app/. Run from the repo root: python make_fixtures.py"""
import json
import numpy as np
from hidden_rhythm import line_stat, linear, noise


def transform_size(n):
    return 2**int(np.ceil(np.log2(2*n)))


def fine_squared(x):
    y = np.zeros(transform_size(len(x)), complex); y[:len(x)] = x*x
    return line_stat(y, lo=0.)[0]


def trim_band(x, m):
    """Keep the middle m frequency bins, as a unit-power signal of m samples."""
    X = np.fft.fft(x); k = np.arange(-(m//2), m-m//2)
    y = np.fft.ifft(X[k % len(x)]); return y/np.sqrt(np.mean(np.abs(y)**2))


def fine_rhythm(x):
    """rhythm() on a transform of at least twice the length, so a tone between two bins is not weakened."""
    n = len(x); size = transform_size(n); r = []
    for l in (0, 1, 2):
        y = np.zeros(size, complex); y[:n-l] = x[l:]*np.conj(x[:n-l]); r.append(line_stat(y))
    b = max(r); return b[0]-np.log10(3), b[1], r.index(b)


def case(name, x):
    score, freq, lag = fine_rhythm(x.astype(np.complex128))
    print(f"{name}: score {score:.3f}, frequency {freq:.5f}, lag {lag}")
    return {"name": name, "score": float(score), "freq": float(freq), "lag": lag,
            "re": [float(v) for v in x.real], "im": [float(v) for v in x.imag]}


if __name__ == "__main__":
    rng = np.random.default_rng(1); n = 4096
    empty = noise(n, rng)
    signal = noise(n, rng) + np.float32(10**(3/20))*linear(n, rng)
    with open("app/test/fixtures/rhythm.json", "w", newline="\n") as f:
        json.dump({"cases": [case("noise only", empty), case("QPSK at +3 dB", signal)]}, f)
        f.write("\n")
    x = trim_band(np.fromfile("app/public/voyager1_sideband.c64", np.complex64).astype(complex), 14848)
    score, freq, lag = fine_rhythm(x)
    print(f"Voyager 1: score {score:.1f}, frequency {freq:.6f}, lag {lag}, squaring {fine_squared(x):.1f}")
    with open("app/test/fixtures/voyager.json", "w", newline="\n") as f:
        json.dump({"score": float(score), "freq": float(freq), "lag": lag, "squaring": float(fine_squared(x))}, f)
        f.write("\n")
