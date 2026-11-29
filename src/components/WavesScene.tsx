import { Grid, RoundedBox, Text } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, Color, type Mesh, type MeshBasicMaterial, type PerspectiveCamera, PMREMGenerator, Vector3 } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GlowLine } from '../lab3d/glowLine'
import { FONT, FONT_STRONG } from '../lab3d/layout'
import { motionAllowed } from '../lib/motion'
import { quietRenderer } from '../lib/renderer'
import { STATIONS, type StationId } from '../lib/stations'
import { useRadio } from '../store/radioStore'

const TOWERS: Record<StationId, Vector3> = { 0: new Vector3(-13, 0, -9), 1: new Vector3(14, 0, -11) }
const TOWER_H = 7
const ANTENNA = new Vector3(0.95, 2.55, -0.55)
const SCREEN = new Vector3(0.55, 1.55, 0)
const SPEAKER = new Vector3(0.3, 0.95, 0.97)

function Environment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    return () => {
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

/** Picape estilizada (formas simples, sem marca): carroceria, cabine, vidros, rodas e antena. */
function Pickup({ tuned }: { tuned: StationId }) {
  const screen = useRef<MeshBasicMaterial>(null)
  const speaker = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const t = motionAllowed() ? clock.elapsedTime : 0
    if (screen.current) screen.current.color.set(STATIONS[tuned].color).multiplyScalar(0.8 + 0.25 * Math.sin(t * 4))
    if (speaker.current) {
      const phase = (t * 1.6) % 1
      speaker.current.scale.setScalar(1 + phase * 2.2)
      ;(speaker.current.material as MeshBasicMaterial).opacity = 0.75 * (1 - phase)
    }
  })
  return (
    <group>
      <RoundedBox args={[4.9, 0.75, 1.95]} radius={0.18} position={[0, 0.85, 0]}>
        <meshStandardMaterial color="#3b4652" metalness={0.65} roughness={0.32} />
      </RoundedBox>
      <RoundedBox args={[2.3, 0.85, 1.8]} radius={0.22} position={[0.55, 1.6, 0]}>
        <meshStandardMaterial color="#3b4652" metalness={0.65} roughness={0.32} />
      </RoundedBox>
      {/* Vidros escuros. */}
      <RoundedBox args={[2.1, 0.6, 1.84]} radius={0.12} position={[0.55, 1.68, 0]}>
        <meshStandardMaterial color="#0d1217" metalness={0.3} roughness={0.08} transparent opacity={0.88} />
      </RoundedBox>
      {/* Central multimídia, visível pelo para-brisa. */}
      <mesh position={[SCREEN.x + 0.95, SCREEN.y, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[0.32, 0.22]} />
        <meshBasicMaterial ref={screen} toneMapped={false} />
      </mesh>
      {/* Caçamba. */}
      <mesh position={[-1.55, 1.38, 0]}>
        <boxGeometry args={[1.7, 0.32, 1.85]} />
        <meshStandardMaterial color="#323c46" metalness={0.6} roughness={0.4} />
      </mesh>
      {[
        [1.55, 0.95],
        [1.55, -0.95],
        [-1.55, 0.95],
        [-1.55, -0.95],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.45, z]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.45, 0.45, 0.32, 24]} />
          <meshStandardMaterial color="#14181c" metalness={0.2} roughness={0.7} />
        </mesh>
      ))}
      {/* Antena no teto. */}
      <mesh position={[ANTENNA.x, ANTENNA.y - 0.28, ANTENNA.z]}>
        <cylinderGeometry args={[0.02, 0.03, 0.56, 8]} />
        <meshStandardMaterial color="#c9d1d8" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Alto-falante da porta: pulsa com a estação sintonizada. */}
      <mesh ref={speaker} position={SPEAKER}>
        <ringGeometry args={[0.12, 0.16, 32]} />
        <meshBasicMaterial color={STATIONS[tuned].color} transparent opacity={0.7} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[SPEAKER.x, SPEAKER.y, SPEAKER.z - 0.01]}>
        <circleGeometry args={[0.12, 24]} />
        <meshStandardMaterial color="#0b0e11" metalness={0.4} roughness={0.5} />
      </mesh>
    </group>
  )
}

