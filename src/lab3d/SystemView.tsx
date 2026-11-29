import { RoundedBox, Text } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Color, type Group, PMREMGenerator } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { motionAllowed } from '../lib/motion'
import { STATIONS } from '../lib/stations'
import { useRadio, type Stage } from '../store/radioStore'
import { GlowLine } from './glowLine'
import { FONT, FONT_STRONG, INK, INK_2 } from './layout'
import { clamp01, easeOutBack, easeOutCubic } from './motion'

interface Module {
  title: string
  detail: string
  stage: Stage
  tone: string
}

/** Arquitetura do processamento, na ordem do sinal. Representação conceitual, não o rádio físico. */
const MODULES: Module[] = [
  { title: '1 · Recepção', detail: 'as duas estações somadas', stage: 0, tone: '#d7e2e6' },
  { title: '2 · Análise espectral', detail: 'FFT da mistura', stage: 1, tone: '#d7e2e6' },
  { title: '3 · Seleção da faixa', detail: 'máscara Y[k] = S[k] · H[k]', stage: 2, tone: 'station' },
  { title: '4 · Reconstrução', detail: 'IFFT: volta ao tempo, ainda modulada', stage: 3, tone: 'station' },
  { title: '5 · Recuperação', detail: 'demodulação + passa-baixas', stage: 3, tone: 'station' },
  { title: '6 · Reprodução', detail: 'o áudio vai ao alto-falante', stage: 3, tone: 'station' },
]

const COMPACT_GAP = 0.36
const SPREAD = 2.4

function useStudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
}

/**
 * Vista explodida do sistema: os seis módulos começam empilhados como um aparelho e se separam
 * em sequência (com leve giro), cada um com seu rótulo; as ligações acendem na ordem do sinal.
 * Clicar num módulo abre a etapa do laboratório correspondente.
 */
