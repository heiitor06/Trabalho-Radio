// Constrói as transformações por partículas entre etapas. Origem e destino são calculados com os
// sinais reais do mesmo instante e com a mesma geometria dos decks; só o trajeto é ilustrativo.
import { Color } from 'three'
import type { Broadcast } from '../dsp/prepare'
import { RadioDSP } from '../dsp/radio'
import type { LabPanel } from '../lab/frame'
import { dbLevel, waveAmplitude } from '../lab/plot'
import { STATIONS, type StationId } from '../lib/stations'
import { axisX, DECK_D, DECK_H, deckY, MIX } from './layout'
import type { MorphSpec } from './ParticleMorph'

const { fs, frameSize, bandwidth } = RadioDSP
const NYQUIST = fs / 2
const SPLIT_HZ = 11500

/** Pseudoaleatório determinístico (a mesma transição se repete igual). */
const hash = (i: number, salt = 0) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

interface Cloud {
  pos: Float32Array
  /** Frequência (Hz) ou tempo relativo (0 a 1) de cada partícula: guia o pareamento. */
  key: Float32Array
  color: Float32Array
}

function makeSpec(from: Cloud, to: Cloud, duration: number, opts: { alphaEnd?: (i: number) => number; delay?: (i: number) => number; lift?: number; endOverride?: (i: number, out: number[]) => boolean } = {}): MorphSpec {
  const n = from.pos.length / 3
  const end = new Float32Array(n * 3)
  const alpha = new Float32Array(n * 2)
  const delay = new Float32Array(n)
  const lift = new Float32Array(n)
  const tmp = [0, 0, 0]
  for (let i = 0; i < n; i++) {
    if (opts.endOverride?.(i, tmp)) {
      end[i * 3] = tmp[0]
      end[i * 3 + 1] = tmp[1]
      end[i * 3 + 2] = tmp[2]
    } else {
      end[i * 3] = to.pos[i * 3]
      end[i * 3 + 1] = to.pos[i * 3 + 1]
      end[i * 3 + 2] = to.pos[i * 3 + 2]
    }
    alpha[i * 2] = 1
    alpha[i * 2 + 1] = opts.alphaEnd ? opts.alphaEnd(i) : 1
    delay[i] = opts.delay ? opts.delay(i) : (i / n) * 0.55 + hash(i, 3) * 0.25
    lift[i] = (opts.lift ?? 0.9) * (0.4 + hash(i, 5))
  }
  return { count: n, start: from.pos, end, delay, colorStart: from.color, colorEnd: to.color, alpha, lift, duration }
}

/** Partículas ao longo de uma forma de onda (mesma geometria do WaveDeck). */
function waveCloud(samples: ArrayLike<number>, index: number, ms: number, amplitude: number, base: number, color: Color, n: number): Cloud {
  const count = Math.round((ms * fs) / 1000) + 1
  const pos = new Float32Array(n * 3)
  const key = new Float32Array(n)
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n
    const f = s * (count - 1)
    const a = Math.floor(f)
    const v0 = samples[(index + a) % samples.length]
    const v1 = samples[(index + Math.min(count - 1, a + 1)) % samples.length]
    const v = (v0 + (v1 - v0) * (f - a)) / amplitude
    pos[i * 3] = axisX(s)
    pos[i * 3 + 1] = base + ((Math.max(-1, Math.min(1, v)) + 1) / 2) * DECK_H + (hash(i, 1) - 0.5) * 0.05
    pos[i * 3 + 2] = DECK_D * 0.22 + (hash(i, 2) - 0.5) * 0.12
    key[i] = s
    col[i * 3] = color.r
    col[i * 3 + 1] = color.g
    col[i * 3 + 2] = color.b
  }
  return { pos, key, color: col }
}

/**
 * Partículas distribuídas nas colunas do espectro, proporcionalmente à altura de cada coluna
 * (mesma geometria do SpectrumDeck). `weightOf` permite restringir a uma faixa.
 */
function spectrumCloud(spectrum: ArrayLike<number>, base: number, n: number, musical: boolean, station: StationId, weightOf?: (hz: number) => number): Cloud {
  const maxHz = musical ? bandwidth : NYQUIST
  const columns = musical ? Math.floor((bandwidth * frameSize) / fs) + 1 : 256
  const per = musical ? 1 : 4
  const levels = new Float32Array(columns)
  const weights = new Float32Array(columns)
  let total = 0
  for (let c = 0; c < columns; c++) {
    let level = 0
    for (let j = 0; j < per; j++) level = Math.max(level, dbLevel(spectrum[Math.min(spectrum.length - 1, c * per + j)]))
    levels[c] = level
    const hz = ((c * per + per / 2) * fs) / frameSize
    const w = (level * level + 0.004) * (weightOf ? weightOf(hz) : 1)
    weights[c] = w
    total += w
  }
  const pos = new Float32Array(n * 3)
  const key = new Float32Array(n)
  const col = new Float32Array(n * 3)
  const am = new Color(STATIONS[0].color)
  const fm = new Color(STATIONS[1].color)
  const own = new Color(STATIONS[station].color)
  let c = 0
  let acc = weights[0]
  for (let i = 0; i < n; i++) {
    const target = ((i + 0.5) / n) * total
    while (acc < target && c < columns - 1) acc += weights[++c]
    const hz = ((c * per + per / 2) * fs) / frameSize
    pos[i * 3] = axisX(hz / maxHz) + (hash(i, 7) - 0.5) * (12 / columns) * 0.6
    pos[i * 3 + 1] = base + levels[c] * DECK_H * Math.sqrt(hash(i, 8))
    pos[i * 3 + 2] = (hash(i, 9) - 0.5) * 0.32
    key[i] = hz
    const color = musical ? own : hz < SPLIT_HZ ? am : fm
    col[i * 3] = color.r
    col[i * 3 + 1] = color.g
    col[i * 3 + 2] = color.b
  }
  return { pos, key, color: col }
}

