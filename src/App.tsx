import { lazy, Suspense, useEffect, useState } from 'react'
import { motionAllowed } from './lib/motion'
import { prepare } from './audio/engine'
import { FlatCabin } from './components/FlatCabin'
import { Lab } from './components/lab/Lab'
import { Overlay } from './components/Overlay'
import { dialElement } from './lib/dialElement'
import { hasWebGL } from './lib/webgl'
import { useRadio } from './store/radioStore'

// three.js é a maior dependência: carrega à parte, sem atrasar o preparo das estações.
const Scene = lazy(() => import('./components/three/Scene'))
const loadTunnel = () => import('./components/TunnelTransition')
const TunnelTransition = lazy(loadTunnel)
const WavesScene = lazy(() => import('./components/WavesScene'))

export default function App() {
  const view = useRadio((s) => s.view)
  const setView = useRadio((s) => s.setView)
  const [webgl] = useState(hasWebGL)
  const [labOrigin, setLabOrigin] = useState<DOMRect | null>(null)
  const tunnel = useRadio((s) => s.tunnel)
  const setTunnel = (on: boolean) => useRadio.getState().set({ tunnel: on })
  const labMode = useRadio((s) => s.labMode)
  const wavesScene = useRadio((s) => s.wavesScene)

  // As estações começam a ser preparadas assim que a página abre, durante a cena da cabine.
  useEffect(() => {
    void prepare()
  }, [])

  // Com a central aberta, o túnel já fica carregado: o clique em Visualizar Fourier não espera a rede.
  useEffect(() => {
    if (view === 'central' && webgl) {
      void loadTunnel()
      // O palco 3D e as fórmulas do laboratório também, para não haver espera ao chegar.
      void import('./lab3d/LabStage')
      void import('./lab3d/FormulaCard')
    }
  }, [view, webgl])

  // Esc volta um nível: da central para a cabine (o laboratório trata o seu próprio Esc).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && useRadio.getState().view === 'central') setView('cockpit')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setView])

  const openLab = () => {
    // Fora do modo técnico, a entrada no laboratório atravessa o túnel (a menos que o usuário peça menos movimento).
    if (webgl && labMode !== 'tecnico' && motionAllowed()) {
      setLabOrigin(null)
      setTunnel(true)
      return
    }
    setLabOrigin(dialElement.current?.getBoundingClientRect() ?? null)
    setView('lab')
  }

  const closeLab = () => {
    setView(webgl ? 'central' : 'cockpit')
    // Devolve o foco a quem abriu o laboratório.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-lab-opener]')?.focus())
  }

  return (
    <div className={`app view-${view}`}>
      {webgl ? (
        <Suspense fallback={<p className="scene-loading">Carregando a cabine…</p>}>
          <Scene onOpenLab={openLab} />
        </Suspense>
      ) : (
        <FlatCabin onOpenLab={openLab} />
      )}
      {webgl ? <Overlay /> : null}
      {view === 'lab' ? <Lab origin={labOrigin} onClose={closeLab} /> : null}
      {wavesScene ? (
        <Suspense fallback={null}>
          <WavesScene onClose={() => useRadio.getState().set({ wavesScene: false })} />
        </Suspense>
      ) : null}
      {tunnel ? (
        // O fundo do túnel aparece no clique; o 3D entra assim que o módulo e o WebGL estão prontos.
        <Suspense fallback={<div className="tunnel" role="presentation" />}>
          <TunnelTransition mode={labMode} onArrive={() => setView('lab')} onDone={() => setTunnel(false)} />
        </Suspense>
      ) : null}
    </div>
  )
}
