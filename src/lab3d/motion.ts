// Curvas de movimento e o "relógio" das transições do laboratório.
import type { LabMode } from '../store/radioStore'

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
/** Passa um pouco do ponto e volta: o "assentar" de um objeto que chega. */
export const easeOutBack = (t: number, s = 1.35) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2

/** Fator de duração por modo: a apresentação usa transições mais curtas. */
export const durationScale = (mode: LabMode) => (mode === 'cinema' ? 1 : 0.7)
