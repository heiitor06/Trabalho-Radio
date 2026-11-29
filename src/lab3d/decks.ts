import { STATIONS, type StationId } from '../lib/stations'
import type { Stage } from '../store/radioStore'
import type { DeckConfig } from './layout'

/** Quais painéis cada etapa mostra (os mesmos do gráfico plano), e como. */
export function deckConfigs(stage: Stage, station: StationId, comparing: boolean, revealed: boolean): DeckConfig[] {
  const decks: DeckConfig[] = []
  const spectral = stage === 1 || stage === 2
  const mainTitle = comparing
    ? 'Entrada · as duas estações somadas'
    : ['Mistura no tempo · 2 ms', 'FFT da mistura', 'Entrada do filtro · mistura', 'Áudio recuperado · 12 ms'][stage]
  decks.push({
    id: 'main',
    kind: spectral ? 'spectrum' : 'wave',
    title: mainTitle,
    musical: false,
    bands: spectral,
    lit: stage === 2 && !comparing ? station : null,
  })
  if (stage === 3) {
    decks.push({ id: 'after', kind: 'spectrum', title: 'Espectro da música recuperada', musical: true, bands: false, lit: null })
  } else if (comparing && revealed) {
    decks.push({ id: 'after', kind: 'spectrum', title: `Saída AM · ${STATIONS[0].name}`, musical: false, bands: true, lit: 0 })
    decks.push({ id: 'fm', kind: 'spectrum', title: `Saída FM · ${STATIONS[1].name}`, musical: false, bands: true, lit: 1 })
  } else if (stage === 2 && !comparing) {
    decks.push({ id: 'after', kind: 'spectrum', title: `Saída do filtro · ${STATIONS[station].name}`, musical: false, bands: true, lit: station })
  }
  return decks
}
