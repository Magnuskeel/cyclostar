export interface Cx {
  re: Float64Array
  im: Float64Array
}

export function cx(n: number): Cx {
  return { re: new Float64Array(n), im: new Float64Array(n) }
}

const tables = new Map<number, { cos: Float64Array; sin: Float64Array }>()

function twiddles(n: number) {
  let t = tables.get(n)
  if (!t) {
    t = { cos: new Float64Array(n / 2), sin: new Float64Array(n / 2) }
    for (let i = 0; i < n / 2; i++) {
      t.cos[i] = Math.cos((2 * Math.PI * i) / n)
      t.sin[i] = -Math.sin((2 * Math.PI * i) / n)
    }
    tables.set(n, t)
  }
  return t
}

/** In-place forward transform. The length must be a power of two. */
export function fft({ re, im }: Cx): void {
  const n = re.length
  if (n < 1 || (n & (n - 1)) !== 0 || im.length !== n) {
    throw new RangeError(`FFT length must be a power of two, got ${n}`)
  }
  if (n === 1) return
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const a = re[i]
      re[i] = re[j]
      re[j] = a
      const b = im[i]
      im[i] = im[j]
      im[j] = b
    }
  }
  const { cos, sin } = twiddles(n)
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1
    const step = n / len
    for (let i = 0; i < n; i += len) {
      for (let k = 0, w = 0; k < half; k++, w += step) {
        const a = i + k
        const b = a + half
        const x = re[b] * cos[w] - im[b] * sin[w]
        const y = re[b] * sin[w] + im[b] * cos[w]
        re[b] = re[a] - x
        im[b] = im[a] - y
        re[a] += x
        im[a] += y
      }
    }
  }
}

/** In-place inverse transform, scaled by 1/n. */
export function ifft(x: Cx): void {
  // Swapping the real and imaginary parts turns a forward transform into an inverse one.
  fft({ re: x.im, im: x.re })
  const n = x.re.length
  for (let i = 0; i < n; i++) {
    x.re[i] /= n
    x.im[i] /= n
  }
}

/** Forward transform of any length (Bluestein's method). */
export function dft(x: Cx): Cx {
  const m = x.re.length
  let size = 1
  while (size < 2 * m - 1) size *= 2
  const cos = new Float64Array(m)
  const sin = new Float64Array(m)
  for (let k = 0; k < m; k++) {
    const angle = (Math.PI * ((k * k) % (2 * m))) / m
    cos[k] = Math.cos(angle)
    sin[k] = Math.sin(angle)
  }
  const a = cx(size)
  const b = cx(size)
  for (let k = 0; k < m; k++) {
    a.re[k] = x.re[k] * cos[k] + x.im[k] * sin[k]
    a.im[k] = x.im[k] * cos[k] - x.re[k] * sin[k]
    b.re[k] = cos[k]
    b.im[k] = sin[k]
    if (k > 0) {
      b.re[size - k] = cos[k]
      b.im[size - k] = sin[k]
    }
  }
  fft(a)
  fft(b)
  for (let k = 0; k < size; k++) {
    const re = a.re[k] * b.re[k] - a.im[k] * b.im[k]
    a.im[k] = a.re[k] * b.im[k] + a.im[k] * b.re[k]
    a.re[k] = re
  }
  ifft(a)
  const out = cx(m)
  for (let k = 0; k < m; k++) {
    out.re[k] = a.re[k] * cos[k] + a.im[k] * sin[k]
    out.im[k] = a.im[k] * cos[k] - a.re[k] * sin[k]
  }
  return out
}