/** Torre transmissora com luz piscante e anéis que se afastam (propagação, fora de escala). */
function Tower({ id }: { id: StationId }) {
  const at = TOWERS[id]
  const color = STATIONS[id].color
  const rings = useRef<(Mesh | null)[]>([])
  const beacon = useRef<MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const t = motionAllowed() ? clock.elapsedTime : 0.4
    rings.current.forEach((m, i) => {
      if (!m) return
      const phase = (t / 2.6 + i / 4) % 1
      m.scale.setScalar(1 + phase * 26)
      ;(m.material as MeshBasicMaterial).opacity = 0.55 * (1 - phase)
    })
    if (beacon.current) beacon.current.opacity = 0.4 + 0.6 * (Math.sin(t * 5 + id) > 0 ? 1 : 0.2)
  })
  return (
    <group position={at}>
      <mesh position={[0, TOWER_H / 2, 0]}>
        <cylinderGeometry args={[0.08, 0.45, TOWER_H, 4, 6, true]} />
        <meshStandardMaterial color="#6c7885" metalness={0.8} roughness={0.35} wireframe />
      </mesh>
      <mesh position={[0, TOWER_H + 0.15, 0]}>
        <sphereGeometry args={[0.16, 16, 12]} />
        <meshBasicMaterial ref={beacon} color={color} transparent toneMapped={false} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            rings.current[i] = m
          }}
          position={[0, 0.05, 0]}
          rotation-x={-Math.PI / 2}
        >
          <ringGeometry args={[0.5, 0.56, 64]} />
          <meshBasicMaterial color={color} transparent opacity={0.5} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <Text font={FONT_STRONG} fontSize={0.55} color="#e8ecef" anchorX="center" anchorY="bottom" position={[0, TOWER_H + 0.55, 0]} outlineWidth={0.03} outlineColor="#07090b">
        {`${STATIONS[id].mode} · ${STATIONS[id].carrier / 1000} kHz`}
      </Text>
      <Text font={FONT} fontSize={0.36} color="#b4bec7" anchorX="center" anchorY="top" position={[0, TOWER_H + 0.5, 0]} outlineWidth={0.02} outlineColor="#07090b">
        {STATIONS[id].name}
      </Text>
    </group>
  )
}

/**
 * As duas transmissões como ondas luminosas da torre até a antena. A sintonizada segue acesa até a
 * central; a outra é barrada no receptor (o filtro). Ilustração: não é um cálculo eletromagnético.
 */
function Transmissions({ tuned }: { tuned: StationId }) {
  const POINTS = 260
  const lines = useMemo(() => [0, 1].map(() => new GlowLine({ capacity: POINTS, width: 2.6 })), [])
  const colors = useMemo(() => [new Color(STATIONS[0].color), new Color(STATIONS[1].color)], [])
  const tmp = useMemo(() => ({ a: new Vector3(), b: new Vector3(), dir: new Vector3(), up: new Vector3(0, 1, 0), side: new Vector3() }), [])
  useEffect(() => () => lines.forEach((l) => l.dispose()), [lines])
  useFrame(({ clock }) => {
    const time = motionAllowed() ? clock.elapsedTime : 0
    lines.forEach((line, id) => {
      const start = tmp.a.copy(TOWERS[id as StationId]).setY(TOWER_H)
      const end = tmp.b.copy(ANTENNA)
      tmp.dir.subVectors(end, start)
      tmp.side.crossVectors(tmp.dir, tmp.up).normalize()
      const length = tmp.dir.length()
      let phase = 0
      line.update(
        POINTS,
        (i, out) => {
          const t = i / (POINTS - 1)
          const along = t * length * 0.9 - time * 6
          let wave: number
          if (id === 0) wave = Math.sin(along * 2.6) * (0.5 + 0.5 * Math.sin(along * 0.22))
          else {
            phase += (2.6 * (1 + 0.5 * Math.sin(along * 0.3)) * length * 0.9) / (POINTS - 1)
            wave = Math.sin(phase - time * 6)
          }
          const amp = 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.1))
          out[0] = start.x + tmp.dir.x * t + tmp.side.x * wave * amp
          out[1] = start.y + tmp.dir.y * t + wave * amp * 0.6 + Math.sin(Math.PI * t) * 1.6
          out[2] = start.z + tmp.dir.z * t + tmp.side.z * wave * amp
        },
        (i, out) => {
          const t = i / (POINTS - 1)
          const fade = id === tuned ? 1 : 1 - 0.9 * Math.min(1, Math.max(0, (t - 0.82) / 0.15))
          out.copy(colors[id]).multiplyScalar(fade)
        },
      )
    })
  })
  return (
    <>
      {lines.map((l, i) => (
        <primitive key={i} object={l.object} />
      ))}
    </>
  )
}

