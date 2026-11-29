// Um "quadro" do laboratório: os sinais reais do instante tocado e o que cada painel mostra.
// O 2D (plotSignal) e o 3D (src/lab3d) desenham exatamente estes dados; nenhum dos dois
// calcula nada por conta própria além da forma de exibir.
import type { Broadcast } from '../dsp/prepare'
import { RadioDSP } from '../dsp/radio'
import type { StationId } from '../lib/stations'
import type { Stage } from '../store/radioStore'
import { probeReading, type PlotOptions, type ProbeReading } from './plot'

export type PanelId = 'main' | 'after' | 'fm'

export interface LabPanel {
  id: PanelId
  data: ArrayLike<number>
  options: PlotOptions
  reading: ProbeReading
}

export interface LabFrame {
  /** Posição da faixa (s) e índice da amostra correspondente. */
  time: number
  index: number
  /** Pico estimado da música recuperada (Hz), ou null no silêncio. */
  pitch: number | null
  panels: LabPanel[]
}

export interface LabState {
  stage: Stage
  station: StationId
  comparing: boolean
  revealed: boolean
  probe: number
}

/** Mesma escolha de sinais do protótipo (graficos.js), etapa por etapa. */
export function computeLabFrame(data: Broadcast, state: LabState, time: number): LabFrame {
  const index = Math.floor(time * RadioDSP.fs)
  const channel = data.stations[state.station]
  const audioSpectrum = RadioDSP.analyze(channel.audio, index)
  const base = { stage: state.stage, station: state.station, index, probe: state.probe }
  const spectral = state.stage === 1 || state.stage === 2
  const panels: LabPanel[] = []
  const add = (id: PanelId, samples: ArrayLike<number>, options: PlotOptions) => {
    panels.push({ id, data: samples, options, reading: probeReading(samples, options) })
  }

  add('main', spectral ? RadioDSP.analyze(data.samples, index) : state.stage === 0 ? data.samples : channel.audio, {
    ...base,
    isSpectrum: spectral,
    durationMs: state.stage === 0 ? 2 : 12,
    highlightBand: state.stage === 2 && !state.comparing,
  })
  if (state.stage === 3) {
    add('after', audioSpectrum, { ...base, isSpectrum: true, durationMs: 0 })
  } else if (state.comparing && state.revealed) {
    add('after', RadioDSP.analyze(data.stations[0].filtered, index), { ...base, isSpectrum: true, durationMs: 0, highlightBand: true, channelId: 0 })
    add('fm', RadioDSP.analyze(data.stations[1].filtered, index), { ...base, isSpectrum: true, durationMs: 0, highlightBand: true, channelId: 1 })
  } else if (state.stage === 2 && !state.comparing) {
    add('after', RadioDSP.analyze(channel.filtered, index), { ...base, isSpectrum: true, durationMs: 0, highlightBand: true })
  }
  return { time, index, pitch: RadioDSP.peakHz(audioSpectrum), panels }
}

/** Quadro mais recente, lido pelo palco 3D a cada quadro de animação. */
export const latestFrame: { current: LabFrame | null; version: number } = { current: null, version: 0 }

export function publishFrame(frame: LabFrame) {
  latestFrame.current = frame
  latestFrame.version++
}
