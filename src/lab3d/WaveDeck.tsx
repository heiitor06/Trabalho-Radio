import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Color } from 'three'
import { RadioDSP } from '../dsp/radio'
import { latestFrame } from '../lab/frame'
import { waveAmplitude } from '../lab/plot'
import { numberBR } from '../lib/format'
import { STATIONS } from '../lib/stations'
import { useRadio } from '../store/radioStore'
import { DeckFrame, type Tick } from './DeckFrame'
import { GlowLine } from './glowLine'
import { axisX, DECK_D, DECK_H, MIX, type DeckConfig } from './layout'

/** Quadros anteriores desenhados atrás do atual: o tempo vira profundidade. */
const TRAIL = 7
const MAX_POINTS = Math.round((12 * RadioDSP.fs) / 1000) + 1

export function WaveDeck({ config }: { config: DeckConfig }) {
  const stage = useRadio((s) => s.stage)
  const station = useRadio((s) => s.station)
  const durationMs = stage === 0 ? 2 : 12
  const count = Math.round((durationMs * RadioDSP.fs) / 1000) + 1
  const [amplitude, setAmplitude] = useState(1)
  const lines = useMemo(
    () => Array.from({ length: TRAIL }, (_, k) => new GlowLine({ capacity: MAX_POINTS, width: k === 0 ? 2.6 : 1.4, halo: k === 0, opacity: k === 0 ? 1 : 0.28 * (1 - k / TRAIL) })),
    [],
  )
  const history = useMemo(() => Array.from({ length: TRAIL }, () => new Float32Array(MAX_POINTS)), [])
  const filled = useRef(0)
  const seen = useRef(-1)
  const color = useMemo(() => new Color(stage === 0 ? MIX : STATIONS[station].color), [stage, station])

  useEffect(() => () => lines.forEach((l) => l.dispose()), [lines])
  useEffect(() => {
    filled.current = 0
  }, [stage, station])

  useFrame(() => {
    const panel = latestFrame.current?.panels.find((p) => p.id === config.id)
    if (!panel || seen.current === latestFrame.version) return
    seen.current = latestFrame.version
    const amp = waveAmplitude(panel.data, panel.options)
    if (amp !== amplitude) setAmplitude(amp)
    // O quadro novo entra na frente; os anteriores recuam.
    const oldest = history.pop()!
    history.unshift(oldest)
    const { data, options } = panel
    for (let i = 0; i < count; i++) {
      const v = data[(options.index + i) % data.length] / amp
      oldest[i] = ((Math.max(-1, Math.min(1, v)) + 1) / 2) * DECK_H
    }
    filled.current = Math.min(TRAIL, filled.current + 1)
    lines.forEach((line, k) => {
      const ys = history[k]
      const visible = k < filled.current
      line.object.visible = visible
      if (!visible) return
      const z = DECK_D * 0.22 - k * (DECK_D / TRAIL) * 0.9
      line.update(
        count,
        (i, out) => {
          out[0] = axisX(i / (count - 1))
          out[1] = ys[i]
          out[2] = z
        },
        (_, out) => {
          out.copy(color)
        },
      )
    })
  })

  const xTicks: Tick[] = useMemo(
    () => [0, 1, 2, 3, 4].map((i) => ({ at: i / 4, label: ((i * durationMs) / 4).toLocaleString('pt-BR') })),
    [durationMs],
  )
  const yTicks: Tick[] = useMemo(
    () => [
      { at: 0, label: numberBR(-amplitude, 2).replace('-', '−') },
      { at: 0.5, label: '0' },
      { at: 1, label: numberBR(amplitude, 2) },
    ],
    [amplitude],
  )

  return (
    <DeckFrame id={config.id} title={config.title} xTicks={xTicks} xUnit="ms" yTicks={yTicks} yUnit="amplitude">
      {lines.map((line, k) => (
        <primitive key={k} object={line.object} />
      ))}
      <mesh position={[0, DECK_H / 2, -DECK_D / 2 + 0.01]}>
        <boxGeometry args={[12, 0.014, 0.01]} />
        <meshBasicMaterial color="#3a4651" toneMapped={false} />
      </mesh>
    </DeckFrame>
  )
}
