/// <reference lib="webworker" />
// Prepara as duas estações fora da tela e avisa o progresso a cada bloco.
import { prepareBroadcast } from '../dsp/prepare'

export type WorkerMessage =
  | { type: 'progress'; done: number; total: number }
  | { type: 'done'; samples: Float32Array; filtered: [Float32Array, Float32Array]; audio: [Float32Array, Float32Array] }

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = async (event: MessageEvent<Float32Array[] | null>) => {
  const result = await prepareBroadcast(event.data ?? undefined, (done, total) =>
    scope.postMessage({ type: 'progress', done, total } satisfies WorkerMessage),
  )
  const [am, fm] = result.stations
  const message: WorkerMessage = {
    type: 'done',
    samples: result.samples,
    filtered: [am.filtered, fm.filtered],
    audio: [am.audio, fm.audio],
  }
  scope.postMessage(message, [result.samples.buffer, am.filtered.buffer, fm.filtered.buffer, am.audio.buffer, fm.audio.buffer])
}