export function SystemView({ scale }: { scale: number }) {
  useStudioEnvironment()
  const station = useRadio((s) => s.station)
  const set = useRadio((s) => s.set)
  const [exploded, setExploded] = useState(true)
  const groups = useRef<(Group | null)[]>([])
  const labels = useRef<(Group | null)[]>([])
  const progress = useRef(0)
  const accent = useMemo(() => new Color(STATIONS[station].color), [station])
  const link = useMemo(() => new GlowLine({ capacity: 64, width: 2.2 }), [])
  const [hover, setHover] = useState<number | null>(null)
  const size = useThree((s) => s.size)
  const grid = size.width / size.height < 1.8

  useEffect(() => () => link.dispose(), [link])
  useEffect(() => () => {
    document.body.style.cursor = ''
  }, [])

  useFrame((_, dt) => {
    const target = exploded ? 1 : 0
    const speed = motionAllowed() ? dt / (1.2 * scale) : 1
    progress.current = target > progress.current ? Math.min(1, progress.current + speed) : Math.max(0, progress.current - speed)
    const p = progress.current
    MODULES.forEach((_, i) => {
      const g = groups.current[i]
      if (!g) return
      // Cada módulo começa a se mover um pouco depois do anterior (escalonado).
      const local = clamp01((p - i * 0.07) / 0.6)
      const e = exploded ? easeOutBack(local, 1.1) : easeOutCubic(local)
      const compact = { x: 0, y: (MODULES.length / 2 - i) * COMPACT_GAP, z: 0 }
      // Palco largo: uma fileira. Palco estreito (celular): duas fileiras em zigue-zague, na ordem do sinal.
      const row = i < 3 ? 0 : 1
      const col = row === 0 ? i : 5 - i
      const spread = grid
        ? { x: (col - 1) * 2.75, y: row === 0 ? 1.15 : -1.35, z: 0 }
        : { x: (i - (MODULES.length - 1) / 2) * SPREAD, y: Math.sin((i / (MODULES.length - 1)) * Math.PI) * 0.7, z: -Math.abs(i - 2.5) * 0.35 }
      g.position.set(compact.x + (spread.x - compact.x) * e, compact.y + (spread.y - compact.y) * e, compact.z + (spread.z - compact.z) * e)
      g.rotation.set(0.32 * (1 - e) + 0.12 * e, -0.5 * (1 - e) + (i - 2.5) * 0.06 * e, 0)
      const lift = hover === i ? 0.18 : 0
      g.position.y += lift
      const l = labels.current[i]
      if (l) l.visible = local > 0.85
    })
    // Ligações na ordem do sinal, acesas depois da separação.
    const show = clamp01((p - 0.7) / 0.3)
    link.object.visible = show > 0
    link.update(
      MODULES.length,
      (i, out) => {
        const g = groups.current[i]
        out[0] = g?.position.x ?? 0
        out[1] = (g?.position.y ?? 0) + 0.05
        out[2] = (g?.position.z ?? 0) + 0.05
      },
      (i, out) => {
        out.copy(MODULES[i].tone === 'station' ? accent : new Color(INK)).multiplyScalar(show)
      },
    )
  })

  return (
    <group position={[0, 0.9, 0]} scale={0.98}>
      <primitive object={link.object} />
      {MODULES.map((m, i) => {
        const tone = m.tone === 'station' ? STATIONS[station].color : m.tone
        return (
          <group
            key={m.title}
            ref={(g) => {
              groups.current[i] = g
            }}
          >
            <RoundedBox
              args={[2.1, 0.32, 1.5]}
              radius={0.08}
              smoothness={3}
              onClick={(e) => {
                e.stopPropagation()
                set({ stage: m.stage, systemView: false, comparing: false, revealed: false })
              }}
              onPointerOver={() => {
                setHover(i)
                document.body.style.cursor = 'pointer'
              }}
              onPointerOut={() => {
                setHover(null)
                document.body.style.cursor = ''
              }}
            >
              <meshStandardMaterial color="#2a333c" metalness={0.75} roughness={0.32} />
            </RoundedBox>
            {/* Filete luminoso: a "função" de cada módulo. */}
            <mesh position={[0, 0.165, 0.5]}>
              <boxGeometry args={[1.7, 0.02, 0.05]} />
              <meshBasicMaterial color={tone} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.17, -0.1]} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[1.5, 0.7]} />
              <meshStandardMaterial color="#101418" metalness={0.2} roughness={0.15} emissive={tone} emissiveIntensity={hover === i ? 0.35 : 0.12} />
            </mesh>
            <group
              ref={(g) => {
                labels.current[i] = g
              }}
              visible={false}
            >
              <Text font={FONT_STRONG} fontSize={0.2} color={INK} anchorX="center" anchorY="bottom" position={[0, 0.42, 0]}>
                {m.title}
              </Text>
              <Text font={FONT} fontSize={0.13} color={INK_2} anchorX="center" anchorY="top" position={[0, -0.26, 0.76]} maxWidth={2.2} textAlign="center">
                {m.detail}
              </Text>
            </group>
          </group>
        )
      })}
      <Text font={FONT} fontSize={0.16} color={INK_2} anchorX="center" anchorY="top" position={[0, grid ? -2.55 : -1.35, 0]}>
        {exploded ? 'Representação conceitual do processamento · clique num módulo para abrir a etapa' : ''}
      </Text>
      <mesh
        position={[0, grid ? -3.1 : -1.9, 0]}
        onClick={() => setExploded((v) => !v)}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <planeGeometry args={[2.6, 0.42]} />
        <meshBasicMaterial color="#1a1f24" transparent opacity={0.9} />
      </mesh>
      <Text font={FONT_STRONG} fontSize={0.17} color={INK} anchorX="center" anchorY="middle" position={[0, grid ? -3.1 : -1.9, 0.01]}>
        {exploded ? 'Recompor o sistema' : 'Separar os módulos'}
      </Text>
    </group>
  )
}
