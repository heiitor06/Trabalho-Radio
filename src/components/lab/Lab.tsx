import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { broadcast, freeze, position, selectStation, toggle } from '../../audio/engine'
import { RadioDSP } from '../../dsp/radio'
import { RadioMusic } from '../../dsp/music'
import { computeLabFrame, publishFrame, type PanelId } from '../../lab/frame'
import { plotSignal, PLOT_LEFT, PLOT_RIGHT, PROBE_MAX } from '../../lab/plot'
import { STAGE_BUTTONS, stageText } from '../../lab/texts'
import { trackTime } from '../../lib/format'
import { STATIONS } from '../../lib/stations'
import { useRadio, type LabMode, type Stage } from '../../store/radioStore'
import { motionAllowed } from '../../lib/motion'
import { hasWebGL } from '../../lib/webgl'

// O palco 3D usa three.js: carrega à parte, só quando o laboratório abre.
const LabStage = lazy(() => import('../../lab3d/LabStage'))
const FormulaCard = lazy(() => import('../../lab3d/FormulaCard').then((m) => ({ default: m.FormulaCard })))

interface LabProps {
  /** Retângulo do dial na tela: o laboratório se abre a partir dele. */
  origin: DOMRect | null
  onClose: () => void
}

const FRAME_MS = 64

const MODES: { id: LabMode; label: string; hint: string }[] = [
  { id: 'cinema', label: 'Cinema', hint: 'Transições completas, com partículas e câmera' },
  { id: 'apresentacao', label: 'Apresentação', hint: 'Transições curtas e gráficos estáveis' },
  { id: 'tecnico', label: 'Técnico', hint: 'Gráficos planos, para leitura fina' },
]
/** Proporção e altura máxima do palco 3D conforme o número de decks empilhados. */
const STAGE_SIZE = [
  { aspectRatio: '16 / 7.4', maxHeight: 'min(560px, 60vh)' },
  { aspectRatio: '16 / 11.5', maxHeight: 'min(820px, 78vh)' },
  { aspectRatio: '16 / 15.5', maxHeight: 'min(1060px, 90vh)' },
]
/** Comparar lado a lado: palco largo e baixo. */
const STAGE_WIDE = { aspectRatio: '16 / 4', maxHeight: 'min(440px, 50vh)' }

