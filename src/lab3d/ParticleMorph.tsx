import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial } from 'three'

/** Uma transformação: cada partícula vai de `start` até `end` com atraso, cor e opacidade próprias. */
export interface MorphSpec {
  count: number
  start: Float32Array
  end: Float32Array
  /** Atraso de 0 a 1 (fração da duração). */
  delay: Float32Array
  colorStart: Float32Array
  colorEnd: Float32Array
  /** Opacidade inicial e final, intercaladas (a0, a1, a0, a1…). */
  alpha: Float32Array
  /** Altura extra do arco no meio do caminho (as partículas "decolam"). */
  lift: Float32Array
  /** Duração em segundos. */
  duration: number
}

const VERTEX = /* glsl */ `
attribute vec3 aEnd;
attribute float aDelay;
attribute vec3 aC0;
attribute vec3 aC1;
attribute vec2 aAlpha;
attribute float aLift;
uniform float uT;
uniform float uSize;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float span = 0.58;
  float t = clamp((uT - aDelay * (1.0 - span)) / span, 0.0, 1.0);
  float e = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  vec3 mid = mix(position, aEnd, 0.5) + vec3(0.0, aLift, aLift * 0.55);
  vec3 p = mix(mix(position, mid, e), mix(mid, aEnd, e), e);
  vColor = mix(aC0, aC1, e);
  vAlpha = mix(aAlpha.x, aAlpha.y, e) * smoothstep(0.0, 0.06, uT);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // Maiores no meio do voo: dá a sensação de que o dado "se solta" e "assenta".
  gl_PointSize = uSize * (1.0 + 1.4 * sin(3.14159 * e)) / -mv.z;
}`

const FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d);
  gl_FragColor = vec4(vColor * (0.85 + 0.6 * a), a * vAlpha);
}`

/**
 * Executa uma sequência de transformações por partículas (uma depois da outra) e avisa ao terminar.
 * As posições de origem e destino vêm dos dados reais; o voo é só a metáfora da operação.
 */
export function ParticleMorph({ specs, onPhase, onDone }: { specs: MorphSpec[]; onPhase?: (i: number) => void; onDone: () => void }) {
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const phase = useRef(0)
  const started = useRef<number | null>(null)
  const done = useRef(false)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uT: { value: 0 }, uSize: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [],
  )
  const geometries = useMemo(
    () =>
      specs.map((s) => {
        const g = new BufferGeometry()
        g.setAttribute('position', new BufferAttribute(s.start, 3))
        g.setAttribute('aEnd', new BufferAttribute(s.end, 3))
        g.setAttribute('aDelay', new BufferAttribute(s.delay, 1))
        g.setAttribute('aC0', new BufferAttribute(s.colorStart, 3))
        g.setAttribute('aC1', new BufferAttribute(s.colorEnd, 3))
        g.setAttribute('aAlpha', new BufferAttribute(s.alpha, 2))
        g.setAttribute('aLift', new BufferAttribute(s.lift, 1))
        return g
      }),
    [specs],
  )
  const points = useRef<import('three').Points>(null)

  useEffect(
    () => () => {
      geometries.forEach((g) => g.dispose())
    },
    [geometries],
  )
  useEffect(() => () => material.dispose(), [material])

  useFrame(({ clock }) => {
    if (done.current || !points.current) return
    if (started.current === null) {
      started.current = clock.elapsedTime
      onPhase?.(0)
    }
    const spec = specs[phase.current]
    const t = (clock.elapsedTime - started.current) / spec.duration
    material.uniforms.uT.value = Math.min(1, t)
    material.uniforms.uSize.value = 32 * dpr * (size.height / 700)
    if (t >= 1) {
      if (phase.current < specs.length - 1) {
        phase.current++
        started.current = clock.elapsedTime
        points.current.geometry = geometries[phase.current]
        onPhase?.(phase.current)
      } else {
        done.current = true
        onDone()
      }
    }
  })

  return <points ref={points} geometry={geometries[0]} material={material} frustumCulled={false} renderOrder={30} />
}
