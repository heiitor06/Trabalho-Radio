import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RadioDSP } from '../src/dsp/radio'
import { RadioMusic } from '../src/dsp/music'
import { prepareBroadcast } from '../src/dsp/prepare'

// Referência: o protótipo original, executado como script clássico (como no navegador).
// O package.json da raiz é "type": "module", então um require() comum o trataria como ESM.
function loadOriginal(file: string) {
  const module = { exports: {} as Record<string, unknown> }
  new Function('module', readFileSync(new URL(`../prototipo/${file}`, import.meta.url), 'utf8'))(module)
  // oxlint-disable-next-line typescript/no-explicit-any -- código legado sem tipos
  return module.exports as any
}
const Original = loadOriginal('sinal.js')
const OriginalMusic = loadOriginal('musicas.js')
const prepararOriginal = new Function(
  'RadioDSP',
  'RadioMusic',
  `${readFileSync(new URL('../prototipo/programacao.js', import.meta.url), 'utf8')}; return prepararProgramacao;`,
)(Original, OriginalMusic) as (recordings?: Float32Array[]) => Promise<{
  samples: Float32Array
  stations: { filtered: Float32Array; audio: Float32Array }[]
}>

const { size, fs } = RadioDSP

/** Maior diferença absoluta entre dois vetores do mesmo tamanho. */
function maxDiff(a: ArrayLike<number>, b: ArrayLike<number>): number {
  expect(a.length).toBe(b.length)
  let worst = 0
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]))
  return worst
}

/** Mensagens musicais reais (partituras) já limitadas a 3 kHz, como no preparo. */
function messages(part: number): [Float64Array, Float64Array] {
  const pair = [0, 1].map((id) => {
    const phrase = RadioMusic.phrase(id, part, size, fs)
    RadioDSP.lowpass(phrase)
    return phrase
  })
  return [pair[0], pair[1]]
}

describe('Porte do DSP é idêntico ao protótipo', () => {
  it('constantes preservadas', () => {
    for (const key of ['fs', 'size', 'bandwidth', 'deviation', 'frameSize'] as const) {
      expect(RadioDSP[key]).toBe(Original[key])
    }
    expect(RadioDSP.carriers).toEqual(Original.carriers)
    expect(RadioDSP.halfBands).toEqual(Original.halfBands)
  })

  it('partituras idênticas (todas as frases das duas músicas)', () => {
    expect(RadioMusic.parts).toBe(OriginalMusic.parts)
    expect(RadioMusic.tracks).toEqual(OriginalMusic.tracks)
    for (let part = 0; part < RadioMusic.parts; part++) {
      for (const id of [0, 1]) {
        expect(maxDiff(RadioMusic.phrase(id, part, size, fs), OriginalMusic.phrase(id, part, size, fs))).toBe(0)
      }
    }
  })

  it('lowpass, transmit, selectBand e demodulate (AM e FM) dão os mesmos números', () => {
    const [a, b] = messages(2)
    const aRef = Float64Array.from(a)
    const bRef = Float64Array.from(b)

    const lp = Float64Array.from(a)
    const lpRef = Float64Array.from(a)
    RadioDSP.lowpass(lp)
    Original.lowpass(lpRef)
    expect(maxDiff(lp, lpRef)).toBe(0)

    const mix = RadioDSP.transmit(a, b)
    const mixRef = Original.transmit(aRef, bRef)
    expect(maxDiff(mix.samples, mixRef.samples)).toBe(0)
    expect(maxDiff(mix.real, mixRef.real)).toBe(0)
    expect(maxDiff(mix.imag, mixRef.imag)).toBe(0)

    for (const id of [0, 1]) {
      const filtered = new Float32Array(size)
      const filteredRef = new Float32Array(size)
      const out = RadioDSP.demodulate(RadioDSP.selectBand(mix, id), id, filtered)
      const outRef = Original.demodulate(Original.selectBand(mixRef, id), id, filteredRef)
      expect(maxDiff(out, outRef)).toBe(0)
      expect(maxDiff(filtered, filteredRef)).toBe(0)
    }
  })

  it('analyze e peakHz (FFT visual de 2.048 amostras, janela de Hann) dão os mesmos números', () => {
    const [a, b] = messages(0)
    const mix = RadioDSP.transmit(a, b)
    for (const index of [0, 12345, 200000]) {
      const view = RadioDSP.analyze(mix.samples, index)
      expect(maxDiff(view, Original.analyze(mix.samples, index))).toBe(0)
      expect(RadioDSP.peakHz(view)).toBe(Original.peakHz(view))
    }
  })

  it('preparo completo (8 blocos, partituras) idêntico, com progresso de 1 a 8', async () => {
    const progress: number[] = []
    const result = await prepareBroadcast(undefined, (done) => progress.push(done))
    const reference = await prepararOriginal()
    expect(progress).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(maxDiff(result.samples, reference.samples)).toBe(0)
    for (const id of [0, 1]) {
      expect(maxDiff(result.stations[id].filtered, reference.stations[id].filtered)).toBe(0)
      expect(maxDiff(result.stations[id].audio, reference.stations[id].audio)).toBe(0)
    }
  })
})

describe('A sintonia separa as estações', () => {
  it('cada máscara conserva só a faixa da sua estação, incluindo as frequências negativas', () => {
    const [a, b] = messages(1)
    const mix = RadioDSP.transmit(a, b)
    for (const id of [0, 1]) {
      const { real, imag } = RadioDSP.selectBand(mix, id)
      for (let k = 0; k < size; k += 97) {
        const hz = Math.min(k, size - k) * fs / size
        const inside = Math.abs(hz - RadioDSP.carriers[id]) <= RadioDSP.halfBands[id]
        if (!inside) expect(real[k] === 0 && imag[k] === 0).toBe(true)
      }
    }
  })

  it('AM recupera um tom de 440 Hz e rejeita a FM; FM recupera um tom de 660 Hz', () => {
    const tone = (hz: number, amp: number) => Float64Array.from({ length: size }, (_, n) => amp * Math.sin((2 * Math.PI * hz * n) / fs))
    const mix = RadioDSP.transmit(tone(440, 0.5), tone(660, 0.5))
    const peakOf = (audio: Float32Array) => RadioDSP.peakHz(RadioDSP.analyze(audio, size / 2))
    const am = RadioDSP.receive(mix, 0)
    const fm = RadioDSP.receive(mix, 1)
    expect(Math.abs(peakOf(am)! - 440)).toBeLessThan(5)
    expect(Math.abs(peakOf(fm)! - 660)).toBeLessThan(5)
  })
})
