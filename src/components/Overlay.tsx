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
        <div className="flex flex-col gap-3">
          <div>
            <p className="brand" translate="no">
              <span className="brand-mark" aria-hidden="true" />
              Rádio Fourier
            </p>
            <p className="text-sm text-ink-2">Fiat Toro 2026 · laboratório de engenharia</p>
          </div>
          {view === 'central' ? (
            <button type="button" onClick={() => setView('cockpit')} className="hmi-button overlay-button h-11 gap-1 pr-4 pl-2">
              <ChevronLeft size={20} aria-hidden="true" /> Voltar à cabine
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {prep.status === 'loading' ? (
            <span className="prep-pill" role="status">
              Preparando as estações · {prep.done}/{prep.total}
            </span>
          ) : null}
          {prep.status === 'ready' && prep.source === 'partituras' ? (
            <span className="prep-pill" role="status">Gravações indisponíveis: usando as partituras</span>
          ) : null}
          <button type="button" aria-pressed={waves} onClick={() => set({ waves: !waves })} className="hmi-button overlay-button h-11 gap-2 px-3 text-sm">
            <Waves size={18} aria-hidden="true" /> Ondas
          </button>
          <button type="button" aria-pressed={touchSound} onClick={() => set({ touchSound: !touchSound })} className="hmi-button overlay-button h-11 gap-2 px-3 text-sm">
            <Volume2 size={18} aria-hidden="true" /> Som de toque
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
            <MousePointer2 size={16} aria-hidden="true" /> mova o mouse para olhar
            <Hand size={16} aria-hidden="true" className="ml-3" /> arraste para virar a cabeça
          </p>
        </div>
      ) : null}
      {view === 'central' ? (
        <p className="overlay-bottom hint">Gire VOL e SINT no console abaixo da tela · Esc volta à cabine</p>
      ) : null}
    </div>
  )
}
