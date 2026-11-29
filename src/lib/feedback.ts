import { useRadio } from '../store/radioStore'

let clickContext: AudioContext | null = null

/**
 * Retorno de toque opcional (desligado por padrão): um clique curto e, em aparelhos
 * com vibração, um pulso de 8 ms. Não interfere no áudio da estação.
 */
export function touchFeedback() {
  if (!useRadio.getState().touchSound) return
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches) navigator.vibrate(8)
  clickContext ??= new AudioContext()
  const ctx = clickContext
  const osc = ctx.createOscillator()
  const env = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.value = 1800
  env.gain.setValueAtTime(0.0001, ctx.currentTime)
  env.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.004)
  env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.04)
  osc.connect(env).connect(ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + 0.05)
}
