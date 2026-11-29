import { RadioDSP } from '../dsp/radio'

export type StationId = 0 | 1

export interface Station {
  id: StationId
  mode: 'AM' | 'FM'
  name: string
  short: string
  /** Portadora didática (Hz). */
  carrier: number
  /** Meia largura da máscara do receptor (Hz). */
  halfBand: number
  /** Cor de identidade: a mesma do espectro, da janela do filtro e dos botões. */
  color: string
}

export const STATIONS: readonly [Station, Station] = [
  { id: 0, mode: 'AM', name: 'Rádio UEMA', short: 'UEMA', carrier: RadioDSP.carriers[0], halfBand: RadioDSP.halfBands[0], color: '#46c8e8' },
  { id: 1, mode: 'FM', name: 'Rádio Horizonte', short: 'Horizonte', carrier: RadioDSP.carriers[1], halfBand: RadioDSP.halfBands[1], color: '#f2a23a' },
]

/** Faixa de frequências do dial (Hz): a mesma do espectro compacto do protótipo. */
export const DIAL_MIN = 4000
export const DIAL_MAX = 20000

export const bandLabel = (s: Station) => `${(s.carrier - s.halfBand) / 1000}–${(s.carrier + s.halfBand) / 1000} kHz`
