// Porte de prototipo/programacao.js. Processa as músicas em 8 blocos de 262.144 amostras:
// limita cada mensagem a 3 kHz, transmite (modula e soma) e, para cada estação, filtra a
// faixa, demodula e guarda o áudio recuperado. O receptor preserva o sinal modulado
// filtrado para a comparação no laboratório.
import { RadioMusic } from './music'
import { RadioDSP } from './radio'

export interface StationOutput {
  /** Transmissão filtrada pela máscara da estação, antes da demodulação. */
  filtered: Float32Array
  /** Música recuperada (o que o navegador toca). */
  audio: Float32Array
}

export interface Broadcast {
  /** Mistura das duas transmissões no tempo. */
  samples: Float32Array
  stations: [StationOutput, StationOutput]
}

/**
 * Prepara a programação das duas estações. Sem gravações, usa as partituras.
 * `onProgress` recebe o número de blocos concluídos (1 a 8).
 */
export async function prepareBroadcast(recordings?: Float32Array[], onProgress?: (done: number, total: number) => void): Promise<Broadcast> {
  const { size, fs } = RadioDSP
  const total = RadioMusic.parts
  const length = size * total
  const samples = new Float32Array(length)
  const stations: [StationOutput, StationOutput] = [
    { filtered: new Float32Array(length), audio: new Float32Array(length) },
    { filtered: new Float32Array(length), audio: new Float32Array(length) },
  ]
  for (let part = 0; part < total; part++) {
    const messages = stations.map((_, id) => {
      const phrase = recordings
        ? Float64Array.from(recordings[id].subarray(part * size, (part + 1) * size))
        : RadioMusic.phrase(id, part, size, fs)
      RadioDSP.lowpass(phrase)
      return phrase
    })
    const mix = RadioDSP.transmit(messages[0], messages[1])
    const from = part * size
    samples.set(mix.samples, from)
    stations.forEach((station, id) => {
      const selected = RadioDSP.selectBand(mix, id)
      const filtered = station.filtered.subarray(from, from + size)
      station.audio.set(RadioDSP.demodulate(selected, id, filtered), from)
    })
    onProgress?.(part + 1, total)
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  return { samples, stations }
}
