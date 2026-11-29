import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, type Group, type InstancedMesh, Object3D } from 'three'
import { RadioDSP } from '../dsp/radio'
import { latestFrame } from '../lab/frame'
import { dbLevel } from '../lab/plot'
import { numberBR } from '../lib/format'
import { STATIONS } from '../lib/stations'
import { axisX, DECK_D, DECK_W, FONT, FONT_STRONG, INK, INK_2, PROBE } from './layout'

const { fs, frameSize } = RadioDSP
const SPACING = fs / frameSize
const NEIGHBORS = 5
const BINS = NEIGHBORS * 2 + 2
const PITCH = 0.5
/** Distância real entre dois bins no deck (unidades do mundo). */
const REAL = DECK_W / (frameSize / 2)
const ZOOM = PITCH / REAL
const LENS_H = 1.9
/** A lupa fica abaixo do deck (o alto do palco é das leituras e da fórmula). */
const DROP = 3.7

/**
 * Régua do Δf: uma lupa sobre o espectro no ponto do cursor. Mostra os bins vizinhos ampliados
 * (com o fator de ampliação escrito) e a distância entre k e k+1, que é a resolução da FFT.
 */
export function DeltaRuler({ base }: { base: number }) {
  const group = useRef<Group>(null)
  const bars = useRef<InstancedMesh>(null)
  const labelK = useRef<{ text: string; sync: () => void } | null>(null)
  const helper = useMemo(() => new Object3D(), [])
  const colors = useMemo(() => ({ am: new Color(STATIONS[0].color), fm: new Color(STATIONS[1].color), hot: new Color(PROBE) }), [])

  useFrame(() => {
    const panel = latestFrame.current?.panels.find((p) => p.id === 'main')
    if (!panel || !group.current || !bars.current || !panel.options.isSpectrum) return
    const k = Math.min(frameSize / 2 - 1, Math.round((panel.options.probe / 1024) * (frameSize / 2)))
    // A lupa fica acima do deck, centrada no cursor (sem sair das bordas).
    const x = Math.max(-DECK_W / 2 + 2.6, Math.min(DECK_W / 2 - 2.6, axisX((k * SPACING) / (fs / 2))))
    group.current.position.set(x, base - DROP, DECK_D * 0.6)
    for (let j = 0; j < BINS; j++) {
      const bin = Math.max(0, k - NEIGHBORS + j)
      const h = Math.max(0.02, dbLevel(panel.data[bin]) * LENS_H)
      helper.position.set((j - NEIGHBORS) * PITCH, h / 2, 0)
      helper.scale.set(PITCH * 0.55, h, 0.18)
      helper.updateMatrix()
      bars.current.setMatrixAt(j, helper.matrix)
      const hz = bin * SPACING
      const c = j === NEIGHBORS || j === NEIGHBORS + 1 ? colors.hot : hz < 11500 ? colors.am : colors.fm
      bars.current.setColorAt(j, c)
    }
    bars.current.instanceMatrix.needsUpdate = true
    if (bars.current.instanceColor) bars.current.instanceColor.needsUpdate = true
    const text = `k = ${k}: ${numberBR(k * SPACING, 1)} Hz   ·   k + 1: ${numberBR((k + 1) * SPACING, 1)} Hz`
    if (labelK.current && labelK.current.text !== text) {
      labelK.current.text = text
      labelK.current.sync()
    }
  })

  const left = -NEIGHBORS * PITCH - PITCH
  const right = (NEIGHBORS + 1) * PITCH + PITCH
  const rulerY = LENS_H + 0.28
  return (
    <group ref={group}>
      {/* Vidro da lupa. */}
      <mesh position={[(left + right) / 2, LENS_H / 2 + 0.25, -0.15]}>
        <planeGeometry args={[right - left + 0.4, LENS_H + 1.3]} />
        <meshBasicMaterial color="#0d151c" transparent opacity={0.86} depthWrite={false} />
      </mesh>
      <instancedMesh ref={bars} args={[undefined, undefined, BINS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {/* Régua entre k e k+1. */}
      <mesh position={[PITCH / 2, rulerY, 0]}>
        <boxGeometry args={[PITCH, 0.025, 0.025]} />
        <meshBasicMaterial color={PROBE} toneMapped={false} />
      </mesh>
      {[0, PITCH].map((x) => (
        <mesh key={x} position={[x, rulerY, 0]}>
          <boxGeometry args={[0.025, 0.22, 0.025]} />
          <meshBasicMaterial color={PROBE} toneMapped={false} />
        </mesh>
      ))}
      <Text font={FONT_STRONG} fontSize={0.32} color={INK} anchorX="center" anchorY="bottom" position={[PITCH / 2, rulerY + 0.18, 0]}>
        {'resolução: 48 000 ÷ 2 048 = 23,4375 Hz'}
      </Text>
      <Text ref={labelK} font={FONT} fontSize={0.22} color={INK_2} anchorX="center" anchorY="top" position={[(left + right) / 2, -0.12, 0]}>
        {' '}
      </Text>
      <Text font={FONT} fontSize={0.17} color={INK_2} anchorX="center" anchorY="top" position={[(left + right) / 2, -0.42, 0]}>
        {`lupa: bins vizinhos ampliados ${Math.round(ZOOM)}× na horizontal`}
      </Text>
      {/* Ligação da lupa ao ponto real no espectro. */}
      <mesh position={[0, (LENS_H + 0.9 + DROP - 0.5) / 2, 0]}>
        <boxGeometry args={[0.012, DROP - 0.5 - (LENS_H + 0.9), 0.012]} />
        <meshBasicMaterial color={PROBE} transparent opacity={0.5} toneMapped={false} />
      </mesh>
    </group>
  )
}
