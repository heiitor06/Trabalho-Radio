import { Text } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Color, Vector3 } from 'three'
import { GlowLine } from '../../lab3d/glowLine'
import { FONT_STRONG } from '../../lab3d/layout'
import { motionAllowed } from '../../lib/motion'
import { STATIONS, type StationId } from '../../lib/stations'
import { useRadio } from '../../store/radioStore'
import { coverScale, DEPTH, photoToWorld, SCREEN_RECT } from './layout'

const POINTS = 220
/** Onde cada transmissão "entra" na cena (pixels da foto, pelo para-brisa). */
const SOURCES: Record<StationId, [number, number]> = { 0: [380, 215], 1: [1170, 215] }

/**
 * Ilustração didática (fora de escala): as duas transmissões descem do para-brisa até a
 * central. A estação sintonizada chega acesa; a outra se apaga ao passar pelo filtro.
 * AM: amplitude que varia; FM: frequência que varia. Só aparece na cabine, com "Ondas" ligado.
 */
export function Transmissions() {
  const visible = useRadio((s) => s.waves && s.view === 'cockpit')
  const size = useThree((s) => s.size)
  const cover = coverScale(size.width / size.height)
  const lines = useMemo(() => {
    const made = [0, 1].map(() => new GlowLine({ capacity: POINTS, width: 3 }))
    // Por cima das camadas da foto (é uma ilustração sobre a cena, não um objeto dela).
    made.forEach((l) => l.object.traverse((o) => (o.renderOrder = 20)))
    return made
  }, [])
  const geometry = useMemo(() => {
    const depth = DEPTH.dashboard - 0.4
    const target = new Vector3(...photoToWorld(SCREEN_RECT.x + SCREEN_RECT.w / 2, SCREEN_RECT.y + SCREEN_RECT.h * 0.45, depth, cover))
    return ([0, 1] as StationId[]).map((id) => {
      const start = new Vector3(...photoToWorld(SOURCES[id][0], SOURCES[id][1], depth, cover))
      const dir = target.clone().sub(start)
      const normal = new Vector3(-dir.y, dir.x, 0).normalize()
      return { start, dir, normal, length: dir.length() }
    })
  }, [cover])
  const colors = useMemo(() => [new Color(STATIONS[0].color), new Color(STATIONS[1].color)], [])

  useEffect(() => () => lines.forEach((l) => l.dispose()), [lines])

  useFrame(({ clock }) => {
    if (!visible) return
    const tuned = useRadio.getState().station
    const time = motionAllowed() ? clock.elapsedTime : 0
    lines.forEach((line, id) => {
      const { start, dir, normal, length } = geometry[id]
      const amplitude = length * 0.035
      let phase = 0
      line.update(
        POINTS,
        (i, out) => {
          const t = i / (POINTS - 1)
          const along = t * 9 - time * 1.4
          let offset: number
          if (id === 0) {
            // AM: a "melodia" muda a altura da onda.
            offset = Math.sin(along * 2 * Math.PI) * (0.55 + 0.45 * Math.sin(along * 0.7))
          } else {
            // FM: a "melodia" muda o ritmo da onda (frequência instantânea).
            phase += (2 * Math.PI * 9 * (1 + 0.45 * Math.sin(along * 0.9))) / (POINTS - 1)
            offset = Math.sin(phase - time * 1.4 * 2 * Math.PI)
          }
          const taper = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9 + 0.1
          out[0] = start.x + dir.x * t + normal.x * offset * amplitude * taper
          out[1] = start.y + dir.y * t + normal.y * offset * amplitude * taper
          out[2] = start.z
        },
        (i, out) => {
          const t = i / (POINTS - 1)
          // A estação não sintonizada é barrada perto da central (o filtro).
          const fade = id === tuned ? 1 : 1 - 0.94 * Math.min(1, Math.max(0, (t - 0.45) / 0.3))
          out.copy(colors[id]).multiplyScalar(fade)
        },
      )
    })
  })

  if (!visible) return null
  const label = (id: StationId) => {
    const s = STATIONS[id]
    // Rótulo logo abaixo do início da onda, longe do cabeçalho da página.
    const [x, y, z] = photoToWorld(SOURCES[id][0] + (id === 0 ? 10 : -10), SOURCES[id][1] + 40, DEPTH.dashboard - 0.45, cover)
    return (
      <Text key={id} font={FONT_STRONG} fontSize={0.085 * cover} color="#e8ecef" outlineWidth={0.008 * cover} outlineColor="#07090b" anchorX={id === 0 ? 'left' : 'right'} anchorY="top" position={[x, y, z]} renderOrder={20}>
        {`${s.mode} · ${s.carrier / 1000} kHz · ${s.name}`}
      </Text>
    )
  }
  return (
    <group renderOrder={20}>
      {lines.map((line, i) => (
        <primitive key={i} object={line.object} />
      ))}
      {label(0)}
      {label(1)}
    </group>
  )
}
