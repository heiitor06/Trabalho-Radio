import { CanvasTexture } from 'three'
import { IMG_H, IMG_W } from './layout'

// Máscaras das camadas, desenhadas sobre a foto (coordenadas em pixels da foto).
// Branco = a camada aparece; bordas suavizadas para o parallax não mostrar emendas.

const SCALE = 0.5

function mask(blur: number, draw: (pen: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = IMG_W * SCALE
  canvas.height = IMG_H * SCALE
  const pen = canvas.getContext('2d')!
  pen.filter = `blur(${blur * SCALE}px)`
  pen.scale(SCALE, SCALE)
  draw(pen)
  const texture = new CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function polygon(pen: CanvasRenderingContext2D, points: [number, number][]) {
  pen.beginPath()
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)))
  pen.closePath()
  pen.fill()
}

/** Painel: tudo, menos o para-brisa (por onde se vê a oficina, que fica mais longe). */
export const dashboardMask = () =>
  mask(10, (pen) => {
    pen.fillStyle = '#fff'
    pen.fillRect(-40, -40, IMG_W + 80, IMG_H + 80)
    pen.fillStyle = '#000'
    polygon(pen, [[256, -40], [1284, -40], [1206, 248], [1000, 240], [620, 244], [298, 252]])
    // O retrovisor pertence à cabine, não à oficina.
    pen.fillStyle = '#fff'
    pen.beginPath()
    pen.ellipse(737, 34, 132, 44, 0, 0, Math.PI * 2)
    pen.fill()
  })

/** Volante: o aro e o miolo, sem a abertura onde aparece o quadro de instrumentos. */
export const wheelMask = () =>
  mask(5, (pen) => {
    pen.fillStyle = '#fff'
    pen.beginPath()
    pen.ellipse(440, 422, 186, 182, 0, 0, Math.PI * 2)
    pen.fill()
    pen.fillStyle = '#000'
    pen.beginPath()
    pen.ellipse(440, 336, 142, 84, 0, 0, Math.PI * 2)
    pen.fill()
  })

/** Bancos, console e portas na parte de baixo: a camada mais próxima. */
export const nearMask = () =>
  mask(24, (pen) => {
    pen.fillStyle = '#fff'
    pen.fillRect(-40, 735, IMG_W + 80, IMG_H)
  })
