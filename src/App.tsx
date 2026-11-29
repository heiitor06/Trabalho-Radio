import { lazy, Suspense, useEffect, useState } from 'react'
import { prepare } from './audio/engine'
import { FlatCabin } from './components/FlatCabin'
import { Lab } from './components/lab/Lab'
import { Overlay } from './components/Overlay'
import { dialElement } from './lib/dialElement'
import { useRadio } from './store/radioStore'

// three.js é a maior dependência: carrega à parte, sem atrasar o preparo das estações.
const Scene = lazy(() => import('./components/three/Scene'))

function hasWebGL(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

export default function App() {
  const view = useRadio((s) => s.view)
  const setView = useRadio((s) => s.setView)
  const [webgl] = useState(hasWebGL)
  const [labOrigin, setLabOrigin] = useState<DOMRect | null>(null)

  // As estações começam a ser preparadas assim que a página abre, durante a cena da cabine.
  useEffect(() => {
    void prepare()
  }, [])

  // Esc volta um nível: da central para a cabine (o laboratório trata o seu próprio Esc).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && useRadio.getState().view === 'central') setView('cockpit')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setView])

  const openLab = () => {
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
    </div>
  )
}
