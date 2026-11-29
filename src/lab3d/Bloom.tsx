import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { NoToneMapping, type ToneMapping, Vector2 } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { useRadio } from '../store/radioStore'

const MIN_FPS = 42

/**
 * Brilho (bloom) do modo Cinema: só o que já é luminoso (linhas, cursor, faixa acesa) ganha halo.
 * Assume o desenho da cena (prioridade 1 no useFrame); fora do Cinema não existe.
 */
export function Bloom() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const composer = useMemo(() => {
    const c = new EffectComposer(gl)
    c.addPass(new RenderPass(scene, camera))
    // Limiar alto: só o que já é luminoso (cursor, linhas, faixa acesa) ganha halo; o texto não.
    c.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.35, 0.3, 0.9))
    c.addPass(new OutputPass())
    return c
  }, [gl, scene, camera])

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio())
    composer.setSize(size.width, size.height)
  }, [composer, gl, size])

  useEffect(() => {
    // Com pós-processamento o fundo deixa de ser transparente: usa o tom do palco.
    gl.setClearColor('#080b0e', 1)
    const toneMapping: ToneMapping = gl.toneMapping
    gl.toneMapping = NoToneMapping
    return () => {
      gl.setClearColor('#000000', 0)
      gl.toneMapping = toneMapping
      composer.dispose()
    }
  }, [gl, composer])

  // Medição contínua: se a média ficar abaixo de 42 fps, o brilho se desliga e avisa.
  const stats = useMemo(() => ({ frames: 0, time: 0 }), [])
  useFrame((_, dt) => {
    composer.render()
    stats.frames++
    stats.time += dt
    if (stats.frames >= 120) {
      const fps = stats.frames / stats.time
      stats.frames = 0
      stats.time = 0
      if (fps < MIN_FPS) useRadio.getState().set({ bloom: false, bloomNote: `Brilho desligado: este computador ficou em ${Math.round(fps)} fps com ele.` })
    }
  }, 1)
  return null
}
