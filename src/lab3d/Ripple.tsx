import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, Color, type Mesh, ShaderMaterial } from 'three'
import { motionAllowed } from '../lib/motion'
import { useRadio } from '../store/radioStore'
import { DECK_H } from './layout'

const SIZE = 6

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

/** Ondas concêntricas que se afastam do ponto de impacto e se amortecem (superfície líquida). */
const FRAGMENT = /* glsl */ `
uniform float uT;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * vec2(1.0, 1.0);
  float d = length(p) * 2.0;
  float front = uT * 1.25;
  float wave = sin((d - front) * 46.0);
  float ring = smoothstep(0.0, 0.08, front - d) * exp(-(front - d) * 5.0);
  float fade = (1.0 - smoothstep(0.55, 1.0, uT)) * (1.0 - smoothstep(0.75, 1.0, d));
  float a = max(0.0, wave) * ring * fade;
  gl_FragColor = vec4(uColor * (0.6 + a), a * 0.9);
}`

/**
 * Gota e ondulação (linguagem da referência KIRA): ao selecionar uma faixa, uma gota de luz cai na
 * frequência central e a superfície do deck ondula. É só ênfase visual da sintonia, sem dados.
 */
export function Ripple({ x, color }: { x: number; color: string }) {
  const mode = useRadio((s) => s.labMode)
  const drop = useRef<Mesh>(null)
  const born = useRef<number | null>(null)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uT: { value: 0 }, uColor: { value: new Color(color) } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [color],
  )
  useEffect(() => () => material.dispose(), [material])
  const enabled = motionAllowed() && mode !== 'tecnico'

  useFrame(({ clock }) => {
    if (!enabled) return
    if (born.current === null) {
      // Só começa quando o deck já está na tela (ele pode estar esperando uma transição).
      let node = drop.current?.parent ?? null
      while (node) {
        if (!node.visible) return
        node = node.parent
      }
      born.current = clock.elapsedTime + 0.25
    }
    const t = Math.max(0, clock.elapsedTime - born.current)
    const fall = 0.38
    if (drop.current) {
      const k = Math.min(1, t / fall)
      drop.current.visible = k < 1
      drop.current.position.y = DECK_H + 1.4 - (DECK_H + 1.4) * k * k
      drop.current.scale.set(1, 1 + 1.6 * k, 1)
    }
    material.uniforms.uT.value = Math.max(0, Math.min(1, (t - fall) / 1.5))
  })

  if (!enabled) return null
  return (
    <group position={[x, 0.012, 0]}>
      <mesh ref={drop}>
        <sphereGeometry args={[0.09, 16, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} material={material}>
        <planeGeometry args={[SIZE, SIZE * 0.5]} />
      </mesh>
    </group>
  )
}
