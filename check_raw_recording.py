"""Check the detectors on raw Voyager 1 data from the Green Bank Telescope.

    python check_raw_recording.py fetch  FOLDER CHANNEL   download 11 s of one channel (132 MB)
    python check_raw_recording.py signal FOLDER           find Voyager in channel 57
    python check_raw_recording.py noise  FOLDER           false alarms and receiver level in a channel without Voyager

The file stores its 64 channels from the highest frequency down, with the frequency axis of each one reversed.
"""
import glob, os, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np, scipy.fft as sf, scipy.signal as ss
from make_fixtures import fine_rhythm, fine_squared, trim_band

URL = "https://storage.googleapis.com/gbt_guppi/blc3_guppi_57386_VOYAGER1_0004.0000.raw"
HEADER, BLOCK, CHANNELS, OVERLAP, BLOCKS = 6400, 132251648, 64, 512, 64
RATE = 2929687.5                 # samples per second in one channel
CARRIER = -291500 + 139.5        # Voyager's carrier in channel 57, Hz from the channel's centre


def fetch(folder, channel):
    os.makedirs(folder, exist_ok=True); size = BLOCK//CHANNELS

    def one(i):
        start = i*(HEADER+BLOCK)+HEADER+channel*size
        request = urllib.request.Request(URL, headers={"Range": f"bytes={start}-{start+size-1}"})
        with urllib.request.urlopen(request, timeout=120) as r: data = r.read()
        if len(data) != size: raise IOError(f"block {i}: got {len(data)} bytes, expected {size}")
        with open(f"{folder}/{i:03d}.bin", "wb") as f: f.write(data)
    with ThreadPoolExecutor(8) as pool: list(pool.map(one, range(BLOCKS)))


def load(folder):
    files = sorted(glob.glob(folder+"/*.bin"))[:BLOCKS]
    b = np.concatenate([np.fromfile(f, np.int8).reshape(-1, 2, 2)[:-OVERLAP] for f in files])
    return [(b[:, p, 0]-1j*b[:, p, 1].astype(np.float32)).astype(np.complex64) for p in (0, 1)]


def signal(folder):
    x = load(folder)[0]; t = np.arange(len(x))/RATE; rate = RATE/35
    z = ss.upfirdn(ss.firwin(701, 35e3, fs=RATE), x*np.exp(-2j*np.pi*CARRIER*t), down=35)
    for name, offset in [("Voyager, upper band", 22500), ("Voyager, lower band", -22500), ("empty, +9 kHz", 9000),
                         ("empty, +31 kHz", 31000), ("empty, -12 kHz", -12000), ("empty, -32 kHz", -32000)]:
        m = round(len(z)*700/rate)
        y = trim_band(z*np.exp(-2j*np.pi*offset*np.arange(len(z))/rate), m)
        score, f, _ = fine_rhythm(y)
        print(f"{name}: rhythm score {score:.1f} at {min(f, 1-f)*rate*m/len(z):.3f} per second, squaring {fine_squared(y):.1f}")


def scores(x): return fine_rhythm(x)[0], fine_squared(x)


def noise(folder):
    m = 2**14; jobs = []
    for p, x in enumerate(load(folder)):
        size = len(x); X = sf.fft(x, workers=4)
        bands = lambda m: [X[np.arange(c*m-m//2, c*m+m//2) % size] for c in range(-int(.4*size/m), int(.4*size/m)) if abs(c) > 1]
        jobs += [sf.ifft(b).astype(complex) for b in bands(m)]
        level = np.array([np.mean(np.abs(b)**2) for b in bands(2**18)])
        error = (level[1:-1]/((level[:-2]+level[2:])/2)-1).std(); expected = np.sqrt(1.5/2**18)
        print(f"polarisation {p}: neighbours predict a band's level to {error:.3%}; noise alone gives {expected:.3%}; "
              f"excess {np.sqrt(max(0, error**2-expected**2)):.3%}")
    with ProcessPoolExecutor(8) as pool: r = np.array(list(pool.map(scores, jobs, chunksize=20)))
    print(f"{len(r)} bands of {m} samples: rhythm alarms {np.mean(r[:, 0] > 2):.2%}, squaring alarms {np.mean(r[:, 1] > 2):.2%}")


if __name__ == "__main__":
    command, folder = sys.argv[1:3]
    if command == "fetch": fetch(folder, int(sys.argv[3]))
    else: {"signal": signal, "noise": noise}[command](folder)
