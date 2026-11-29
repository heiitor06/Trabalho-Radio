import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AdditiveBlending, CanvasTexture, Vector3, type Group, type Mesh, type PerspectiveCamera } from 'three'
import { broadcast, position } from '../audio/engine'
import { computeLabFrame, latestFrame, type LabFrame } from '../lab/frame'
import { motionAllowed } from '../lib/motion'
import { STATIONS } from '../lib/stations'
import { quietRenderer } from '../lib/renderer'
import { useRadio, type LabMode, type Stage } from '../store/radioStore'
import { Bloom } from './Bloom'
import { deckConfigs } from './decks'
import { DeltaRuler } from './DeltaRuler'
import { axisX, DECK_COL_GAP, DECK_D, DECK_H, DECK_W, deckX, deckY, PROBE, stackHeight } from './layout'
import { durationScale, easeOutBack, easeOutCubic, clamp01 } from './motion'
import { fftToFilter, filterToAudio, mixToFft, type MorphPlan } from './morphs'
import { ParticleMorph } from './ParticleMorph'
import { SpectrumDeck } from './SpectrumDeck'
import { SystemView } from './SystemView'
import { WaveDeck } from './WaveDeck'

const FOV = 30

/** Portão compartilhado: os decks novos esperam a transição terminar (ou ser pulada). */
interface Gate {
  open: boolean
}

/**
 * Enquadra a pilha de decks com leve inclinação; o mouse gira um pouco a vista.
 * Na previsão do Comparar, a câmera se aproxima do cursor (16 kHz) sem revelar nada.
 */
function StageCamera({ count, focus, mode, frontal, lift = 0, wide = false, columns = 1 }: { count: number; focus: boolean; mode: LabMode; frontal: boolean; lift?: number; wide?: boolean; columns?: number }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  const pointer = useRef({ x: 0, y: 0 })
  const current = useMemo(() => ({ pos: new Vector3(0, 6, 40), target: new Vector3() }), [])
  const goal = useMemo(() => new Vector3(), [])
  const target = useMemo(() => new Vector3(), [])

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
    // Vista frontal: lente longa (campo estreito) e câmera de frente; quase sem perspectiva,
    // as alturas dos três painéis ficam comparáveis.
    const lens = camera as PerspectiveCamera
    const goalFov = frontal ? 8 : FOV
    if (Math.abs(lens.fov - goalFov) > 0.01) {
      lens.fov += (goalFov - lens.fov) * (motionAllowed() ? 1 - Math.exp(-dt * 4) : 1)
      lens.updateProjectionMatrix()
    }
    const tan = Math.tan((lens.fov * Math.PI) / 360)
    const aspect = size.width / size.height
    const height = stackHeight(count) + 0.6
    // Em telas largas, reserva uma faixa à esquerda para o cartão da fórmula (HTML sobre o palco).
    const reserve = size.width > 760 && !wide ? Math.min(6, DECK_W * 0.42) : 0
    let width = columns * DECK_W + (columns - 1) * DECK_COL_GAP + 3.2 + reserve
    let frameHeight = height
    // Vista do sistema em palco estreito: duas fileiras de módulos (ver SystemView), quadro menor.
    if (wide && count === 1 && aspect < 1.8 && columns === 1) {
      width = 9.6
      frameHeight = 7
    }
    let distance = Math.max(frameHeight / (2 * tan), width / (2 * tan * aspect)) * 1.04
    const moving = motionAllowed()
    const sway = mode === 'cinema' ? 1.6 : 1
    // Lado a lado: câmera de frente, para os três painéis terem o mesmo tamanho na tela.
    let yaw = frontal ? 0 : (columns > 1 ? 0 : -0.16) + (moving ? pointer.current.x * (columns > 1 ? 0.03 : 0.1) * sway : 0)
    const pitch = frontal ? 0.015 : 0.2 + (moving ? -pointer.current.y * 0.05 * sway : 0)
    let focusX = -reserve / 2
    if (focus) {
      const x = latestFrame.current?.panels[0]?.reading.x ?? 0.5
      focusX = axisX(x) * 0.35 - reserve * 0.45
      distance *= 0.88
      if (!frontal) yaw -= 0.08
    }
    const centerY = 0.2 + lift
    goal.set(focusX + Math.sin(yaw) * distance, centerY + Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance)
    target.set(focusX, centerY, 0)
    const k = moving ? 1 - Math.exp(-dt * 2.6) : 1
    current.pos.lerp(goal, k)
    current.target.lerp(target, k)
    camera.position.copy(current.pos)
    camera.lookAt(current.target)
  })
  return null
}

interface DeckMotionProps {
  y: number
  /** Posição horizontal (Comparar lado a lado) e de onde o deck sai ao se desdobrar. */
  x?: number
  unfoldFromX?: number
  /** Espera (s) antes de entrar, a menos que o portão abra antes. */
  wait: number
  gate: Gate
  /** Vista explodida: o deck sai de dentro do deck de entrada (y de origem) com atraso escalonado. */
  unfoldFrom?: number
  order?: number
  scale: number
  children: ReactNode
}