const inBand = (hz: number, id: StationId) => Math.abs(hz - STATIONS[id].carrier) <= STATIONS[id].halfBand

export interface MorphPlan {
  specs: MorphSpec[]
  /** Legenda de cada fase (o que a transformação representa). */
  captions: string[]
  /** Quando (s após o início) cada deck da etapa nova pode aparecer. */
  reveal: Partial<Record<'main' | 'after' | 'fm', number>>
}

/** Mistura (tempo) → FFT (frequência): a onda se desfaz e as partículas formam as colunas do espectro. */
export function mixToFft(mix: LabPanel, fft: LabPanel, station: StationId, n: number, duration: number): MorphPlan {
  const base = deckY(0, 1)
  const from = waveCloud(mix.data, mix.options.index, 2, 1, base, new Color(MIX), n)
  const to = spectrumCloud(fft.data, base, n, false, station)
  const spec = makeSpec(from, to, duration, { lift: 1.1 })
  return { specs: [spec], captions: ['Domínio do tempo → domínio da frequência (FFT)'], reveal: { main: duration * 0.78 } }
}

/** FFT → Filtro: as componentes fora da faixa se dissolvem; as preservadas descem para a saída. */
export function fftToFilter(fft: LabPanel, out: LabPanel, station: StationId, n: number, duration: number): MorphPlan {
  const from = spectrumCloud(fft.data, deckY(0, 1), n, false, station)
  const outBase = deckY(1, 2)
  const outCloud = spectrumCloud(out.data, outBase, n, false, station, (hz) => (inBand(hz, station) ? 1 : 0))
  // Para cada partícula preservada, um destino na saída perto da mesma frequência.
  const keep = new Int32Array(n).fill(-1)
  let j = 0
  for (let i = 0; i < n; i++) {
    if (!inBand(from.key[i], station)) continue
    while (j < n - 1 && outCloud.key[j] < from.key[i]) j++
    keep[i] = j
  }
  const spec = makeSpec(from, outCloud, duration, {
    lift: 0.4,
    alphaEnd: (i) => (keep[i] >= 0 ? 1 : 0),
    delay: (i) => (keep[i] >= 0 ? 0.35 + hash(i, 4) * 0.35 : hash(i, 4) * 0.35),
    endOverride: (i, out3) => {
      if (keep[i] >= 0) {
        const k = keep[i]
        out3[0] = from.pos[i * 3]
        out3[1] = outCloud.pos[k * 3 + 1]
        out3[2] = outCloud.pos[k * 3 + 2]
      } else {
        // Rejeitada: sobe e se espalha até sumir.
        out3[0] = from.pos[i * 3] + (hash(i, 11) - 0.5) * 0.8
        out3[1] = from.pos[i * 3 + 1] + 1.2 + hash(i, 12) * 1.6
        out3[2] = from.pos[i * 3 + 2] - 0.4 - hash(i, 13) * 1.2
      }
      return true
    },
  })
  // Rejeitadas escurecem enquanto somem.
  for (let i = 0; i < n; i++) {
    if (keep[i] < 0) for (let k = 0; k < 3; k++) spec.colorEnd[i * 3 + k] = from.color[i * 3 + k] * 0.35
    else for (let k = 0; k < 3; k++) spec.colorEnd[i * 3 + k] = from.color[i * 3 + k]
  }
  return { specs: [spec], captions: ['Filtro: Y[k] = S[k] · H[k] — fora da faixa, H[k] = 0'], reveal: { main: 0, after: duration * 0.82 } }
}

/**
 * Filtro → Áudio, em dois tempos: (1) IFFT — a faixa preservada volta ao tempo, ainda modulada;
 * (2) demodulação — a transmissão vira a música recuperada.
 */
export function filterToAudio(out: LabPanel, audio: LabPanel, data: Broadcast, station: StationId, n: number, duration: number): MorphPlan {
  const color = new Color(STATIONS[station].color)
  const from = spectrumCloud(out.data, deckY(1, 2), n, false, station, (hz) => (inBand(hz, station) ? 1 : 0))
  const filtered = data.stations[station].filtered
  let peak = 0
  const count = Math.round((2 * fs) / 1000) + 1
  for (let i = 0; i < count; i++) peak = Math.max(peak, Math.abs(filtered[(audio.options.index + i) % filtered.length]))
  const base = deckY(0, 2)
  const modulated = waveCloud(filtered, audio.options.index, 2, peak || 1, base, new Color(MIX).lerp(color, 0.35), n)
  const recovered = waveCloud(audio.data, audio.options.index, 12, waveAmplitude(audio.data, audio.options), base, color, n)
  const a = makeSpec(from, modulated, duration * 0.55, { lift: 1.2 })
  const b = makeSpec(modulated, recovered, duration * 0.45, { lift: 0.25, delay: (i) => (i / n) * 0.6 })
  return {
    specs: [a, b],
    captions: ['IFFT: a faixa preservada volta ao tempo — ainda modulada', 'Demodulação + passa-baixas: a música recuperada'],
    reveal: { main: duration * 0.95, after: duration * 1.02 },
  }
}
