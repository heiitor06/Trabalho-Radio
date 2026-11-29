import { Html, RoundedBox, useTexture } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  PMREMGenerator,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { setVolume } from '../../audio/engine'
import { sweepTo } from '../../audio/tuner'
import { motionAllowed } from '../../lib/motion'
import { DIAL_MAX, DIAL_MIN, STATIONS } from '../../lib/stations'
import { useRadio } from '../../store/radioStore'
import { CentralUI, SCREEN_H, SCREEN_W } from '../hmi/CentralUI'
import { coverScale, DEPTH, FOV, IMG_H, IMG_W, KNOBS, photoSize, photoToWorld, SCREEN_RECT } from './layout'
import { dashboardMask, nearMask } from './masks'

const PHOTO = 'assets/toro-laboratorio.png'

/** Um botão giratório está sendo arrastado: a câmera não deve "olhar ao redor" junto. */
const knobGrab = { active: false }

function useCover() {
  const size = useThree((s) => s.size)
  return coverScale(size.width / size.height)
}

/** Reflexos do vidro e do metal sem nenhum arquivo externo (ambiente procedural). */
function StudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

interface LayerProps {
  photo: Texture
  alpha?: Texture
  depth: number
  order: number
}

/** Uma camada da foto numa profundidade, escalada para coincidir com a foto parada. */
function PhotoLayer({ photo, alpha, depth, order }: LayerProps) {
  const cover = useCover()
  const [x, y, z] = photoToWorld(IMG_W / 2, IMG_H / 2, depth, cover)
  return (
    <mesh position={[x, y, z]} renderOrder={order}>
      <planeGeometry args={[photoSize(IMG_W, depth, cover), photoSize(IMG_H, depth, cover)]} />
      <meshBasicMaterial map={photo} alphaMap={alpha} transparent={!!alpha} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

function Cabin() {
  const photo = useTexture(PHOTO)
  photo.colorSpace = SRGBColorSpace
  const masks = useMemo(() => ({ dashboard: dashboardMask(), near: nearMask() }), [])
  useEffect(() => () => Object.values(masks).forEach((m) => m.dispose()), [masks])
  return (
    <group>
      <PhotoLayer photo={photo} depth={DEPTH.outside} order={0} />
      <PhotoLayer photo={photo} alpha={masks.dashboard} depth={DEPTH.dashboard} order={1} />
      <PhotoLayer photo={photo} alpha={masks.near} depth={DEPTH.near} order={5} />
    </group>
  )
}

function radialTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!
  const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,0.9)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.25)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  pen.fillStyle = g
  pen.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}

/** Centro da tela da central no mundo e o seu tamanho. */
function useScreenFrame() {
  const cover = useCover()
  const depth = DEPTH.dashboard - 0.03
  const center = photoToWorld(SCREEN_RECT.x + SCREEN_RECT.w / 2, SCREEN_RECT.y + SCREEN_RECT.h / 2, depth, cover)
  return { center, w: photoSize(SCREEN_RECT.w, depth, cover), h: photoSize(SCREEN_RECT.h, depth, cover), cover }
}

