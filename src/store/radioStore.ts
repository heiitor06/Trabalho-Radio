import { create } from 'zustand'
import type { StationId } from '../lib/stations'
import { STATIONS } from '../lib/stations'

/** Onde a câmera está: cabine inteira, de frente para a central, ou no laboratório. */
export type View = 'cockpit' | 'central' | 'lab'
export type AppId = 'home' | 'radio' | 'musica' | 'gps' | 'email'
export type Stage = 0 | 1 | 2 | 3
/** Cinema: transições completas. Apresentação: curtas. Técnico: gráficos planos, sem animação. */
export type LabMode = 'cinema' | 'apresentacao' | 'tecnico'

export interface Prep {
  status: 'idle' | 'loading' | 'ready' | 'error'
  done: number
  total: number
  /** Gravações WAV ou, se elas falharem, as partituras sintetizadas. */
  source: 'gravacoes' | 'partituras' | null
}

interface RadioState {
  view: View
  app: AppId
  radioScreen: 'choices' | 'player'
  station: StationId
  playing: boolean
  /** Pedido de reprodução em andamento (o botão fica ocupado). */
  starting: boolean
  volume: number
  message: string
  prep: Prep
  /** Ponteiro do dial (Hz) e se o usuário está arrastando. */
  needleHz: number
  dragging: boolean
  stage: Stage
  comparing: boolean
  revealed: boolean
  /** Cursor de leitura do laboratório, 0 a 1024 (como no protótipo). */
  probe: number
  waves: boolean
  touchSound: boolean
  labMode: LabMode
  /** O túnel de entrada está na tela (a cabine para de renderizar por trás). */
  tunnel: boolean
  /** Câmera frontal quase ortográfica, para comparar alturas sem perspectiva. */
  frontal: boolean
  /** Régua do Δf (etapa FFT). */
  ruler: boolean
  /** Brilho por pós-processamento (só no Cinema; desliga sozinho se o computador ficar lento). */
  bloom: boolean
  bloomNote: string | null
  /** Comparar empilhado (padrão) ou lado a lado (telas largas). */
  compareLayout: 'vertical' | 'horizontal'
  /** Vista explodida do sistema de recepção (conceitual). */
  systemView: boolean
  /** Cena das ondas chegando ao carro (ilustração). */
  wavesScene: boolean
  /** Incrementado para repetir a última transição do laboratório. */
  replay: number
  /** Incrementado para pular a transição em andamento. */
  skip: number

  setView: (view: View) => void
  openApp: (app: AppId) => void
  set: (patch: Partial<RadioState>) => void
}

export const useRadio = create<RadioState>((set) => ({
  view: 'cockpit',
  app: 'home',
  radioScreen: 'choices',
  station: 0,
  playing: false,
  starting: false,
  volume: 65,
  message: 'Pronto para ouvir',
  prep: { status: 'idle', done: 0, total: 8, source: null },
  needleHz: STATIONS[0].carrier,
  dragging: false,
  stage: 0,
  comparing: false,
  revealed: false,
  probe: 341,
  waves: false,
  touchSound: false,
  // Em telas estreitas os decks 3D ficam pequenos: o laboratório abre no modo técnico (plano).
  labMode: typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches ? 'tecnico' : 'apresentacao',
  replay: 0,
  tunnel: false,
  frontal: false,
  ruler: false,
  systemView: false,
  compareLayout: 'vertical',
  bloom: false,
  bloomNote: null,
  wavesScene: false,
  skip: 0,

  setView: (view) => set({ view }),
  openApp: (app) => set(app === 'radio' ? { app, radioScreen: 'choices' } : { app }),
  set: (patch) => set(patch),
}))
