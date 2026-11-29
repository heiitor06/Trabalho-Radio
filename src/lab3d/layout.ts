// Geometria do palco 3D do laboratório. Cada gráfico é um "deck" holográfico:
// eixo X = frequência (ou tempo), eixo Y = magnitude (ou amplitude), eixo Z = profundidade.
import fontUrl from '@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff?url'
import fontStrongUrl from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff?url'
import type { PanelId } from '../lab/frame'
import type { StationId } from '../lib/stations'

/** Largura, altura e profundidade de um deck (unidades do mundo). */
export const DECK_W = 12
export const DECK_H = 3
export const DECK_D = 1.6
/** Espaço vertical entre decks empilhados (título + respiro). */
export const DECK_GAP = 2.2

export const FONT = fontUrl
export const FONT_STRONG = fontStrongUrl

export const INK = '#e8ecef'
export const INK_2 = '#b4bec7'
export const INK_3 = '#8995a0'
export const GRID = '#2a3540'
export const PROBE = '#fff2cb'
export const MIX = '#d7e2e6'

/** Posição horizontal de uma fração (0 a 1) do eixo. */
export const axisX = (fraction: number) => -DECK_W / 2 + fraction * DECK_W

export type DeckKind = 'spectrum' | 'wave'

export interface DeckConfig {
  id: PanelId
  kind: DeckKind
  title: string
  /** Espectro musical (0 a 3 kHz) da etapa Áudio. */
  musical: boolean
  /** Mostrar os blocos das duas faixas de recepção. */
  bands: boolean
  /** Faixa preservada pelo filtro neste deck (as outras ficam atenuadas). */
  lit: StationId | null
}

/** Altura (y) da base do deck i de n, de cima para baixo, centrando a pilha em y = 0. */
export function deckY(i: number, n: number): number {
  const total = n * DECK_H + (n - 1) * DECK_GAP
  return total / 2 - DECK_H - i * (DECK_H + DECK_GAP)
}

/** Espaço entre decks lado a lado (Comparar horizontal). */
export const DECK_COL_GAP = 2.6

/** Centro (x) do deck i de n colunas lado a lado. */
export const deckX = (i: number, n: number) => (i - (n - 1) / 2) * (DECK_W + DECK_COL_GAP)

/** Altura total ocupada por n decks, com títulos e eixos. */
export const stackHeight = (n: number) => n * DECK_H + (n - 1) * DECK_GAP + 1.8