/** A central multimídia: moldura e vidro em 3D, interface HTML presa à tela, luz emitida. */
function CentralDisplay({ onOpenLab }: { onOpenLab: () => void }) {
  const { center, w, h } = useScreenFrame()
  const view = useRadio((s) => s.view)
  const station = useRadio((s) => s.station)
  const playing = useRadio((s) => s.playing)
  const setView = useRadio((s) => s.setView)
  const glow = useRef<MeshBasicMaterial>(null)
  const glowTexture = useMemo(() => radialTexture(), [])
  const color = useMemo(() => new Color(), [])
  useFrame((_, dt) => {
    if (!glow.current) return
    const target = (view === 'cockpit' ? 0.22 : 0.32) + (playing ? 0.12 : 0)
    glow.current.opacity += (target - glow.current.opacity) * Math.min(1, dt * 3)
    glow.current.color.lerp(color.set(STATIONS[station].color), Math.min(1, dt * 2))
  })
  const pad = w * 0.035
  // Html transform: 1 px de CSS = 0,025 unidade × scale (drei, distanceFactor padrão).
  const htmlScale = w / (SCREEN_W * 0.025)
  return (
    <group position={center}>
      <mesh position={[0, 0, -0.05]} renderOrder={2}>
        <planeGeometry args={[w * 2.6, h * 1.9]} />
        <meshBasicMaterial ref={glow} map={glowTexture} transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <RoundedBox args={[w + pad * 2, h + pad * 2, 0.045]} radius={pad * 0.9} smoothness={4} position={[0, 0, -0.012]}>
        <meshPhysicalMaterial color="#0b0d10" metalness={0.35} roughness={0.22} clearcoat={1} clearcoatRoughness={0.08} />
      </RoundedBox>
      <Html
        transform
        position={[0, 0, 0.012]}
        scale={htmlScale}
        zIndexRange={[5, 0]}
        className="central-host"
        style={{ width: SCREEN_W, height: SCREEN_H }}
      >
        <div className="relative" style={{ width: SCREEN_W, height: SCREEN_H }}>
          <div inert={view === 'cockpit'} className="h-full w-full">
            <CentralUI onOpenLab={onOpenLab} />
          </div>
          {view === 'cockpit' ? (
            <button type="button" className="screen-enter" aria-label="Abrir a central multimídia" onClick={() => setView('central')} />
          ) : null}
        </div>
      </Html>
    </group>
  )
}

function labelTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 48
  const pen = canvas.getContext('2d')!
  pen.font = '600 30px Barlow, sans-serif'
  pen.fillStyle = '#c9d1d8'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText(text, 64, 26)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

interface KnobProps {
  kind: 'volume' | 'tuning'
}

/** Botão giratório real: VOL muda o volume do player; SINT leva o ponteiro à outra estação. */
function Knob({ kind }: KnobProps) {
  const cover = useCover()
  const spot = KNOBS[kind]
  const depth = DEPTH.dashboard - 0.04
  const position = photoToWorld(spot.x, spot.y, depth, cover)
  const r = photoSize(KNOBS.radius, depth, cover)
  const body = useRef<Group>(null)
  const ring = useRef<Mesh>(null)
  const hovered = useRef(false)
  const drag = useRef(0)
  const label = useMemo(() => labelTexture(kind === 'volume' ? 'VOL' : 'SINT'), [kind])
  useFrame((_, dt) => {
    const state = useRadio.getState()
    const fraction = kind === 'volume' ? state.volume / 100 : (state.needleHz - DIAL_MIN) / (DIAL_MAX - DIAL_MIN)
    const angle = -(fraction * 1.5 - 0.75) * Math.PI
    if (body.current) body.current.rotation.z += (angle - body.current.rotation.z) * Math.min(1, dt * 14)
    if (ring.current) {
      const material = ring.current.material as MeshBasicMaterial
      material.color.set(kind === 'tuning' ? STATIONS[state.station].color : '#e8ecef')
      material.opacity += ((hovered.current ? 1 : 0.55) - material.opacity) * Math.min(1, dt * 8)
    }
  })
  const turn = (amount: number) => {
    if (kind === 'volume') {
      setVolume(Math.round(Math.max(0, Math.min(100, useRadio.getState().volume + amount))))
      return
    }
    drag.current += amount
    if (Math.abs(drag.current) >= 18) {
      sweepTo(drag.current > 0 ? 1 : 0)
      drag.current = 0
    }
  }
  const handlers = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      hovered.current = true
      document.body.style.cursor = 'grab'
    },
    onPointerOut: () => {
      hovered.current = false
      document.body.style.cursor = ''
    },
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      ;(e.target as Element).setPointerCapture(e.pointerId)
      knobGrab.active = true
      drag.current = 0
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!(e.target as Element).hasPointerCapture?.(e.pointerId)) return
      e.stopPropagation()
      turn((e.nativeEvent.movementX - e.nativeEvent.movementY) * 0.5)
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      knobGrab.active = false
      ;(e.target as Element).releasePointerCapture?.(e.pointerId)
    },
    onWheel: (e: ThreeEvent<WheelEvent>) => {
      e.stopPropagation()
      turn(e.nativeEvent.deltaY < 0 ? 20 : -20)
    },
  }
  return (
    <group position={position}>
      <mesh ref={ring} position={[0, 0, 0.004]}>
        <ringGeometry args={[r * 1.02, r * 1.16, 48]} />
        <meshBasicMaterial transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <group ref={body}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, r * 0.35]} {...handlers}>
          <cylinderGeometry args={[r, r * 1.04, r * 0.7, 48]} />
          <meshStandardMaterial color="#2b3036" metalness={0.85} roughness={0.32} />
        </mesh>
        <mesh position={[0, r * 0.62, r * 0.72]}>
          <boxGeometry args={[r * 0.12, r * 0.42, r * 0.02]} />
          <meshBasicMaterial color="#f4f1ea" toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[0, -r * 1.75, 0.01]}>
        <planeGeometry args={[r * 2.2, r * 0.82]} />
        <meshBasicMaterial map={label} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Ondas de rádio desenhadas fora do carro. Ilustração didática, fora de escala. */
