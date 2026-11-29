import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { AdditiveBlending, CanvasTexture, Vector3, type Group, type Mesh } from 'three'
import { latestFrame } from '../lab/frame'
import { motionAllowed } from '../lib/motion'
import { STATIONS } from '../lib/stations'
import { useRadio } from '../store/radioStore'
import { deckConfigs } from './decks'
import { axisX, DECK_D, DECK_H, DECK_W, deckY, PROBE, stackHeight } from './layout'
import { SpectrumDeck } from './SpectrumDeck'
import { WaveDeck } from './WaveDeck'

const FOV = 30

/** Enquadra a pilha de decks com uma leve inclinação; o mouse gira um pouco a vista. */
function StageCamera({ count }: { count: number }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  const pointer = useRef({ x: 0, y: 0 })
  const current = useMemo(() => ({ pos: new Vector3(0, 6, 40), target: new Vector3() }), [])
  const goal = useMemo(() => new Vector3(), [])

  useEffect(() => {
    const el = gl.domElement
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      pointer.current = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 }
    }
    const leave = () => {
      pointer.current = { x: 0, y: 0 }
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [gl])

  useFrame((_, dt) => {
    const tan = Math.tan((FOV * Math.PI) / 360)
    const aspect = size.width / size.height
    const height = stackHeight(count) + 0.6
    const width = DECK_W + 3.2
    const distance = Math.max(height / (2 * tan), width / (2 * tan * aspect)) * 1.04
    const moving = motionAllowed()
    const yaw = -0.16 + (moving ? pointer.current.x * 0.1 : 0)
    const pitch = 0.2 + (moving ? -pointer.current.y * 0.05 : 0)
    const centerY = 0.2
    goal.set(Math.sin(yaw) * distance, centerY + Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance)
    const k = moving ? 1 - Math.exp(-dt * 3) : 1
    current.pos.lerp(goal, k)
    current.target.set(0, centerY, 0)
    camera.position.copy(current.pos)
    camera.lookAt(current.target)
  })
  return null
}

/** Cada deck sobe do chão ao entrar (uma vez); com movimento reduzido, aparece pronto. */
function Rise({ y, children }: { y: number; children: ReactNode }) {
  const group = useRef<Group>(null)
  const born = useRef<number | null>(null)
  useFrame(({ clock }) => {
    const g = group.current
    if (!g) return
    if (born.current === null) born.current = clock.elapsedTime
    const t = motionAllowed() ? Math.min(1, (clock.elapsedTime - born.current) / 0.55) : 1
    const eased = 1 - (1 - t) ** 3
    g.scale.y = Math.max(0.001, eased)
    g.position.y += (y - g.position.y) * (motionAllowed() ? 0.18 : 1)
  })
  return (
    <group ref={group} position={[0, y, 0]} scale={[1, 0.001, 1]}>
      {children}
    </group>
  )
}

/** No filtro e na comparação, o cursor vira uma coluna de luz que atravessa todos os decks. */
function ProbeColumn({ count }: { count: number }) {
  const mesh = useRef<Mesh>(null)
  const bottom = deckY(count - 1, count)
  const top = deckY(0, count) + DECK_H
  useFrame(() => {
    const x = latestFrame.current?.panels[0]?.reading.x
    if (mesh.current && x !== undefined) mesh.current.position.x = axisX(x)
  })
  return (
    <mesh ref={mesh} position={[0, (bottom + top) / 2, DECK_D * 0.18]}>
      <boxGeometry args={[0.05, top - bottom, 0.05]} />
      <meshBasicMaterial color={PROBE} transparent opacity={0.18} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/** Brilho difuso no chão do palco, para os decks não flutuarem no vazio. */
function FloorGlow({ y, color }: { y: number; color: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const pen = canvas.getContext('2d')!
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,0.55)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    pen.fillStyle = g
    pen.fillRect(0, 0, 128, 128)
    return new CanvasTexture(canvas)
  }, [])
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, y - 0.05, 0]}>
      <planeGeometry args={[DECK_W * 1.8, DECK_D * 5]} />
      <meshBasicMaterial map={texture} color={color} transparent opacity={0.35} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

export default function LabStage({ label }: { label: string }) {
  const stage = useRadio((s) => s.stage)
  const station = useRadio((s) => s.station)
  const comparing = useRadio((s) => s.comparing)
  const revealed = useRadio((s) => s.revealed)
  const decks = deckConfigs(stage, station, comparing, revealed)
  const n = decks.length
  const column = n > 1 && decks.every((d) => d.kind === 'spectrum' && !d.musical)

  return (
    <Canvas
      className="lab-stage-canvas"
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      camera={{ fov: FOV, near: 0.1, far: 300, position: [0, 6, 40] }}
      onCreated={({ gl }) => {
        // Sem a checagem síncrona de shaders (custa desempenho e só gera avisos do ANGLE).
        gl.debug.checkShaderErrors = false
        gl.domElement.setAttribute('role', 'img')
        gl.domElement.setAttribute('aria-label', label)
      }}
    >
      <StageCamera count={n} />
      <FloorGlow y={deckY(n - 1, n)} color={STATIONS[station].color} />
      {decks.map((deck, i) => (
        <Rise key={`${deck.id}-${deck.kind}-${deck.musical}-${stage}-${comparing}`} y={deckY(i, n)}>
          {deck.kind === 'spectrum' ? <SpectrumDeck config={deck} /> : <WaveDeck config={deck} />}
        </Rise>
      ))}
      {column ? <ProbeColumn count={n} /> : null}
    </Canvas>
  )
}
