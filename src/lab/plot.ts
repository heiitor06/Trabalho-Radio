// Porte de plotSignal (prototipo/graficos.js). Eixos, cursor e leituras usam as mesmas
// contas do protótipo; mudam o acabamento visual e a escala automática da etapa Áudio.
import { RadioDSP } from '../dsp/radio'
import { numberBR } from '../lib/format'
import { STATIONS, type StationId } from '../lib/stations'

export const PLOT_LEFT = 52
export const PLOT_RIGHT = 20
export const PROBE_MAX = 1024

const INK = '#9aa6b2'
const GRID = '#1f2830'
const GRID_STRONG = '#2c3842'
const MIX = '#d7e2e6'

export interface PlotOptions {
  /** Etapa do laboratório (0 Mistura, 1 FFT, 2 Filtro, 3 Áudio). */
  stage: number
  station: StationId
  isSpectrum: boolean
  durationMs: number
  /** Índice da amostra no centro da janela (posição da faixa). */
  index: number
  highlightBand?: boolean
  channelId?: StationId
  /** Cursor de leitura, 0 a 1024. */
  probe: number
}

export interface PlotReading {
  /** Texto ao lado do título do gráfico. */
  point: string
  /** Conta do cursor ("No cursor · …"), quando a etapa tem uma. */
  cursorMath: string | null
}

/** Escala simétrica "redonda" que contém o pico (só para exibir; os dados não mudam). */
export function niceAmplitude(peak: number): number {
  const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2]
  return steps.find((s) => peak <= s) ?? Math.ceil(peak)
}

export function plotSignal(canvas: HTMLCanvasElement, samples: ArrayLike<number>, options: PlotOptions): PlotReading | null {
  const { stage, station, isSpectrum, durationMs, index, highlightBand = false } = options
  const channelId = options.channelId ?? station
  const { fs, carriers, bandwidth, frameSize } = RadioDSP
  const { width, height } = canvas.getBoundingClientRect()
  if (!width || !height) return null
  const density = window.devicePixelRatio || 1
  const w = Math.round(width * density)
  const h = Math.round(height * density)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const pen = canvas.getContext('2d')!
  pen.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  pen.clearRect(0, 0, width, height)
  const left = PLOT_LEFT
  const right = width - PLOT_RIGHT
  const top = 28
  const bottom = height - 28
  const x = (fraction: number) => left + fraction * (right - left)
  const y = (fraction: number) => bottom - fraction * (bottom - top)
  pen.font = '500 13px "Barlow Condensed", ui-sans-serif, sans-serif'
  const label = (value: string, px: number, py: number, align: CanvasTextAlign = 'center', color = INK) => {
    pen.fillStyle = color
    pen.textAlign = align
    pen.fillText(value, px, py)
  }

  if (highlightBand) {
    const nyquist = fs / 2
    const half = RadioDSP.halfBands[channelId]
    const fc = carriers[channelId]
    pen.fillStyle = `${STATIONS[channelId].color}1f`
    pen.fillRect(x((fc - half) / nyquist), top, ((2 * half) / nyquist) * (right - left), bottom - top)
    pen.fillStyle = `${STATIONS[channelId].color}80`
    pen.fillRect(x((fc - half) / nyquist), top, 1, bottom - top)
    pen.fillRect(x((fc + half) / nyquist), top, 1, bottom - top)
  }

  const musical = isSpectrum && stage === 3
  const maxHz = musical ? bandwidth : fs / 2
  const amplitude = waveAmplitude(samples, options)
  const yTicks = isSpectrum ? [-72, -48, -24, 0] : [-amplitude, 0, amplitude]
  yTicks.forEach((tick, i) => {
    const py = y(i / (yTicks.length - 1))
    pen.fillStyle = tick === 0 && !isSpectrum ? GRID_STRONG : GRID
    pen.fillRect(left, py, right - left, 1)
    label(isSpectrum ? String(tick) : numberBR(tick, 2), left - 8, py + 4, 'right')
  })
  const divisions = isSpectrum ? 6 : 4
  for (let i = 0; i <= divisions; i++) {
    const fraction = i / divisions
    const value = isSpectrum ? (fraction * maxHz) / 1000 : fraction * durationMs
    pen.fillStyle = GRID
    pen.fillRect(x(fraction), top, 1, bottom - top)
    label(value.toLocaleString('pt-BR'), x(fraction), bottom + 18)
  }

  const binToX = (i: number) => x((i * fs) / frameSize / maxHz)
  if (isSpectrum) {
    if (musical) {
      const hz = RadioDSP.peakHz(samples as Float64Array)
      if (hz !== null) {
        pen.fillStyle = '#e8ecef55'
        pen.fillRect(x(hz / maxHz), top, 1, bottom - top)
        label(`${Math.round(hz)} Hz`, Math.max(left + 22, x(hz / maxHz)), 16, 'center', STATIONS[station].color)
      }
    }
    for (let id = 0 as StationId; !musical && id < carriers.length; id = (id + 1) as StationId) {
      if (!highlightBand || id === channelId) {
        label(right - left < 420 ? STATIONS[id].mode : `${STATIONS[id].mode} · ${STATIONS[id].short}`, x(carriers[id] / (fs / 2)), 16, 'center', STATIONS[id].color)
      }
    }
    const columns = musical ? Math.floor((bandwidth * frameSize) / fs) + 1 : samples.length
    const paint = (first: number, end: number, color: string) => {
      const path = new Path2D()
      for (let i = first; i < end; i++) {
        const level = Math.max(0, Math.min(1, 1 + (20 * Math.log10(samples[i])) / 72))
        if (i === first) path.moveTo(binToX(i), y(level))
        else path.lineTo(binToX(i), y(level))
      }
      pen.strokeStyle = color
      pen.lineWidth = 1.5
      pen.stroke(path)
      path.lineTo(binToX(end - 1), bottom)
      path.lineTo(binToX(first), bottom)
      path.closePath()
      const fade = pen.createLinearGradient(0, top, 0, bottom)
      fade.addColorStop(0, `${color}88`)
      fade.addColorStop(1, `${color}08`)
      pen.fillStyle = fade
      pen.fill(path)
    }
    if (musical) paint(0, columns, STATIONS[station].color)
    else {
      const split = Math.round((11500 * frameSize) / fs)
      paint(0, split + 1, STATIONS[0].color)
      paint(split, columns, STATIONS[1].color)
    }
  } else {
    const count = Math.round((durationMs * fs) / 1000)
    pen.strokeStyle = stage === 0 ? MIX : STATIONS[station].color
    pen.lineWidth = 1.6
    pen.beginPath()
    for (let i = 0; i <= count; i++) {
      const px = x(i / count)
      const py = y((samples[(index + i) % samples.length] / amplitude + 1) / 2)
      if (i === 0) pen.moveTo(px, py)
      else pen.lineTo(px, py)
    }
    pen.stroke()
  }

  // Cursor de leitura: mesmas contas do protótipo.
  const reading = probeReading(samples, options)
  const px = left + reading.x * (right - left)
  pen.strokeStyle = '#f2ead3b0'
  pen.setLineDash([3, 4])
  pen.beginPath()
  pen.moveTo(px, top)
  pen.lineTo(px, bottom)
  pen.stroke()
  pen.setLineDash([])
  pen.fillStyle = '#fff2cb'
  pen.beginPath()
  pen.arc(px, y(reading.level), 3.4, 0, 2 * Math.PI)
  pen.fill()
  return { point: reading.point, cursorMath: reading.cursorMath }
}

