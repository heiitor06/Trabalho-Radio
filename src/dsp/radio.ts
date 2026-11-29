// Porte em TypeScript de prototipo/sinal.js. Cada conta é a mesma, na mesma ordem:
// tests/dsp-equivalencia.test.ts compara as saídas com o original, bit a bit.
// A estação AM usa DSB-SC; a FM codifica o áudio na variação de fase.

export interface Spectrum {
  real: Float64Array
  imag: Float64Array
}

export interface Mix extends Spectrum {
  /** A soma das duas transmissões no tempo. */
  samples: Float64Array
}

const fs = 48000
const size = 262144
const carriers = [8000, 16000] as const
const bandwidth = 3000
const tau = 2 * Math.PI
const halfBands = [bandwidth, 4000] as const
const deviation = 600
// Cada frase é tratada como periódica pela DFT. A portadora FM ocupa
// o bin mais próximo de 16 kHz para fechar a fase na emenda da frase.
const fmCarrier = (Math.round((carriers[1] * size) / fs) * fs) / size

function fft(real: Float64Array, imag: Float64Array, inverse = false): void {
  const n = real.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const r = real[i]
      real[i] = real[j]
      real[j] = r
      const m = imag[i]
      imag[i] = imag[j]
      imag[j] = m
    }
  }
  for (let span = 2; span <= n; span *= 2) {
    const angle = (inverse ? tau : -tau) / span
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    for (let start = 0; start < n; start += span) {
      let wr = 1
      let wi = 0
      for (let k = start; k < start + span / 2; k++) {
        const j = k + span / 2
        const r = wr * real[j] - wi * imag[j]
        const v = wr * imag[j] + wi * real[j]
        real[j] = real[k] - r
        imag[j] = imag[k] - v
        real[k] += r
        imag[k] += v
        const next = wr * c - wi * s
        wi = wr * s + wi * c
        wr = next
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) {
    real[i] /= n
    imag[i] /= n
  }
}

const frequency = (k: number) => (Math.min(k, size - k) * fs) / size

/** Passa-baixas por FFT: zera tudo acima de 3 kHz (e o espelho negativo) e volta ao tempo. */
function lowpass(samples: Float64Array): void {
  const imag = new Float64Array(size)
  fft(samples, imag)
  for (let k = 0; k < size; k++) if (frequency(k) > bandwidth) samples[k] = imag[k] = 0
  fft(samples, imag, true)
}

/** Modula as duas mensagens, soma amostra a amostra e calcula a FFT da mistura. */
function transmit(a: ArrayLike<number>, b: Float64Array): Mix {
  const real = new Float64Array(size)
  const imag = new Float64Array(size)
  const dc = b.reduce((sum, sample) => sum + sample, 0) / size
  let fmPhase = 0
  for (let i = 0; i < size; i++) {
    fmPhase += (tau * (fmCarrier + deviation * (b[i] - dc))) / fs
    real[i] = a[i] * Math.cos((tau * carriers[0] * i) / fs) + 0.4 * Math.cos(fmPhase)
  }
  const samples = real.slice()
  fft(real, imag)
  return { real, imag, samples }
}

/** Máscara da estação: conserva os coeficientes da faixa (e o espelho negativo), zera o resto. */
function selectBand(mix: Spectrum, id: number): Spectrum {
  const fc = carriers[id]
  const real = mix.real.slice()
  const imag = mix.imag.slice()
  for (let k = 0; k < size; k++) if (Math.abs(frequency(k) - fc) > halfBands[id]) real[k] = imag[k] = 0
  return { real, imag }
}

/** IFFT da faixa escolhida e demodulação (AM coerente ou FM por diferença de fase). */
function demodulate({ real, imag }: Spectrum, id: number, radioSamples?: Float32Array): Float32Array {
  const fc = carriers[id]
  if (id === 1) {
    // Espectro analítico: a parte real da inversa é o sinal passa-faixa;
    // o par em quadratura permite medir o avanço de fase entre amostras.
    for (let k = 1; k < size / 2; k++) {
      real[k] *= 2
      imag[k] *= 2
    }
    real.fill(0, size / 2)
    imag.fill(0, size / 2)
  }
  fft(real, imag, true)
  if (radioSamples) radioSamples.set(real)
  if (id === 1) {
    const lastReal = real[size - 1]
    for (let i = size - 1; i >= 0; i--) {
      const previousReal = i ? real[i - 1] : lastReal
      const previousImag = imag[(i + size - 1) % size]
      const dot = real[i] * previousReal + imag[i] * previousImag
      const cross = imag[i] * previousReal - real[i] * previousImag
      real[i] = ((Math.atan2(cross, dot) * fs) / tau - fmCarrier) / deviation
    }
  } else {
    for (let i = 0; i < size; i++) real[i] *= 2 * Math.cos((tau * fc * i) / fs)
  }
  lowpass(real)
  return Float32Array.from(real)
}

function receive(mix: Spectrum, id: number): Float32Array {
  return demodulate(selectBand(mix, id), id)
}

// FFT local com janela de Hann, calibrada para uma senoide de amplitude 1.
const frameSize = 2048
const hann = Float64Array.from({ length: frameSize }, (_, i) => 0.5 - 0.5 * Math.cos((tau * i) / frameSize))

/** Magnitudes da FFT de 2.048 amostras centrada em `sampleIndex` (metade positiva). */
function analyze(samples: ArrayLike<number>, sampleIndex: number): Float64Array {
  const real = new Float64Array(frameSize)
  const imag = new Float64Array(frameSize)
  for (let i = 0; i < frameSize; i++) {
    const index = (sampleIndex + i - frameSize / 2 + samples.length) % samples.length
    real[i] = samples[index] * hann[i]
  }
  fft(real, imag)
  const magnitude = new Float64Array(frameSize / 2)
  for (let k = 0; k < magnitude.length; k++) magnitude[k] = (Math.hypot(real[k], imag[k]) * 4) / frameSize
  magnitude[0] /= 2
  return magnitude
}

/** Frequência mais forte até 3 kHz, com interpolação parabólica; null no silêncio. */
function peakHz(magnitudes: Float64Array): number | null {
  let peak = 1
  for (let k = 2; k <= Math.floor((bandwidth * frameSize) / fs); k++) if (magnitudes[k] > magnitudes[peak]) peak = k
  if (magnitudes[peak] < 0.0005) return null
  const a = Math.log(magnitudes[peak - 1] + 1e-12)
  const b = Math.log(magnitudes[peak] + 1e-12)
  const c = Math.log(magnitudes[peak + 1] + 1e-12)
  const shift = (a - c) / (2 * (a - 2 * b + c))
  return ((peak + (Number.isFinite(shift) ? Math.max(-0.5, Math.min(0.5, shift)) : 0)) * fs) / frameSize
}

export const RadioDSP = {
  fs,
  size,
  carriers,
  bandwidth,
  halfBands,
  deviation,
  fmCarrier,
  frameSize,
  lowpass,
  transmit,
  selectBand,
  demodulate,
  receive,
  analyze,
  peakHz,
}