function Waves() {
  const cover = useCover()
  const visible = useRadio((s) => s.waves)
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const pen = canvas.getContext('2d')!
    pen.strokeStyle = '#fff'
    pen.lineWidth = 6
    pen.beginPath()
    pen.arc(128, 128, 118, 0, Math.PI * 2)
    pen.stroke()
    return new CanvasTexture(canvas)
  }, [])
  const rings = useRef<Mesh[]>([])
  const sources = [
    { station: 0, at: photoToWorld(420, 120, DEPTH.outside - 1, cover) },
    { station: 1, at: photoToWorld(1120, 120, DEPTH.outside - 1, cover) },
  ]
  const size = photoSize(520, DEPTH.outside, cover)
  useFrame(({ clock }) => {
    rings.current.forEach((mesh, i) => {
      if (!mesh) return
      const phase = (clock.elapsedTime / 3.2 + (i % 4) / 4) % 1
      const scale = motionAllowed() ? 0.1 + phase : 0.4 + (i % 4) * 0.18
      mesh.scale.setScalar(scale)
      ;(mesh.material as MeshBasicMaterial).opacity = (motionAllowed() ? 1 - phase : 0.5) * 0.55
    })
  })
  if (!visible) return null
  return (
    <group>
      {sources.flatMap((source, s) =>
        [0, 1, 2, 3].map((k) => (
          <mesh
            key={`${s}-${k}`}
            ref={(m) => {
              if (m) rings.current[s * 4 + k] = m
            }}
            position={source.at}
            renderOrder={0.5}
          >
            <planeGeometry args={[size, size]} />
            <meshBasicMaterial map={texture} color={STATIONS[source.station].color} transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        )),
      )}
    </group>
  )
}

