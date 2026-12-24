"""Write test data for the TypeScript detector in app/. Run from the repo root: python make_fixtures.py"""
import json
import numpy as np
from hidden_rhythm import line_stat, linear, noise


def fine_rhythm(x):
    """rhythm() on a transform of twice the length, so a tone between two bins is not weakened."""
    n = len(x); r = []
    for l in (0, 1, 2):
        y = np.zeros(2*n, complex); y[:n-l] = x[l:]*np.conj(x[:n-l]); r.append(line_stat(y))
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
