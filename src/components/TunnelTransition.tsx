import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  BackSide,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Fog,
  type InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Path,
  PMREMGenerator,
  Shape,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { durationScale, easeInOutCubic } from '../lab3d/motion'
import { STATIONS } from '../lib/stations'
import { quietRenderer } from '../lib/renderer'
import type { LabMode } from '../store/radioStore'

const SEGMENTS = 22
const SPACING = 2.3
const R_OUT = 3.3
const R_IN = 2.55

/** Pontos de um hexágono com vértice para cima (como nas molduras da referência). */
function hexPoints(r: number) {
  return Array.from({ length: 6 }, (_, k) => {
    const a = Math.PI / 2 + (k * Math.PI) / 3
    return [Math.cos(a) * r, Math.sin(a) * r] as const
  })
}

/** Anel hexagonal extrudado (raio externo, raio interno, espessura). */
function hexRing(outer: number, inner: number, depth: number, bevel = 0) {
  const shape = new Shape()
  hexPoints(outer).forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  const hole = new Path()
  hexPoints(inner)
    .reverse()
    .forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y)))
  hole.closePath()
  shape.holes.push(hole)
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 })
}

function Environment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.fog = new Fog('#05070a', 5, SPACING * 11)
    return () => {
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

/** O túnel: molduras metálicas, filetes brancos emissivos, células coloridas nos vãos e parede de metal. */
function Tunnel() {
  const frames = useRef<InstancedMesh>(null)
  const stripsA = useRef<InstancedMesh>(null)
  const stripsB = useRef<InstancedMesh>(null)
  const cells = useRef<InstancedMesh>(null)
  const geo = useMemo(
    () => ({
      frame: hexRing(R_OUT, R_IN, 0.55, 0.03),
      stripA: hexRing(R_IN + 0.11, R_IN + 0.03, 0.04),
      stripB: hexRing(R_IN + 0.3, R_IN + 0.24, 0.04),
      cell: hexRing(0.34, 0.27, 0.05),
      shell: new CylinderGeometry(4.6, 4.6, SEGMENTS * SPACING + 10, 6, 1, true),
    }),
    [],
  )
  const mat = useMemo(
    () => ({
      metal: new MeshStandardMaterial({ color: '#5f6d7c', metalness: 0.9, roughness: 0.36 }),
      wall: new MeshStandardMaterial({ color: '#2b333c', metalness: 0.7, roughness: 0.55, side: BackSide }),
      light: new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      cell: new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    }),
    [],
  )
  useLayoutEffect(() => {
    const o = new Object3D()
    const orange = new Color('#ff9a3c')
    const cyan = new Color(STATIONS[0].color).multiplyScalar(1.25)
    for (let i = 0; i < SEGMENTS; i++) {
      o.position.set(0, 0, -i * SPACING)
      o.rotation.set(0, 0, 0)
      o.updateMatrix()
      frames.current?.setMatrixAt(i, o.matrix)
      o.position.z = -i * SPACING + 0.56
      o.updateMatrix()
      stripsA.current?.setMatrixAt(i, o.matrix)
      stripsB.current?.setMatrixAt(i, o.matrix)
      // Células nos vãos entre molduras, alinhadas aos lados do hexágono.
      hexPoints(3.72).forEach(([x, y], k) => {
        const idx = i * 6 + k
        o.position.set(x, y, -i * SPACING - SPACING / 2)
        o.rotation.set(0, 0, 0)
        o.updateMatrix()
        cells.current?.setMatrixAt(idx, o.matrix)
        cells.current?.setColorAt(idx, i % 4 === 2 && k % 2 === 0 ? cyan : orange)
      })
    }
    for (const m of [frames, stripsA, stripsB, cells]) if (m.current) m.current.instanceMatrix.needsUpdate = true
    if (cells.current?.instanceColor) cells.current.instanceColor.needsUpdate = true
  }, [])
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose())
      Object.values(mat).forEach((m) => m.dispose())
    },
    [geo, mat],
  )
  return (
    <group>
      <mesh geometry={geo.shell} material={mat.wall} rotation-x={Math.PI / 2} position-z={(-SEGMENTS * SPACING) / 2} />
      <instancedMesh ref={frames} args={[geo.frame, mat.metal, SEGMENTS]} />
      <instancedMesh ref={stripsA} args={[geo.stripA, mat.light, SEGMENTS]} />
      <instancedMesh ref={stripsB} args={[geo.stripB, mat.light, SEGMENTS]} />
      <instancedMesh ref={cells} args={[geo.cell, mat.cell, SEGMENTS * 6]} />
    </group>
  )
}

/** Voo da câmera: antecipação curta, aceleração, desaceleração e um leve giro. */
function Flight({ duration, onArrive, onDone }: { duration: number; onArrive: () => void; onDone: () => void }) {
  const camera = useThree((s) => s.camera)
  const light = useRef<import('three').PointLight>(null)
  const start = useRef<number | null>(null)
  const arrived = useRef(false)
  const finished = useRef(false)
  useFrame(({ clock }) => {
    if (finished.current) return
    if (start.current === null) start.current = clock.elapsedTime
    const t = Math.min(1, (clock.elapsedTime - start.current) / duration)
    const anticipation = -0.35 * Math.sin(Math.min(1, t / 0.12) * Math.PI) * (t < 0.12 ? 1 : 0)
    const travel = SPACING * 13
    camera.position.set(0, 0, 3 - anticipation - easeInOutCubic(t) * travel)
    camera.rotation.set(0, 0, 0.42 * easeInOutCubic(t))
    light.current?.position.set(0, 0, camera.position.z - 1.2)
    if (!arrived.current && t >= 0.82) {
      arrived.current = true
      onArrive()
    }
    if (t >= 1) {
      finished.current = true
      onDone()
    }
  })
  return <pointLight ref={light} intensity={30} distance={14} decay={1.6} color="#ffffff" />
}

/**
 * Entrada no laboratório: a câmera atravessa um túnel hexagonal procedural (geometria real,
 * não um vídeo) até o laboratório. Clique, toque ou tecla pulam a animação.
 */
export default function TunnelTransition({ mode, onArrive, onDone }: { mode: LabMode; onArrive: () => void; onDone: () => void }) {
  const duration = 2.3 * durationScale(mode)
  const [fading, setFading] = useState(false)
  const arrive = useRef(onArrive)
  const done = useRef(onDone)
  const fired = useRef({ arrive: false, done: false })
  const fireArrive = () => {
    if (fired.current.arrive) return
    fired.current.arrive = true
    arrive.current()
  }
  const fireDone = () => {
    if (fired.current.done) return
    fired.current.done = true
    done.current()
  }
  const skip = () => {
    fireArrive()
    fireDone()
  }
  useEffect(() => {
    const key = () => skip()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <div className={`tunnel${fading ? ' tunnel-out' : ''}`} onPointerDown={skip} role="presentation">
      <Canvas
        dpr={[1, 1.25]}
        camera={{ fov: 72, near: 0.05, far: 80, position: [0, 0, 3] }}
        gl={(defaults) => quietRenderer({ ...defaults, antialias: true })}
        onCreated={({ gl }) => {
          gl.debug.checkShaderErrors = false
          gl.setClearColor('#05070a')
        }}
      >
        <Environment />
        <ambientLight intensity={0.25} />
        <Tunnel />
        <Flight
          duration={duration}
          onArrive={() => {
            setFading(true)
            fireArrive()
          }}
          onDone={fireDone}
        />
      </Canvas>
      <p className="tunnel-hint">Entrando no laboratório · clique para pular</p>
    </div>
  )
}
