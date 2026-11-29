import { ChevronLeft, Hand, MousePointer2, Radio, Volume2, Waves } from 'lucide-react'
import { useRadio } from '../store/radioStore'

/** Camada fixa sobre a cena: marca, estado do preparo, opções e a ação de cada modo. */
export function Overlay() {
  const view = useRadio((s) => s.view)
  const prep = useRadio((s) => s.prep)
  const waves = useRadio((s) => s.waves)
  const touchSound = useRadio((s) => s.touchSound)
  const set = useRadio((s) => s.set)
  const setView = useRadio((s) => s.setView)

  return (
    <div className="overlay" aria-hidden={view === 'lab' ? true : undefined}>
      <header className="overlay-top">
        <div className="flex flex-col items-start gap-3">
          <div>
            <p className="brand" translate="no">
              <span className="brand-mark" aria-hidden="true" />
              Rádio Fourier
            </p>
            <p className="brand-sub text-sm text-ink-2">Fiat Toro 2026 · laboratório de engenharia</p>
          </div>
          {view === 'central' ? (
            <button type="button" onClick={() => setView('cockpit')} className="hmi-button overlay-button h-11 gap-1 pr-4 pl-2">
              <ChevronLeft size={20} aria-hidden="true" /> Voltar à cabine
            </button>
          ) : null}
          {view === 'central' ? <p className="hint hint-wrap">Gire VOL e SINT, abaixo da tela.<span className="hint-mouse"> Esc volta à cabine.</span></p> : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {prep.status === 'loading' ? (
            <span className="prep-pill" role="status">
              Preparando<span className="wide-only"> as estações</span> · {prep.done}/{prep.total}
            </span>
          ) : null}
          {prep.status === 'ready' && prep.source === 'partituras' ? (
            <span className="prep-pill" role="status">Gravações indisponíveis: usando as partituras</span>
          ) : null}
          <button type="button" aria-label="Cena: ondas até o carro" onClick={() => set({ wavesScene: true })} className="hmi-button overlay-button h-11 gap-2 px-3 text-sm">
            <Radio size={18} aria-hidden="true" /> <span className="wide-only">Ondas até o carro</span>
          </button>
          <button type="button" aria-pressed={waves} aria-label="Ondas" onClick={() => set({ waves: !waves })} className="hmi-button overlay-button h-11 gap-2 px-3 text-sm">
            <Waves size={18} aria-hidden="true" /> <span className="wide-only">Ondas</span>
          </button>
          <button type="button" aria-pressed={touchSound} aria-label="Som de toque" onClick={() => set({ touchSound: !touchSound })} className="hmi-button overlay-button h-11 gap-2 px-3 text-sm">
            <Volume2 size={18} aria-hidden="true" /> <span className="wide-only">Som de toque</span>
          </button>
        </div>
      </header>

      {waves ? <p className="waves-note">Ilustração didática, fora de escala: as ondas mostram de onde vêm as duas estações, não um cálculo eletromagnético.</p> : null}

      {view === 'cockpit' ? (
        <div className="overlay-bottom">
          <button type="button" onClick={() => setView('central')} className="hmi-button hmi-primary h-14 gap-3 px-6 text-lg">
            <Radio size={22} aria-hidden="true" /> Abrir central multimídia
          </button>
          <p className="hint">
            <span className="hint-mouse">
              <MousePointer2 size={16} aria-hidden="true" /> mova o mouse para olhar
            </span>
            <Hand size={16} aria-hidden="true" /> arraste para virar a cabeça
          </p>
        </div>
      ) : null}
    </div>
  )
}