/** Laboratório de Fourier: as quatro etapas do receptor, com os sinais reais da reprodução. */
export function Lab({ origin, onClose }: LabProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const mainPlot = useRef<HTMLCanvasElement>(null)
  const afterPlot = useRef<HTMLCanvasElement>(null)
  const fmPlot = useRef<HTMLCanvasElement>(null)
  const mainReading = useRef<HTMLSpanElement>(null)
  const afterReading = useRef<HTMLSpanElement>(null)
  const fmReading = useRef<HTMLSpanElement>(null)
  const elapsed = useRef<HTMLElement>(null)
  const pitch = useRef<HTMLElement>(null)
  const cursorMath = useRef<HTMLParagraphElement>(null)

  const stage = useRadio((s) => s.stage)
  const station = useRadio((s) => s.station)
  const comparing = useRadio((s) => s.comparing)
  const revealed = useRadio((s) => s.revealed)
  const probe = useRadio((s) => s.probe)
  const playing = useRadio((s) => s.playing)
  const starting = useRadio((s) => s.starting)
  const prep = useRadio((s) => s.prep)
  const labMode = useRadio((s) => s.labMode)
  const systemView = useRadio((s) => s.systemView)
  const sideBySide = useRadio((s) => s.compareLayout === 'horizontal') && comparing && revealed
  const set = useRadio((s) => s.set)
  const [webgl] = useState(hasWebGL)
  const webglRef = useRef(webgl)
  const view3d = webgl && labMode !== 'tecnico'
  const text = stageText(stage, station, comparing, revealed)
  const track = RadioMusic.tracks[station]
  const showAfter = stage >= 2 && !(comparing && !revealed)
  const showFm = comparing && revealed
  const decks = 1 + (showAfter ? 1 : 0) + (showFm ? 1 : 0)

  // Um quadro por vez: os mesmos sinais alimentam as leituras, o gráfico plano e o palco 3D.
  const render = useCallback(() => {
    const data = broadcast()
    const state = useRadio.getState()
    if (!data) return
    const frame = computeLabFrame(data, state, position())
    publishFrame(frame)
    if (pitch.current) pitch.current.textContent = frame.pitch === null ? '—' : `${Math.round(frame.pitch)} Hz`
    if (elapsed.current) elapsed.current.textContent = trackTime(frame.time)
    const spans: Record<PanelId, HTMLSpanElement | null> = { main: mainReading.current, after: afterReading.current, fm: fmReading.current }
    const canvases: Record<PanelId, HTMLCanvasElement | null> = { main: mainPlot.current, after: afterPlot.current, fm: fmPlot.current }
    for (const panel of frame.panels) {
      const span = spans[panel.id]
      if (span) span.textContent = panel.reading.point
      const canvas = canvases[panel.id]
      if ((state.labMode === 'tecnico' || !webglRef.current) && canvas) plotSignal(canvas, panel.data, panel.options)
    }
    const math = frame.panels.filter((panel) => panel.reading.cursorMath).at(-1)?.reading.cursorMath
    if (cursorMath.current && math) cursorMath.current.textContent = math
  }, [])

  // Redesenha quando muda algo da tela; durante a reprodução, a cada 64 ms.
  useLayoutEffect(() => {
    render()
  }, [render, stage, station, comparing, revealed, probe, prep.status, showAfter, showFm, view3d])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = -Infinity
    const loop = (time: number) => {
      if (time - last >= FRAME_MS && !document.hidden) {
        render()
        last = time
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [playing, render])

  useEffect(() => {
    const observer = new ResizeObserver(() => render())
    for (const c of [mainPlot.current, afterPlot.current, fmPlot.current]) if (c) observer.observe(c)
    return () => observer.disconnect()
  }, [render, showAfter, showFm, view3d])

  // Abre como diálogo modal (foco preso, Esc fecha) e cresce a partir do dial.
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    el.showModal()
    const box = panel.current
    if (box && origin && motionAllowed()) {
      const target = box.getBoundingClientRect()
      const dx = origin.left + origin.width / 2 - (target.left + target.width / 2)
      const dy = origin.top + origin.height / 2 - (target.top + target.height / 2)
      const sx = Math.max(0.08, origin.width / target.width)
      const sy = Math.max(0.05, origin.height / target.height)
      box.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.2 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' },
      )
    } else if (box && motionAllowed()) {
      // Vindo do túnel: o laboratório surge do fundo, aproximando-se.
      box.animate(
        [
          { transform: 'scale(0.94)', opacity: 0, filter: 'blur(6px)' },
          { transform: 'none', opacity: 1, filter: 'blur(0)' },
        ],
        { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' },
      )
    }
  }, [origin])

  const setStage = (next: number) => set({ stage: next as Stage, comparing: false, revealed: false })

  const compare = () => {
    if (comparing) {
      setStage(2)
      return
    }
    freeze()
    set({ comparing: true, revealed: false, stage: 2, probe: Math.round((PROBE_MAX * RadioDSP.carriers[1]) / (RadioDSP.fs / 2)) })
  }

  const inspect = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const fraction = (event.clientX - rect.left - PLOT_LEFT) / (rect.width - PLOT_LEFT - PLOT_RIGHT)
    set({ probe: Math.round(PROBE_MAX * Math.max(0, Math.min(1, fraction))) })
  }
  const pointerHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      inspect(e)
    },
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) inspect(e)
    },
  }

  const ready = prep.status === 'ready'
  const accent = STATIONS[station].color

  return (
    <dialog
      ref={dialog}
      aria-labelledby="lab-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className="lab-dialog"
      style={{ '--accent': accent } as React.CSSProperties}
    >
      <div ref={panel} className="lab-panel">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-4">
          <div className="flex items-baseline gap-4">
            <h2 id="lab-title" className="font-cond text-3xl font-semibold tracking-wide text-ink uppercase">
              Laboratório de Fourier
            </h2>
            <span className="hidden text-sm text-ink-3 sm:inline">Analisador do receptor · sinais reais da reprodução</span>
          </div>
          <div className="lab-actions flex flex-wrap justify-end gap-2">
            {webgl ? (
              <div role="radiogroup" aria-label="Modo do laboratório" className="mode-switch">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={labMode === m.id}
                    title={m.hint}
                    onClick={() => set({ labMode: m.id })}
                    className="mode-option"
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            ) : null}
            <button type="button" autoFocus onClick={onClose} className="hmi-button h-11 px-4 text-sm">
              Voltar ao rádio
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)]">
          <nav aria-label="Etapas de Fourier" className="flex gap-1 overflow-x-auto border-b border-line p-3 lg:flex-col lg:border-r lg:border-b-0">
            {STAGE_BUTTONS.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-current={stage === i && !comparing ? 'step' : undefined}
                onClick={() => setStage(i)}
                className="lab-step"
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-5 *:shrink-0 lg:px-7">
            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-panel px-4 py-3">
              <img src={track.cover} alt="" width={48} height={48} className="size-12 rounded-md object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{track.title}</p>
                <p className="truncate text-sm text-ink-3">{track.credit} · {track.instrument}</p>
              </div>
              <div role="group" aria-label="Sintonia da apresentação" className="flex flex-wrap gap-2">
                {STATIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={station === s.id}
                    disabled={comparing}
                    onClick={() => selectStation(s.id)}
                    className="hmi-button station-toggle h-11 px-4 text-sm"
                    style={{ '--station': s.color } as React.CSSProperties}
                  >
                    {s.mode} · {s.short}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={comparing || !ready || starting}
                  onClick={toggle}
                  className="hmi-button hmi-primary h-11 gap-2 px-4 text-sm"
                >
                  {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  {playing ? 'Pausar áudio' : 'Ouvir estação'}
                </button>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4" aria-label="Medições da reprodução">
              <div className="reading">
                <dt>Reprodução</dt>
                <dd className={playing ? 'text-ok' : ''}>{playing ? '● Ao vivo' : 'Em pausa'}</dd>
              </div>
              <div className="reading">
                <dt>Tempo da faixa</dt>
                <dd ref={elapsed}>0:00,0</dd>
              </div>
              <div className="reading">
                <dt>Pico da música agora</dt>
                <dd ref={pitch} style={{ color: accent }}>—</dd>
              </div>
              <div className="reading">
                <dt>Portadora da estação</dt>
                <dd style={{ color: accent }}>{STATIONS[station].mode} · {STATIONS[station].carrier / 1000} kHz</dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-2xl text-sm text-ink-2">{text.frequencyNote}</p>
              <button type="button" onClick={compare} disabled={!ready} className="hmi-button h-11 px-4 text-sm">
                {comparing ? 'Encerrar comparação' : 'Comparar AM e FM neste instante'}
              </button>
            </div>

            <div>
              <h3 className="font-cond text-2xl font-semibold text-ink" aria-live="polite">{text.title}</h3>
              <p className="mt-1 max-w-3xl text-sm text-ink-2">{text.note}</p>
            </div>

            {!ready ? (
              <p className="rounded-lg border border-line bg-panel p-6 text-ink-2">
                Preparando as estações · bloco {prep.done} de {prep.total}…
              </p>
            ) : null}

            {view3d ? (
              <figure className="lab-stage">
                {/* Leituras numa faixa própria acima do palco: nunca cobrem os decks. */}
                <figcaption className="lab-hud">
                  {showFm ? <span className="lab-hud-axis">Magnitude (dBFS) × frequência (kHz)</span> : null}
                  <span className="lab-hud-row">
                    <span>{showFm ? 'Entrada' : text.plotLabel}</span>
                    <span ref={mainReading} className="plot-reading" />
                  </span>
                  {showAfter ? (
                    <span className="lab-hud-row">
                      <span>{showFm ? 'Saída AM' : text.afterLabel}</span>
                      <span ref={afterReading} className="plot-reading" />
                    </span>
                  ) : null}
                  {showFm ? (
                    <span className="lab-hud-row">
                      <span>Saída FM</span>
                      <span ref={fmReading} className="plot-reading" />
                    </span>
                  ) : null}
                </figcaption>
                <div className={`lab-stage-body${sideBySide ? ' is-wide' : ''}`}>
                  {systemView ? null : (
                    <Suspense fallback={null}>
                      <FormulaCard stage={stage} station={station} comparing={comparing} revealed={revealed} probe={probe} />
                    </Suspense>
                  )}
                  <div className="lab-stage-box" style={sideBySide ? STAGE_WIDE : STAGE_SIZE[decks - 1]}>
                    <Suspense fallback={<p className="p-6 text-ink-3">Montando o palco 3D…</p>}>
                      <LabStage label={`${text.plotLabel}. ${text.note}`} />
                    </Suspense>
                  </div>
                </div>
                <p className="lab-stage-hint">Toque ou arraste sobre um painel para ler valores. Para leitura fina, use o modo Técnico.</p>
              </figure>
            ) : (
              <figure className="plot-figure">
                <figcaption>
                  <span>{text.plotLabel}</span>
                  <span ref={mainReading} className="plot-reading" />
                </figcaption>
                <canvas ref={mainPlot} role="img" aria-label={`${text.plotLabel}. ${text.note}`} {...pointerHandlers} />
              </figure>
            )}

            {showAfter && !view3d ? (
              <figure className="plot-figure">
                <figcaption>
                  <span>{text.afterLabel}</span>
                  <span ref={afterReading} className="plot-reading" />
                </figcaption>
                <canvas ref={afterPlot} role="img" aria-label={`${text.afterLabel}. ${text.note}`} {...pointerHandlers} />
              </figure>
            ) : null}

            {showFm && !view3d ? (
              <figure className="plot-figure">
                <figcaption>
                  <span>Saída FM · Magnitude (dBFS) × frequência (kHz)</span>
                  <span ref={fmReading} className="plot-reading" />
                </figcaption>
                <canvas ref={fmPlot} role="img" aria-label="Saída FM · Magnitude (dBFS) × frequência (kHz)" {...pointerHandlers} />
              </figure>
            ) : null}

            {comparing && !revealed ? (
              <button type="button" onClick={() => set({ revealed: true })} className="hmi-button hmi-primary h-12 self-start px-5">
                Revelar as duas saídas
              </button>
            ) : null}

            <div className="flex items-center gap-4">
              <label htmlFor="probe" className="shrink-0 text-sm text-ink-2">Cursor de leitura</label>
              <input
                id="probe"
                type="range"
                min={0}
                max={PROBE_MAX}
                value={probe}
                onChange={(e) => set({ probe: Number(e.target.value) })}
                className="range w-full"
              />
            </div>

            <details className="calc" open>
              <summary>Cálculo desta etapa</summary>
              <strong className="block text-ink">{text.calcTitle}</strong>
              <p className="calc-formula">{text.calcFormula}</p>
              <p className="text-sm text-ink-2">{text.calcExplain}</p>
              <p ref={cursorMath} className="mt-2 font-mono text-sm" style={{ color: accent }} />
            </details>

            <div className="flex items-center justify-between border-t border-line pt-4">
              <button type="button" disabled={stage === 0 && !comparing} onClick={() => setStage(Math.max(0, stage - 1))} className="hmi-button h-11 gap-1 px-4 text-sm">
                <ChevronLeft size={16} aria-hidden="true" /> Anterior
              </button>
              <span className="font-mono text-sm text-ink-3">{stage + 1} de 4</span>
              <button type="button" disabled={stage === 3} onClick={() => setStage(Math.min(3, stage + 1))} className="hmi-button h-11 gap-1 px-4 text-sm">
                Próxima <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  )
}
