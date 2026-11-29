// Geometria da cabine. Tudo é medido em pixels da foto da equipe (1536 × 1024) e
// convertido para o mundo 3D: cada camada fica numa profundidade e é escalada para,
// com a câmera parada, coincidir exatamente com a foto. Ao mover a câmera, as camadas
// se deslocam em velocidades diferentes (parallax).

export const IMG_W = 1536
export const IMG_H = 1024
export const FOV = 40
/** Profundidade do painel (camada de referência). */
export const D_REF = 10
/** Unidades do mundo por pixel da foto, no painel, com a foto cobrindo a altura do campo de visão. */
export const UNIT = (2 * D_REF * Math.tan((FOV * Math.PI) / 360)) / IMG_H
/** Folga para o parallax não revelar as bordas da foto. */
const OVERSCAN = 1.08

export const DEPTH = {
  outside: 30,
  dashboard: D_REF,
  wheel: 8.8,
  near: 7.6,
} as const

/** Escala que faz a foto cobrir a tela inteira (como `object-fit: cover`). */
export const coverScale = (aspect: number) => Math.max(1, aspect / (IMG_W / IMG_H)) * OVERSCAN

/** Posição no mundo de um ponto da foto, numa profundidade. */
export function photoToWorld(px: number, py: number, depth: number, cover: number): [number, number, number] {
  const k = UNIT * cover * (depth / D_REF)
  return [(px - IMG_W / 2) * k, (IMG_H / 2 - py) * k, -depth]
}

/** Tamanho no mundo de um trecho da foto, numa profundidade. */
export const photoSize = (pixels: number, depth: number, cover: number) => pixels * UNIT * cover * (depth / D_REF)

/** A tela da central na foto (área preta) e os botões redondos abaixo dela. */
export const SCREEN_RECT = { x: 700, y: 296, w: 166, h: 227 }
export const KNOBS = { volume: { x: 700, y: 557 }, tuning: { x: 868, y: 557 }, radius: 21 }