/** Câmera: cabine (com movimento de cabeça), inclinação até a central e laboratório. */
function CameraRig() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  const { cover } = useScreenFrame()
  const frame = useMemo(() => {
    const depth = DEPTH.dashboard - 0.03
    const top = SCREEN_RECT.y - 6
    const bottom = KNOBS.volume.y + KNOBS.radius + 34
    const left = KNOBS.volume.x - KNOBS.radius - 20
    const right = KNOBS.tuning.x + KNOBS.radius + 20
    return {
      center: photoToWorld((left + right) / 2, (top + bottom) / 2, depth, cover),
      w: photoSize(right - left, depth, cover),
      h: photoSize(bottom - top, depth, cover),
    }
  }, [cover])
  const pointer = useRef({ x: 0, y: 0 })
  const look = useRef({ x: 0, y: 0 })
  const current = useMemo(() => ({ pos: new Vector3(), target: new Vector3(0, 0, -10) }), [])
  const goalPos = useMemo(() => new Vector3(), [])
  const goalTarget = useMemo(() => new Vector3(), [])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 }
    }
    window.addEventListener('pointermove', onMove)
    // Arrastar pela cabine olha ao redor (limitado); funciona com mouse e toque.
    const el = gl.domElement
    let dragging = false
    const down = () => {
      dragging = useRadio.getState().view === 'cockpit'
    }
    const move = (e: PointerEvent) => {
      if (!dragging || !e.buttons || knobGrab.active) return
      look.current.x = Math.max(-0.6, Math.min(0.6, look.current.x - e.movementX * 0.003))
      look.current.y = Math.max(-0.3, Math.min(0.3, look.current.y + e.movementY * 0.003))
    }
    const up = () => {
      dragging = false
      knobGrab.active = false
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [gl])

  useFrame((_, dt) => {
    const view = useRadio.getState().view
    const moving = motionAllowed()
    const px = moving ? pointer.current.x : 0
    const py = moving ? pointer.current.y : 0
    if (view === 'cockpit') {
      goalPos.set(px * 0.18, -py * 0.1, 0)
      goalTarget.set(look.current.x, look.current.y, -DEPTH.dashboard)
    } else {
      look.current = { x: 0, y: 0 }
      // Enquadra a tela e os botões VOL/SINT logo abaixo dela (cabem também em telas estreitas).
      const fill = view === 'lab' ? 0.98 : 0.96
      const tan = Math.tan((FOV * Math.PI) / 360)
      const byHeight = frame.h / fill / (2 * tan)
      const byWidth = frame.w / fill / (2 * tan * (size.width / size.height))
      const distance = Math.max(byHeight, byWidth)
      goalPos.set(frame.center[0] + px * 0.04, frame.center[1] - py * 0.03, frame.center[2] + distance)
      goalTarget.set(frame.center[0], frame.center[1], frame.center[2])
    }
    const k = moving ? 1 - Math.exp(-dt * 3.2) : 1
    current.pos.lerp(goalPos, k)
    current.target.lerp(goalTarget, k)
    camera.position.copy(current.pos)
    camera.lookAt(current.target)
  })
  return null
}

interface SceneProps {
  onOpenLab: () => void
}

/** Cabine da Toro: foto em camadas com parallax, central 3D e botões físicos. */
export default function Scene({ onOpenLab }: SceneProps) {
  // Com o laboratório aberto a cabine fica parada atrás dele: não há por que redesenhá-la.
  const paused = useRadio((s) => s.view === 'lab')
  return (
    <Canvas
      frameloop={paused ? 'never' : 'always'}
      camera={{ fov: FOV, near: 0.05, far: 100, position: [0, 0, 0] }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="scene-canvas"
      onCreated={({ gl }) => {
        // A descrição vai no <canvas>: no contêiner, role="img" esconderia a central (HTML) dos leitores de tela.
        gl.domElement.setAttribute('role', 'img')
        gl.domElement.setAttribute('aria-label', 'Cabine da Fiat Toro num laboratório de engenharia, com a central multimídia ao centro do painel')
      }}
    >
      <color attach="background" args={['#07090b']} />
      <StudioEnvironment />
      <ambientLight intensity={0.5} />
      <directionalLight position={[2, 4, 3]} intensity={1.2} />
      <Cabin />
      <Waves />
      <CentralDisplay onOpenLab={onOpenLab} />
      <Knob kind="volume" />
      <Knob kind="tuning" />
      <CameraRig />
    </Canvas>
  )
}