/** Aproximação lenta, da paisagem até o carro, e de volta (em loop). */
function CameraMove() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const look = useMemo(() => new Vector3(0, 1.6, -2), [])
  useEffect(() => {
    // Em retrato, mantém o campo de visão horizontal (as duas torres continuam na tela).
    const aspect = size.width / size.height
    const lens = camera as PerspectiveCamera
    lens.fov = aspect < 1.4 ? Math.min(95, (2 * Math.atan(Math.tan((33 * Math.PI) / 180) / aspect) * 180) / Math.PI) : 40
    lens.updateProjectionMatrix()
  }, [camera, size])
  useFrame(({ clock }) => {
    const t = motionAllowed() ? clock.elapsedTime : 0
    const k = 0.5 - 0.5 * Math.cos((t / 14) * Math.PI * 2)
    const angle = -0.35 + 0.5 * Math.sin(t / 9)
    const r = (24 - 13 * k) * (size.width < size.height ? 1.2 : 1)
    camera.position.set(Math.sin(angle) * r, 4.5 + 4 * (1 - k), Math.cos(angle) * r)
    look.set(0, 1.4 + 1.6 * (1 - k), -3 * (1 - k))
    camera.lookAt(look)
  })
  return null
}

/** Cena das ondas chegando ao carro (ilustração complementar, aberta pela cabine). */
export default function WavesScene({ onClose }: { onClose: () => void }) {
  const tuned = useRadio((s) => s.station)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    close.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <div className="waves-scene" role="dialog" aria-modal="true" aria-label="Ondas chegando ao carro (ilustração didática)">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 40, near: 0.1, far: 200, position: [0, 8, 24] }} gl={(defaults) => quietRenderer({ ...defaults, antialias: true })}>
        <color attach="background" args={['#06090c']} />
        <fog attach="fog" args={['#06090c', 18, 70]} />
        <Environment />
        <ambientLight intensity={0.35} />
        <directionalLight position={[6, 10, 6]} intensity={1.1} />
        <Grid args={[80, 80]} position={[0, 0, 0]} cellColor="#1b242d" sectionColor="#2a3540" sectionSize={4} fadeDistance={60} infiniteGrid />
        <Tower id={0} />
        <Tower id={1} />
        <Pickup tuned={tuned} />
        <Transmissions tuned={tuned} />
        <Text font={FONT} fontSize={0.3} color="#e8ecef" anchorX="left" anchorY="middle" position={[ANTENNA.x + 0.3, ANTENNA.y + 0.15, ANTENNA.z]} outlineWidth={0.02} outlineColor="#07090b">
          {'receptor: as duas chegam juntas'}
        </Text>
        <Text font={FONT} fontSize={0.28} color="#e8ecef" anchorX="left" anchorY="middle" position={[SPEAKER.x + 1.9, SPEAKER.y - 0.75, SPEAKER.z + 1.1]} outlineWidth={0.02} outlineColor="#07090b">
          {`alto-falante: só ${STATIONS[tuned].mode} · ${STATIONS[tuned].name}`}
        </Text>
        <CameraMove />
      </Canvas>
      <p className="waves-scene-note">Ilustração didática, fora de escala: mostra de onde vêm as duas estações e qual chega ao alto-falante. Não é um cálculo eletromagnético.</p>
      <button ref={close} type="button" className="hmi-button overlay-button waves-scene-close" onClick={onClose}>
        Voltar à cabine
      </button>
    </div>
  )
}

