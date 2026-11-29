import { AdditiveBlending, Color, Group, NormalBlending } from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

interface GlowLineOptions {
  /** Número máximo de pontos (o buffer é alocado uma vez). */
  capacity: number
  width?: number
  halo?: boolean
  opacity?: number
}

/**
 * Linha luminosa: um traço fino e nítido com um halo largo e aditivo por baixo.
 * Os buffers são alocados uma vez e reescritos no lugar a cada atualização.
 */
export class GlowLine {
  readonly object = new Group()
  private readonly parts: Line2[] = []
  private readonly capacity: number
  private count = 0

  constructor({ capacity, width = 2.4, halo = true, opacity = 1 }: GlowLineOptions) {
    this.capacity = capacity
    const make = (linewidth: number, alpha: number, additive: boolean) => {
      const geometry = new LineGeometry()
      geometry.setPositions(new Float32Array(capacity * 3))
      geometry.setColors(new Float32Array(capacity * 3).fill(1))
      const material = new LineMaterial({
        linewidth,
        vertexColors: true,
        transparent: true,
        opacity: alpha,
        depthWrite: false,
        blending: additive ? AdditiveBlending : NormalBlending,
        toneMapped: false,
      })
      const line = new Line2(geometry, material)
      line.frustumCulled = false
      this.parts.push(line)
      this.object.add(line)
    }
    if (halo) make(width * 4.5, 0.16 * opacity, true)
    make(width, opacity, false)
  }

  /** Escreve os pontos (x, y, z) e as cores; pontos além de `count` ficam ocultos. */
  update(count: number, point: (i: number, out: [number, number, number]) => void, color: (i: number, out: Color) => void) {
    const n = Math.min(count, this.capacity)
    this.count = n
    const p: [number, number, number] = [0, 0, 0]
    const c = new Color()
    for (const line of this.parts) {
      const geometry = line.geometry
      const start = geometry.attributes.instanceStart as unknown as { data: { array: Float32Array; needsUpdate: boolean } }
      const colorStart = geometry.attributes.instanceColorStart as unknown as { data: { array: Float32Array; needsUpdate: boolean } }
      const pos = start.data.array
      const col = colorStart.data.array
      let px = 0
      let py = 0
      let pz = 0
      let cr = 0
      let cg = 0
      let cb = 0
      for (let i = 0; i < n; i++) {
        point(i, p)
        color(i, c)
        if (i > 0) {
          const k = (i - 1) * 6
          pos[k] = px
          pos[k + 1] = py
          pos[k + 2] = pz
          pos[k + 3] = p[0]
          pos[k + 4] = p[1]
          pos[k + 5] = p[2]
          col[k] = cr
          col[k + 1] = cg
          col[k + 2] = cb
          col[k + 3] = c.r
          col[k + 4] = c.g
          col[k + 5] = c.b
        }
        px = p[0]
        py = p[1]
        pz = p[2]
        cr = c.r
        cg = c.g
        cb = c.b
      }
      start.data.needsUpdate = true
      colorStart.data.needsUpdate = true
      geometry.instanceCount = Math.max(0, n - 1)
    }
  }

  setOpacity(opacity: number) {
    const [halo, core] = this.parts.length === 2 ? this.parts : [null, this.parts[0]]
    if (halo) (halo.material as LineMaterial).opacity = 0.16 * opacity
    ;(core.material as LineMaterial).opacity = opacity
  }

  get points() {
    return this.count
  }

  dispose() {
    for (const line of this.parts) {
      line.geometry.dispose()
      ;(line.material as LineMaterial).dispose()
    }
  }
}
