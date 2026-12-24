"""Stage 1: look for the hidden symbol rhythm of digital signals in complex voltage data.
SNR here = signal power / noise power inside the analysed channel."""
import numpy as np, scipy.fft as sf
from scipy.stats import norm

def noise(n, rng):
    return ((rng.standard_normal(n, np.float32) + 1j*rng.standard_normal(n, np.float32))*np.float32(.5**.5)).astype(np.complex64)

def rrc_amp(f, beta):                      # root-raised-cosine amplitude, f in symbol rates
    a = np.abs(f); out = np.zeros_like(a); lo, hi = (1-beta)/2, (1+beta)/2
    out[a <= lo] = 1; m = (a > lo) & (a < hi)
    out[m] = np.cos(np.pi/(2*beta)*(a[m]-lo)); return out

def linear(n, rng, mod="qpsk", beta=.35, sps=2.13, cfo=.03, disp=0.):
    """Unit-power PSK/QAM. disp = delay across one symbol rate of bandwidth, in symbols."""
    n2 = sf.next_fast_len(int(n*1.05)); m = int(round(n2/sps))
    if mod == "bpsk": a = rng.choice([-1., 1.], m).astype(complex)
    elif mod == "qpsk": a = np.exp(1j*(np.pi/4+np.pi/2*rng.integers(0, 4, m)))
    elif mod == "16qam":
        l = np.array([-3, -1, 1, 3])/10**.5; a = l[rng.integers(0, 4, m)] + 1j*l[rng.integers(0, 4, m)]
    A = sf.fft(a); k = np.arange(-(n2//2), n2-n2//2); f = k/m
    X = np.zeros(n2, np.complex64); g = rrc_amp(f, beta); on = g > 0
    X[k[on] % n2] = A[k[on] % m]*g[on]*np.exp(-1j*np.pi*disp*f[on]**2)
    x = sf.ifft(X)[:n]; x *= np.exp(2j*np.pi*cfo*np.arange(n)+2j*np.pi*rng.random())
    return (x/np.sqrt(np.mean(np.abs(x)**2))).astype(np.complex64)

def msk(n, rng, sps=2.13, cfo=.03):        # constant-envelope signal
    b = rng.choice([-1., 1.], int(n/sps)+2); t = np.arange(n)/sps; i = t.astype(int)
    c = np.concatenate([[0], np.cumsum(b)])
    return np.exp(1j*np.pi/2*(c[i]+b[i]*(t-i))+2j*np.pi*(cfo*np.arange(n)+rng.random())).astype(np.complex64)

def line_stat(y, lo=.02, block=2048):
    """Strongest spectral line of y over the local background; returns (-log10 of search-wide p, freq)."""
    n = len(y); P = np.abs(sf.fft(y, workers=2))**2; h = P[int(lo*n):n-int(lo*n)]
    k = len(h)//block*block; q = h[:k].reshape(-1, block)
    z = (q/(np.median(q, axis=1, keepdims=True)/np.log(2))).ravel()
    i = int(np.argmax(z)); return (z[i]-np.log(k))/np.log(10), (i+int(lo*n))/n

def rhythm(x, lags=(0, 1, 2)):
    """Symbol-rate search: lines in x(t)x*(t-lag). Unaffected by carrier frequency or slow Doppler drift."""
    r = [line_stat(x[l:]*np.conj(x[:len(x)-l]) if l else np.abs(x)**2) for l in lags]
    b = max(r); return b[0]-np.log10(len(lags)), b[1]

def squared(x):                            # carrier line of two-phase signals
    return line_stat(x*x, lo=0.)

def narrowband(x, navg=16):
    """Stand-in for a zero-drift narrowband search: brightest fine channel after averaging navg spectra."""
    from scipy.stats import gamma
    n = len(x)//navg; P = (np.abs(sf.fft(x[:n*navg].reshape(navg, n), axis=1, workers=2))**2).mean(0)
    z = P.max()/np.median(P); med = gamma.ppf(.5, navg, scale=1/navg)
    return -(gamma.logsf(z*med, navg, scale=1/navg)+np.log(n))/np.log(10)

def energy_pd(E, n, rho, pfa=.01):
    """Chance that total power E is called a detection when the receiver level is only known to a fraction rho."""
    s = np.hypot(1/np.sqrt(n), rho); thr = 1+norm.isf(pfa)*s
    return float(E > thr) if rho == 0 else float(norm.sf((thr/E-1)/rho))
