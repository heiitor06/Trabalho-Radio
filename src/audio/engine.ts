// Preparo das estações e reprodução do áudio recuperado (porte de interface.js).
// Os dados grandes vivem aqui, fora do React; a interface lê pelo `broadcast()`.
import { RadioDSP } from '../dsp/radio'
import { RadioMusic } from '../dsp/music'
import type { StationId } from '../lib/stations'
import { STATIONS } from '../lib/stations'
import { useRadio } from '../store/radioStore'
import type { WorkerMessage } from '../worker/prepare.worker'

export interface BroadcastData {
  samples: Float32Array
  stations: [{ filtered: Float32Array; audio: Float32Array }, { filtered: Float32Array; audio: Float32Array }]
}

let data: BroadcastData | null = null
let preparing: Promise<void> | null = null
let ctx: AudioContext | null = null
let gain: GainNode | null = null
let source: AudioBufferSourceNode | null = null
let startedAt = 0
let offset = 0
let muted = false
let ticket = 0
const buffers: (AudioBuffer | null)[] = [null, null]

export const broadcast = () => data

const store = () => useRadio.getState()

/** Busca e decodifica as gravações a 48 kHz (decodeAudioData só existe na thread principal). */
async function loadRecordings(): Promise<Float32Array[]> {
  const decoder = new OfflineAudioContext(1, 1, RadioDSP.fs)
  return Promise.all(
    RadioMusic.tracks.map(async (track) => {
      const response = await fetch(track.file)
      if (!response.ok) throw Error(`Falha ao carregar ${track.title}`)
      const audio = await decoder.decodeAudioData(await response.arrayBuffer())
      return audio.getChannelData(0).slice()
    }),
  )
}

function runWorker(recordings: Float32Array[] | null): Promise<BroadcastData> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../worker/prepare.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data
      if (message.type === 'progress') {
        store().set({ prep: { ...store().prep, done: message.done, total: message.total } })
        return
      }
      worker.terminate()
      resolve({
        samples: message.samples,
        stations: [
          { filtered: message.filtered[0], audio: message.audio[0] },
          { filtered: message.filtered[1], audio: message.audio[1] },
        ],
      })
    }
    worker.onerror = (event) => {
      worker.terminate()
      reject(Error(event.message))
    }
    worker.postMessage(recordings, recordings ? recordings.map((r) => r.buffer) : [])
  })
}

/** Começa (uma vez) o preparo das duas estações, com progresso por bloco. */
export function prepare(): Promise<void> {
  if (preparing) return preparing
  store().set({ prep: { status: 'loading', done: 0, total: RadioMusic.parts, source: null }, message: 'Preparando as duas estações…' })
  preparing = (async () => {
    let recordings: Float32Array[] | null = null
    try {
      recordings = await loadRecordings()
    } catch {
      recordings = null
    }
    data = await runWorker(recordings)
    store().set({
      prep: { status: 'ready', done: RadioMusic.parts, total: RadioMusic.parts, source: recordings ? 'gravacoes' : 'partituras' },
      message: 'Pronto para ouvir',
    })
  })().catch(() => {
    preparing = null
    store().set({
      prep: { ...store().prep, status: 'error' },
      message: 'Falha ao preparar as músicas. Toque em ouvir para tentar de novo.',
    })
  })
  return preparing
}

/** Posição da faixa (s). As duas estações compartilham a mesma linha do tempo. */
export function position(): number {
  if (!source || !ctx) return offset
  return (ctx.currentTime - startedAt) % source.buffer!.duration
}

export const positionIndex = () => Math.floor(position() * RadioDSP.fs)

/** Duração da faixa (s); as duas estações têm o mesmo comprimento. Zero antes do preparo. */
export const trackDuration = () => (data ? data.stations[0].audio.length / RadioDSP.fs : 0)

function stopSource() {
  if (source) {
    source.stop()
    source.disconnect()
    source = null
  }
}

function targetGain() {
  return muted ? 0 : store().volume / 100
}

/** Toca a música recuperada da estação atual, a partir da posição guardada. */
export async function play(): Promise<void> {
  const request = ++ticket
  store().set({ starting: true })
  try {
    if (!ctx) {
      ctx = new AudioContext()
      gain = ctx.createGain()
      gain.connect(ctx.destination)
      gain.gain.value = targetGain()
    }
    await ctx.resume()
    store().set({ message: 'Sintonizando…' })
    if (!data) await prepare()
    if (!data || request !== ticket) return
    const id = store().station
    if (!buffers[id]) {
      const signal = data.stations[id].audio
      const buffer = ctx.createBuffer(1, signal.length, RadioDSP.fs)
      buffer.copyToChannel(signal as Float32Array<ArrayBuffer>, 0)
      buffers[id] = buffer
    }
    stopSource()
    source = ctx.createBufferSource()
    source.buffer = buffers[id]
    source.loop = true
    source.connect(gain!)
    startedAt = ctx.currentTime - offset
    source.start(0, offset)
    store().set({ playing: true, message: 'Reproduzindo a música recuperada' })
  } catch {
    stopSource()
    store().set({ playing: false, message: 'Falha ao iniciar o áudio. Toque para tentar novamente.' })
  } finally {
    if (request === ticket) store().set({ starting: false })
  }
}

export function pause(message = 'Pausado') {
  offset = position()
  ++ticket
  stopSource()
  store().set({ playing: false, starting: false, message })
}

export function toggle() {
  if (store().playing) pause()
  else void play()
}

/** Troca de estação mantendo a posição da faixa; se estava tocando, continua tocando. */
export function selectStation(next: StationId) {
  const state = store()
  if (state.station === next) {
    state.set({ needleHz: STATIONS[next].carrier })
    return
  }
  const resume = state.playing || state.starting
  offset = position()
  stopSource()
  state.set({ station: next, needleHz: STATIONS[next].carrier, playing: false, message: 'Pronto para ouvir' })
  if (resume) void play()
}

export function setVolume(volume: number) {
  store().set({ volume })
  if (gain && ctx) gain.gain.setTargetAtTime(targetGain(), ctx.currentTime, 0.015)
}

/** Silencia sem parar o relógio: usado com o ponteiro do dial entre as estações. */
export function setMuted(next: boolean) {
  muted = next
  if (gain && ctx) gain.gain.setTargetAtTime(targetGain(), ctx.currentTime, 0.02)
}

/** Para a reprodução sem reiniciar o relógio (comparação do laboratório). */
export function freeze() {
  if (store().playing) pause()
  ++ticket
}

export function audioContext() {
  return ctx
}