/** Nível de um coeficiente na escala de −72 a 0 dBFS, de 0 a 1. */
export const dbLevel = (magnitude: number) => Math.max(0, Math.min(1, 1 + (20 * Math.log10(magnitude)) / 72))

/** Na etapa Áudio a forma de onda recuperada é pequena: a escala acompanha o trecho exibido. */
export function waveAmplitude(samples: ArrayLike<number>, options: PlotOptions): number {
  const { stage, isSpectrum, durationMs, index } = options
  if (isSpectrum || stage !== 3) return 1
  const count = Math.round((durationMs * RadioDSP.fs) / 1000)
  let peak = 0
  for (let i = 0; i <= count; i++) peak = Math.max(peak, Math.abs(samples[(index + i) % samples.length]))
  return niceAmplitude(peak)
}

export interface ProbeReading extends PlotReading {
  /** Posição do cursor no eixo horizontal, de 0 a 1. */
  x: number
  /** Altura do ponto lido, de 0 a 1 (mesma escala do gráfico). */
  level: number
}

/** Leitura do cursor (mesmas contas do protótipo), sem desenhar nada. */
export function probeReading(samples: ArrayLike<number>, options: PlotOptions): ProbeReading {
  const { stage, isSpectrum, durationMs, index, probe } = options
  const { fs, bandwidth, frameSize } = RadioDSP
  const musical = isSpectrum && stage === 3
  const maxHz = musical ? bandwidth : fs / 2
  const amplitude = waveAmplitude(samples, options)
  const fraction = probe / PROBE_MAX
  const bin = Math.min(samples.length - 1, Math.round((fraction * maxHz * frameSize) / fs))
  const sampleOffset = Math.round((fraction * durationMs * fs) / 1000)
  const dt = (sampleOffset * 1000) / fs
  const sample = samples[(index + Math.round((dt * fs) / 1000)) % samples.length]
  const db = isSpectrum ? 20 * Math.log10(samples[bin]) : 0
  const level = isSpectrum ? Math.max(0, Math.min(1, 1 + db / 72)) : (sample / amplitude + 1) / 2
  const x = isSpectrum ? (bin * fs) / frameSize / maxHz : dt / durationMs
  const point = isSpectrum
    ? `${numberBR((bin * fs) / frameSize, 0)} Hz · ${db < -72 ? '< −72' : numberBR(db, 1)} dBFS`
    : `${numberBR(dt)} ms · amplitude ${numberBR(sample, 3)}`
  let cursorMath: string | null = null
  if (isSpectrum || stage === 0) {
    const spacing = fs / frameSize
    cursorMath = isSpectrum
      ? `No cursor · índice ${bin} × ${numberBR(spacing, 4)} Hz = ${numberBR(bin * spacing, 4)} Hz`
      : `No cursor · ${sampleOffset} intervalos ÷ ${numberBR(fs)} amostras/s = ${numberBR(dt, 4)} ms`
  }
  return { point, cursorMath, x, level: Math.max(0, Math.min(1, level)) }
}
