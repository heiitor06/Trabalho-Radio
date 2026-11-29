import { Edges, Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, Color, MeshBasicMaterial, Object3D, type Group, type InstancedMesh } from 'three'
import { RadioDSP } from '../dsp/radio'
import { latestFrame } from '../lab/frame'
import { dbLevel } from '../lab/plot'
import { bandLabel, STATIONS, type StationId } from '../lib/stations'
import { motionAllowed } from '../lib/motion'
import { useRadio } from '../store/radioStore'
import { DeckFrame, type Tick } from './DeckFrame'
import { Ripple } from './Ripple'
import { clamp01, easeOutBack } from './motion'
import { GlowLine } from './glowLine'
import { axisX, DECK_D, DECK_H, DECK_W, FONT, INK, INK_2, type DeckConfig } from './layout'

const { fs, frameSize, bandwidth } = RadioDSP
const NYQUIST = fs / 2
const BINS = frameSize / 2 + 1
const MUSICAL_BINS = Math.floor((bandwidth * frameSize) / fs) + 1
const SPLIT_HZ = 11500
const DIM = 0.26
const INK_COLOR = new Color(INK)

const Y_TICKS: Tick[] = [-72, -48, -24, 0].map((db, i) => ({ at: i / 3, label: db === 0 ? '0' : `−${-db}` }))
const X_TICKS: Tick[] = [0, 4, 8, 12, 16, 20, 24].map((khz) => ({ at: khz / 24, label: String(khz) }))
const X_TICKS_MUSICAL: Tick[] = [0, 0.5, 1, 1.5, 2, 2.5, 3].map((khz) => ({ at: khz / 3, label: khz.toLocaleString('pt-BR') }))

/** Barras mais claras no topo: o "brilho" do holograma sai da própria altura do dado. */
function barMaterial() {
  const material = new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vH;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y + 0.5;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vH;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.32 + 0.95 * vH;\ndiffuseColor.a *= 0.45 + 0.5 * vH;')
  }
  return material
}

