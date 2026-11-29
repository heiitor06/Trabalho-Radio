import { Text } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { latestFrame, type PanelId } from '../lab/frame'
import { PROBE_MAX } from '../lab/plot'
import { motionAllowed } from '../lib/motion'
import { useRadio } from '../store/radioStore'
import { axisX, DECK_D, DECK_H, DECK_W, FONT, FONT_STRONG, GRID, INK, INK_2, INK_3, PROBE } from './layout'

export interface Tick {
  /** Posição no eixo, de 0 a 1. */
  at: number
  label: string
}

interface DeckFrameProps {
  id: PanelId
  title: string
  xTicks: Tick[]
  xUnit: string
  yTicks: Tick[]
  yUnit: string
  children?: ReactNode
}

/** Segmentos de grade: verticais no chão e na parede, horizontais na parede. */
function gridGeometry(xTicks: Tick[], yTicks: Tick[]) {
  const v: number[] = []
  const back = -DECK_D / 2
  const front = DECK_D / 2
  for (const t of xTicks) {
    const x = axisX(t.at)
    v.push(x, 0, front, x, 0, back, x, 0, back, x, DECK_H, back)
  }
  for (const t of yTicks) {
    const y = t.at * DECK_H
    v.push(-DECK_W / 2, y, back, DECK_W / 2, y, back)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(v, 3))
  return geometry
}

/**
 * Moldura de um deck: chão de vidro, parede com grade, eixos legíveis (texto SDF nítido),
 * título, feixe do cursor de leitura e a superfície que recebe o toque para ler valores.
 */
export function DeckFrame({ id, title, xTicks, xUnit, yTicks, yUnit, children }: DeckFrameProps) {
  const grid = useMemo(() => gridGeometry(xTicks, yTicks), [xTicks, yTicks])
  const beam = useRef<Group>(null)
  const dot = useRef<Mesh>(null)
  const ring = useRef<Mesh>(null)
  const set = useRadio((s) => s.set)

  useFrame(({ clock }) => {
    const reading = latestFrame.current?.panels.find((p) => p.id === id)?.reading
    if (!reading || !beam.current) return
    beam.current.position.x = axisX(reading.x)
    if (dot.current) dot.current.position.y = reading.level * DECK_H
    if (ring.current) {
      ring.current.position.y = reading.level * DECK_H
      const phase = motionAllowed() ? (clock.elapsedTime * 0.9) % 1 : 0.4
      ring.current.scale.setScalar(1 + phase * 2.2)
      ;(ring.current.material as MeshBasicMaterial).opacity = 0.7 * (1 - phase)
    }
  })

  const probeAt = (event: ThreeEvent<PointerEvent>) => {
    const local = event.object.worldToLocal(event.point.clone())
    const fraction = (local.x + DECK_W / 2) / DECK_W
    set({ probe: Math.round(PROBE_MAX * Math.max(0, Math.min(1, fraction))) })
  }

  return (
    <group>
      {/* Chão e parede de vidro escuro. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]}>
        <planeGeometry args={[DECK_W, DECK_D]} />
        <meshBasicMaterial color="#0b1218" transparent opacity={0.72} depthWrite={false} />
      </mesh>
      <mesh position={[0, DECK_H / 2, -DECK_D / 2 - 0.002]}>
        <planeGeometry args={[DECK_W, DECK_H]} />
        <meshBasicMaterial color="#0d151c" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <lineSegments geometry={grid}>
        <lineBasicMaterial color={GRID} transparent opacity={0.9} depthWrite={false} />
      </lineSegments>
      {/* Borda frontal: o eixo horizontal. */}
      <mesh position={[0, 0.004, DECK_D / 2]}>
        <boxGeometry args={[DECK_W, 0.012, 0.012]} />
        <meshBasicMaterial color={INK_3} toneMapped={false} />
      </mesh>

      <Text font={FONT_STRONG} fontSize={0.44} color={INK} anchorX="left" anchorY="bottom" position={[-DECK_W / 2, DECK_H + 0.6, -DECK_D / 2]}>
        {title}
      </Text>
      {xTicks.map((t) => (
        <Text key={`x${t.label}`} font={FONT} fontSize={0.3} color={INK_2} anchorX="center" anchorY="top" position={[axisX(t.at), -0.12, DECK_D / 2 + 0.02]}>
          {t.label}
        </Text>
      ))}
      <Text font={FONT} fontSize={0.22} color={INK_3} anchorX="left" anchorY="top" position={[DECK_W / 2 + 0.2, -0.12, DECK_D / 2 + 0.02]}>
        {xUnit}
      </Text>
      {yTicks.map((t) => (
        <Text key={`y${t.label}`} font={FONT} fontSize={0.27} color={INK_2} anchorX="right" anchorY="middle" position={[-DECK_W / 2 - 0.16, t.at * DECK_H, -DECK_D / 2]}>
          {t.label}
        </Text>
      ))}
      <Text font={FONT} fontSize={0.2} color={INK_3} anchorX="right" anchorY="bottom" position={[-DECK_W / 2 - 0.16, DECK_H + 0.18, -DECK_D / 2]}>
        {yUnit}
      </Text>

      {children}

      {/* Feixe do cursor de leitura: atravessa o deck na posição lida. */}
      <group ref={beam}>
        <mesh position={[0, DECK_H / 2, 0]}>
          <boxGeometry args={[0.018, DECK_H, 0.018]} />
          <meshBasicMaterial color={PROBE} transparent opacity={0.9} toneMapped={false} depthWrite={false} />
        </mesh>
        <mesh position={[0, DECK_H / 2, 0]}>
          <boxGeometry args={[0.12, DECK_H, 0.12]} />
          <meshBasicMaterial color={PROBE} transparent opacity={0.08} blending={AdditiveBlending} toneMapped={false} depthWrite={false} />
        </mesh>
        <mesh ref={dot} position={[0, 0, DECK_D * 0.18]}>
          <sphereGeometry args={[0.075, 20, 12]} />
          <meshBasicMaterial color={PROBE} toneMapped={false} />
        </mesh>
        <mesh ref={ring} position={[0, 0, DECK_D * 0.18]}>
          <ringGeometry args={[0.1, 0.13, 40]} />
          <meshBasicMaterial color={PROBE} transparent opacity={0.6} blending={AdditiveBlending} toneMapped={false} depthWrite={false} />
        </mesh>
      </group>

      {/* Superfície invisível para ler valores com o ponteiro. */}
      <mesh
        position={[0, DECK_H / 2, DECK_D / 2 + 0.05]}
        onPointerDown={(e) => {
          e.stopPropagation()
          ;(e.target as Element | null)?.setPointerCapture?.(e.pointerId)
          probeAt(e)
        }}
        onPointerMove={(e) => {
          if (e.buttons) probeAt(e)
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'crosshair'
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
        }}
      >
        <planeGeometry args={[DECK_W, DECK_H + 0.6]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}
