import { describe, expect, it } from 'vitest'
import { DIAL_MAX, DIAL_MIN, STATIONS, bandLabel } from '../src/lib/stations'
import { fractionToHz, hzToFraction, lockedStation, nearestStation } from '../src/lib/tuning'

describe('Dial de sintonia', () => {
  it('a escala do dial é o eixo de frequência: 4 a 20 kHz', () => {
    expect(hzToFraction(DIAL_MIN)).toBe(0)
    expect(hzToFraction(DIAL_MAX)).toBe(1)
    expect(hzToFraction(8000)).toBe(0.25)
    expect(hzToFraction(16000)).toBe(0.75)
    expect(fractionToHz(0.5)).toBe(12000)
    expect(fractionToHz(-1)).toBe(DIAL_MIN)
    expect(fractionToHz(2)).toBe(DIAL_MAX)
  })

  it('as faixas do receptor são as do protótipo: AM 5–11 kHz, FM 12–20 kHz', () => {
    expect(bandLabel(STATIONS[0])).toBe('5–11 kHz')
    expect(bandLabel(STATIONS[1])).toBe('12–20 kHz')
  })

  it('ao soltar, o ponteiro encaixa na portadora mais próxima', () => {
    expect(nearestStation(4000)).toBe(0)
    expect(nearestStation(11900)).toBe(0)
    expect(nearestStation(12100)).toBe(1)
    expect(nearestStation(20000)).toBe(1)
  })

  it('entre as estações não há estação sintonizada (o áudio silencia)', () => {
    expect(lockedStation(8000)).toBe(0)
    expect(lockedStation(16300)).toBe(1)
    expect(lockedStation(12000)).toBeNull()
    expect(lockedStation(8600)).toBeNull()
  })
})
