import { describe, expect, it } from 'vitest'
import { RadioDSP } from '../src/dsp/radio'
import { dbLevel, probeReading, PROBE_MAX, type PlotOptions } from '../src/lab/plot'

// As leituras do cursor alimentam o gráfico plano, o palco 3D e o HUD. Estes casos fixam
// as mesmas contas do protótipo (graficos.js) depois de extraídas de plotSignal.
const base: PlotOptions = { stage: 1, station: 1, isSpectrum: true, durationMs: 0, index: 0, probe: 0 }

describe('leitura do cursor', () => {
  it('no espectro, o cursor de comparação cai no bin de 16.008 Hz', () => {
    const spectrum = new Float64Array(RadioDSP.frameSize / 2 + 1).fill(1e-6)
    spectrum[683] = 10 ** (-9.3 / 20)
    const probe = Math.round((PROBE_MAX * RadioDSP.carriers[1]) / (RadioDSP.fs / 2))
    const r = probeReading(spectrum, { ...base, probe })
    expect(probe).toBe(683)
    expect(r.point).toBe('16.008 Hz · -9,3 dBFS')
    expect(r.cursorMath).toBe('No cursor · índice 683 × 23,4375 Hz = 16.007,8125 Hz')
    expect(r.x).toBeCloseTo((683 * 23.4375) / 24000, 10)
    expect(r.level).toBeCloseTo(1 - 9.3 / 72, 10)
  })

  it('abaixo de −72 dBFS a leitura mostra "< −72" e o nível fica no piso', () => {
    const spectrum = new Float64Array(RadioDSP.frameSize / 2 + 1).fill(1e-6)
    const r = probeReading(spectrum, { ...base, probe: 341 })
    expect(r.point).toBe('7.992 Hz · < −72 dBFS')
    expect(r.level).toBe(0)
    expect(dbLevel(1e-6)).toBe(0)
    expect(dbLevel(1)).toBe(1)
  })

  it('na mistura (2 ms), o cursor conta intervalos de amostra', () => {
    const samples = new Float32Array(96 * 4).map((_, i) => Math.sin(i / 3))
    const r = probeReading(samples, { ...base, stage: 0, isSpectrum: false, durationMs: 2, probe: 341 })
    expect(r.cursorMath).toBe('No cursor · 32 intervalos ÷ 48.000 amostras/s = 0,6667 ms')
    expect(r.point.startsWith('0,67 ms · amplitude ')).toBe(true)
    expect(r.x).toBeCloseTo(32 / 96, 10)
  })

  it('no áudio, a escala acompanha o trecho e o nível usa essa escala', () => {
    const samples = new Float32Array(600).fill(0.03)
    const r = probeReading(samples, { ...base, stage: 3, isSpectrum: false, durationMs: 12, probe: 0 })
    expect(r.cursorMath).toBeNull()
    expect(r.level).toBeCloseTo((0.03 / 0.05 + 1) / 2, 6)
  })
})