/** Entrada de cada deck: sobe do chão, ou se desdobra a partir do deck de entrada (Comparar). */
function DeckMotion({ y, x = 0, unfoldFromX, wait, gate, unfoldFrom, order = 0, scale, children }: DeckMotionProps) {
  const group = useRef<Group>(null)
  const born = useRef<number | null>(null)
  const start = useRef<number | null>(null)
  useFrame(({ clock }) => {
    const g = group.current
    if (!g) return
    const now = clock.elapsedTime
    if (born.current === null) born.current = now
    const moving = motionAllowed()
    if (start.current === null) {
      if (!moving || gate.open || now - born.current >= wait) start.current = now
      else {
        g.visible = false
        return
      }
    }
    g.visible = true
    if (unfoldFrom !== undefined) {
      const t = moving ? clamp01((now - start.current - order * 0.14 * scale) / (0.9 * scale)) : 1
      const e = easeOutBack(t, 1.15)
      g.position.y = unfoldFrom + (y - unfoldFrom) * e
      const fromX = unfoldFromX ?? x
      g.position.x = fromX + (x - fromX) * e
      g.position.z = -1.8 * (1 - easeOutCubic(t))
      g.rotation.x = -0.45 * (1 - easeOutCubic(t))
      g.scale.setScalar(0.9 + 0.1 * easeOutCubic(t))
      return
    }
    const t = moving ? clamp01((now - start.current) / (0.55 * Math.max(0.7, scale))) : 1
    g.scale.y = Math.max(0.001, easeOutCubic(t))
    g.position.y += (y - g.position.y) * (moving ? 0.18 : 1)
    g.position.x += (x - g.position.x) * (moving ? 0.18 : 1)
  })
  return (
    <group ref={group} position={[unfoldFromX ?? x, unfoldFrom ?? y, 0]} scale={[1, unfoldFrom === undefined ? 0.001 : 0.9, 1]} visible={false}>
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

const BASE_DURATION: Record<string, number> = { '0>1': 1.8, '1>2': 1.6, '2>3': 2.5 }

/** Monta a transformação entre duas etapas com os sinais reais deste instante (ou null se não houver). */
function planTransition(from: Stage, to: Stage, mode: LabMode): MorphPlan | null {
  const data = broadcast()
  if (!data || to !== from + 1) return null
  const state = useRadio.getState()
  const time = position()
  const base = { station: state.station, comparing: false, revealed: false, probe: state.probe }
  const frame = (stage: Stage): LabFrame => computeLabFrame(data, { ...base, stage }, time)
  const a = frame(from)
  const b = frame(to)
  const panel = (f: LabFrame, id: 'main' | 'after') => f.panels.find((p) => p.id === id)!
  const n = mode === 'cinema' ? 2600 : 1600
  const duration = BASE_DURATION[`${from}>${to}`] * durationScale(mode)
  if (from === 0) return mixToFft(panel(a, 'main'), panel(b, 'main'), state.station, n, duration)
  if (from === 1) return fftToFilter(panel(a, 'main'), panel(b, 'after'), state.station, n, duration)
  return filterToAudio(panel(a, 'after'), panel(b, 'main'), data, state.station, n, duration)
}

export default function LabStage({ label }: { label: string }) {
  const stage = useRadio((s) => s.stage)
  const station = useRadio((s) => s.station)
  const comparing = useRadio((s) => s.comparing)
  const revealed = useRadio((s) => s.revealed)
  const mode = useRadio((s) => s.labMode)
  const replay = useRadio((s) => s.replay)
  const decks = deckConfigs(stage, station, comparing, revealed)
  const n = decks.length
  const frontal = useRadio((s) => s.frontal)
  const ruler = useRadio((s) => s.ruler) && stage === 1 && !comparing
  const systemView = useRadio((s) => s.systemView)
  const horizontal = useRadio((s) => s.compareLayout === 'horizontal') && comparing && revealed
  const bloom = useRadio((s) => s.bloom)
  const [wideScreen, setWideScreen] = useState(() => window.matchMedia('(min-width: 1100px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1100px)')
    const change = () => setWideScreen(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  const bloomNote = useRadio((s) => s.bloomNote)
  useEffect(() => {
    if (!bloomNote) return
    const id = setTimeout(() => useRadio.getState().set({ bloomNote: null }), 6000)
    return () => clearTimeout(id)
  }, [bloomNote])
  const setFlags = useRadio((s) => s.set)
  const column = n > 1 && decks.every((d) => d.kind === 'spectrum' && !d.musical)
  const scale = durationScale(mode)
  const animate = motionAllowed()

  // Estado derivado da etapa anterior (padrão do React): a troca é detectada já na renderização,
  // para que os decks novos nasçam esperando as partículas.
  const [track, setTrack] = useState<{ stage: Stage; replay: number; id: number; active: { plan: MorphPlan; gate: Gate } | null }>(() => ({
    stage,
    replay,
    id: 0,
    active: null,
  }))
  if (track.stage !== stage || track.replay !== replay) {
    const from = (track.replay !== replay ? stage - 1 : track.stage) as Stage
    const plan = animate && !comparing ? planTransition(from, stage, mode) : null
    setTrack({ stage, replay, id: track.id + 1, active: plan ? { plan, gate: { open: false } } : null })
  }
  const active = track.active
  const [caption, setCaption] = useState<string | null>(null)
  const finish = () => {
    if (active) active.gate.open = true
    setCaption(null)
    setTrack((t) => ({ ...t, active: null }))
  }

  const idleGate = useMemo<Gate>(() => ({ open: true }), [])
  const gate = active?.gate ?? idleGate

  return (
    <>
      <Canvas
        className="lab-stage-canvas"
        dpr={[1, 1.5]}
        gl={(defaults) => quietRenderer({ ...defaults, antialias: true, alpha: true })}
        camera={{ fov: FOV, near: 0.1, far: 300, position: [0, 6, 40] }}
        onCreated={({ gl }) => {
          // Sem a checagem síncrona de shaders (custa desempenho e só gera avisos do ANGLE).
          gl.debug.checkShaderErrors = false
          gl.domElement.setAttribute('role', 'img')
          gl.domElement.setAttribute('aria-label', label)
        }}
      >
        <StageCamera columns={horizontal && !systemView ? 3 : 1} wide={systemView || horizontal} count={systemView || horizontal ? 1 : ruler ? 2 : n} focus={(comparing && !revealed) || ruler} mode={mode} frontal={frontal && !systemView} lift={ruler && !systemView ? -1.6 : horizontal && !systemView ? 1.7 : 0} />
        {mode === 'cinema' && bloom ? <Bloom /> : null}
        <FloorGlow y={horizontal ? deckY(0, 1) : deckY(n - 1, n)} color={STATIONS[station].color} />
        {systemView ? <SystemView scale={scale} /> : null}
        {ruler && !systemView ? <DeltaRuler base={deckY(0, 1)} /> : null}
        {!systemView && decks.map((deck, i) => {
          const unfold = comparing && revealed && deck.id !== 'main'
          // Lado a lado: as saídas saem da entrada para a direita; empilhado: para baixo.
          const x = horizontal ? deckX(i, n) : 0
          const y = horizontal ? deckY(0, 1) : deckY(i, n)
          return (
            <DeckMotion
              key={`${deck.id}-${deck.kind}-${deck.musical}-${stage}-${comparing}-${track.id}`}
              y={y}
              x={x}
              unfoldFromX={unfold && horizontal ? deckX(0, n) : undefined}
              wait={active?.plan.reveal[deck.id] ?? 0}
              gate={gate}
              unfoldFrom={unfold ? (horizontal ? deckY(0, 1) : deckY(0, n)) : undefined}
              order={i}
              scale={scale}
            >
              {deck.kind === 'spectrum' ? <SpectrumDeck config={deck} /> : <WaveDeck config={deck} />}
            </DeckMotion>
          )
        })}
        {column && !systemView && !horizontal ? <ProbeColumn count={n} /> : null}
        {active ? (
          <ParticleMorph key={track.id} specs={active.plan.specs} onPhase={(i) => setCaption(active.plan.captions[i] ?? null)} onDone={finish} />
        ) : null}
      </Canvas>
      {bloomNote ? (
        <p className="morph-caption" role="status">
          {bloomNote}
        </p>
      ) : null}
      {caption ? (
        <p className="morph-caption" aria-live="polite">
          {caption}
        </p>
      ) : null}
      <div className="stage-tools" role="toolbar" aria-label="Ferramentas do palco 3D">
        <button type="button" aria-pressed={frontal} className="hmi-button stage-control" onClick={() => setFlags({ frontal: !frontal })}>
          Vista frontal
        </button>
        {stage === 1 && !comparing ? (
          <button type="button" aria-pressed={ruler} className="hmi-button stage-control" onClick={() => setFlags({ ruler: !ruler })}>
            Régua Δf
          </button>
        ) : null}
        {comparing && revealed && wideScreen ? (
          <button type="button" aria-pressed={horizontal} className="hmi-button stage-control" onClick={() => setFlags({ compareLayout: horizontal ? 'vertical' : 'horizontal' })}>
            Lado a lado
          </button>
        ) : null}
        {mode === 'cinema' ? (
          <button type="button" aria-pressed={bloom} className="hmi-button stage-control" title="Pós-processamento: mais pesado" onClick={() => setFlags({ bloom: !bloom, bloomNote: null })}>
            Brilho
          </button>
        ) : null}
        <button type="button" aria-pressed={systemView} className="hmi-button stage-control" onClick={() => setFlags({ systemView: !systemView })}>
          {systemView ? 'Voltar aos gráficos' : 'Sistema'}
        </button>
      </div>
      <div className="stage-controls">
        {active ? (
          <button type="button" className="hmi-button stage-control" onClick={finish}>
            Pular animação
          </button>
        ) : stage > 0 && !comparing && mode !== 'tecnico' && animate ? (
          <button type="button" className="hmi-button stage-control" onClick={() => useRadio.getState().set({ replay: replay + 1 })}>
            Repetir transição
          </button>
        ) : null}
      </div>
    </>
  )
}
