import { DIAL_MAX, DIAL_MIN, STATIONS, type StationId } from './stations'

/** Posição horizontal (0 a 1) de uma frequência na escala do dial. */
export const hzToFraction = (hz: number) => (hz - DIAL_MIN) / (DIAL_MAX - DIAL_MIN)

/** Frequência do dial numa posição horizontal (0 a 1), limitada à escala. */
export const fractionToHz = (fraction: number) => DIAL_MIN + Math.max(0, Math.min(1, fraction)) * (DIAL_MAX - DIAL_MIN)

/** Distância (Hz) dentro da qual o ponteiro conta como "sobre a portadora". */
export const LOCK_RANGE = 400

/** Estação cuja portadora está mais perto do ponteiro: é onde ele encaixa ao soltar. */
export function nearestStation(hz: number): StationId {
  return Math.abs(hz - STATIONS[0].carrier) <= Math.abs(hz - STATIONS[1].carrier) ? 0 : 1
}

/** Estação sintonizada pelo ponteiro agora, ou null entre as estações (sem som). */
export function lockedStation(hz: number): StationId | null {
  for (const s of STATIONS) if (Math.abs(hz - s.carrier) <= LOCK_RANGE) return s.id
  return null
}