/** Bloco translúcido de uma faixa de recepção. Aceso = o filtro deixa passar. */
function BandVolume({ id, state }: { id: StationId; state: 'lit' | 'dim' | 'neutral' }) {
  const s = STATIONS[id]
  const from = axisX((s.carrier - s.halfBand) / NYQUIST)
  const to = axisX((s.carrier + s.halfBand) / NYQUIST)
  const fill = state === 'lit' ? 0.12 : state === 'neutral' ? 0.06 : 0.025
  const edge = state === 'lit' ? 1 : state === 'neutral' ? 0.55 : 0.22
  const verdict = state === 'lit' ? ' · passa' : state === 'dim' ? ' · atenuada' : ''
  // A faixa nasce na frequência central (f_c) e se expande até f_c ± B; depois o rótulo aparece.
  const volume = useRef<Group>(null)
  const caption = useRef<Group>(null)
  const born = useRef<number | null>(null)
  useFrame(({ clock }) => {
    if (born.current === null) born.current = clock.elapsedTime
    const t = motionAllowed() ? clamp01((clock.elapsedTime - born.current - 0.12) / 0.75) : 1
    if (volume.current) volume.current.scale.x = Math.max(0.015, easeOutBack(t, 1.2))
    if (caption.current) caption.current.visible = t > 0.6
  })
  return (
    <group position={[(from + to) / 2, DECK_H / 2, 0]}>
      <group ref={volume} scale-x={0.015}>
      <mesh>
        <boxGeometry args={[to - from, DECK_H, DECK_D * 0.86]} />
        <meshBasicMaterial color={s.color} transparent opacity={fill} depthWrite={false} toneMapped={false} />
        <Edges color={s.color} transparent opacity={edge} />
      </mesh>
      {state === 'lit' ? (
        <mesh position={[0, -DECK_H / 2 + 0.01, 0]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[to - from, DECK_D * 0.86]} />
          <meshBasicMaterial color={s.color} transparent opacity={0.22} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null}
      </group>
      <group ref={caption} visible={false}>
      <mesh position={[-(to - from) / 2 + 0.12, DECK_H / 2 + 0.2, -DECK_D * 0.43]}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial color={s.color} toneMapped={false} transparent opacity={state === 'dim' ? 0.45 : 1} />
      </mesh>
      <Text
        font={FONT}
        fontSize={0.27}
        color={state === 'dim' ? INK_2 : INK}
        anchorX="left"
        anchorY="middle"
        position={[-(to - from) / 2 + 0.24, DECK_H / 2 + 0.2, -DECK_D * 0.43]}
      >
        {`${s.mode} · ${bandLabel(s)}${verdict}`}
      </Text>
      </group>
    </group>
  )
}

/** Farol do pico da música (etapa Áudio): coluna fina e o valor em Hz. */
function PeakBeacon() {
  const group = useRef<Group>(null)
  const label = useRef<{ text: string; sync: () => void } | null>(null)
  useFrame(() => {
    const hz = latestFrame.current?.pitch ?? null
    if (!group.current) return
    group.current.visible = hz !== null
    if (hz === null) return
    group.current.position.x = axisX(hz / bandwidth)
    const text = `${Math.round(hz)} Hz`
    if (label.current && label.current.text !== text) {
      label.current.text = text
      label.current.sync()
    }
  })
  return (
    <group ref={group}>
      <mesh position={[0, DECK_H * 0.55, -DECK_D * 0.3]}>
        <boxGeometry args={[0.03, DECK_H * 1.1, 0.03]} />
        <meshBasicMaterial color={INK} transparent opacity={0.55} toneMapped={false} depthWrite={false} />
      </mesh>
      <Text ref={label} font={FONT} fontSize={0.26} color={INK} anchorX="center" anchorY="bottom" position={[0, DECK_H * 1.12, -DECK_D * 0.3]}>
        {' '}
      </Text>
    </group>
  )
}

export function SpectrumDeck({ config }: { config: DeckConfig }) {
  const station = useRadio((s) => s.station)
  const musical = config.musical
  const bins = musical ? MUSICAL_BINS : BINS
  const maxHz = musical ? bandwidth : NYQUIST
  const columns = musical ? MUSICAL_BINS : 256
  const perColumn = musical ? 1 : 4
  const bars = useRef<InstancedMesh>(null)
  const material = useMemo(() => barMaterial(), [])
  const line = useMemo(() => new GlowLine({ capacity: BINS, width: 2 }), [])
  const smooth = useMemo(() => new Float32Array(BINS), [])
  const target = useMemo(() => new Float32Array(BINS), [])
  const seen = useRef(-1)
  const helper = useMemo(() => new Object3D(), [])

  // Cor de cada bin: região AM/FM (como no gráfico plano) e atenuação fora da faixa preservada.
  const binColor = useMemo(() => {
    const colors = Array.from({ length: bins }, (_, i) => {
      const hz = (i * fs) / frameSize
      const owner: StationId = musical ? station : hz < SPLIT_HZ ? 0 : 1
      const c = new Color(STATIONS[owner].color)
      if (config.lit !== null && !musical) {
        const s = STATIONS[config.lit]
        if (Math.abs(hz - s.carrier) > s.halfBand) c.multiplyScalar(DIM)
      }
      return c
    })
    return colors
  }, [bins, musical, station, config.lit])

  useLayoutEffect(() => {
    const mesh = bars.current
    if (!mesh) return
    for (let c = 0; c < columns; c++) mesh.setColorAt(c, binColor[Math.min(bins - 1, c * perColumn + (perColumn >> 1))])
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    seen.current = -1
  }, [binColor, columns, bins, perColumn])

  useEffect(() => () => line.dispose(), [line])

  useFrame((_, dt) => {
    const panel = latestFrame.current?.panels.find((p) => p.id === config.id)
    const mesh = bars.current
    if (!panel || !mesh) return
    if (seen.current !== latestFrame.version) {
      seen.current = latestFrame.version
      for (let i = 0; i < bins; i++) target[i] = dbLevel(panel.data[i])
    }
    const k = motionAllowed() ? 1 - Math.exp(-dt * 16) : 1
    for (let i = 0; i < bins; i++) smooth[i] += (target[i] - smooth[i]) * k
    const width = (DECK_W / columns) * 0.72
    for (let c = 0; c < columns; c++) {
      let level = 0
      for (let j = 0; j < perColumn; j++) level = Math.max(level, smooth[Math.min(bins - 1, c * perColumn + j)])
      const h = level * DECK_H
      helper.position.set(axisX(((c * perColumn + perColumn / 2) * fs) / frameSize / maxHz), h / 2, 0)
      // Sem sinal, a barra some (escala quase nula) em vez de virar um traço no piso.
      const visible = h > 0.01
      helper.scale.set(visible ? width : 1e-4, visible ? h : 1e-4, visible ? (musical ? 0.5 : 0.34) : 1e-4)
      helper.updateMatrix()
      mesh.setMatrixAt(c, helper.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    line.update(
      bins,
      (i, out) => {
        out[0] = axisX((i * fs) / frameSize / maxHz)
        out[1] = smooth[i] * DECK_H + 0.006
        out[2] = (musical ? 0.25 : 0.17) + 0.01
      },
      (i, out) => {
        out.copy(binColor[i]).lerp(INK_COLOR, 0.25).multiplyScalar(0.03 + 0.97 * Math.min(1, smooth[i] * 5))
      },
    )
  })

  const bandState = (id: StationId): 'lit' | 'dim' | 'neutral' => (config.lit === null ? 'neutral' : config.lit === id ? 'lit' : 'dim')

  return (
    <DeckFrame id={config.id} title={config.title} xTicks={musical ? X_TICKS_MUSICAL : X_TICKS} xUnit="kHz" yTicks={Y_TICKS} yUnit="dBFS">
      {config.bands ? (
        <>
          <BandVolume id={0} state={bandState(0)} />
          <BandVolume id={1} state={bandState(1)} />
        </>
      ) : null}
      <instancedMesh ref={bars} args={[undefined, undefined, columns]} material={material} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <primitive object={line.object} />
      {musical ? <PeakBeacon /> : null}
      {config.lit !== null && config.id !== 'main' ? (
        <Ripple key={config.lit} x={axisX(STATIONS[config.lit].carrier / NYQUIST)} color={STATIONS[config.lit].color} />
      ) : null}
    </DeckFrame>
  )
}
