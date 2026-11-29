import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { broadcast, freeze, position, selectStation, toggle } from '../../audio/engine'
import { RadioDSP } from '../../dsp/radio'
import { RadioMusic } from '../../dsp/music'
import { plotSignal, PLOT_LEFT, PLOT_RIGHT, PROBE_MAX, type PlotReading } from '../../lab/plot'
import { STAGE_BUTTONS, stageText } from '../../lab/texts'
import { trackTime } from '../../lib/format'
import { STATIONS } from '../../lib/stations'
import { useRadio, type Stage } from '../../store/radioStore'
import { motionAllowed } from '../../lib/motion'

interface LabProps {
  /** Retângulo do dial na tela: o laboratório se abre a partir dele. */
  origin: DOMRect | null
  onClose: () => void
}

const FRAME_MS = 64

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
  const set = useRadio((s) => s.set)
  const text = stageText(stage, station, comparing, revealed)
  const track = RadioMusic.tracks[station]
  const showAfter = stage >= 2 && !(comparing && !revealed)
  const showFm = comparing && revealed

  const render = useCallback(() => {
    const data = broadcast()
    const state = useRadio.getState()
    if (!data || !mainPlot.current) return
    const t = position()
    const index = Math.floor(t * RadioDSP.fs)
    const channel = data.stations[state.station]
    const audioSpectrum = RadioDSP.analyze(channel.audio, index)
    const hz = RadioDSP.peakHz(audioSpectrum)
    if (pitch.current) pitch.current.textContent = hz === null ? '—' : `${Math.round(hz)} Hz`
    if (elapsed.current) elapsed.current.textContent = trackTime(t)
    const base = { stage: state.stage, station: state.station, index, probe: state.probe }
    const spectral = state.stage === 1 || state.stage === 2
    const mainData = spectral ? RadioDSP.analyze(data.samples, index) : state.stage === 0 ? data.samples : channel.audio
    const readings: (PlotReading | null)[] = []
    const write = (span: HTMLSpanElement | null, reading: PlotReading | null) => {
      if (span && reading) span.textContent = reading.point
      readings.push(reading)
    }
    write(mainReading.current, plotSignal(mainPlot.current, mainData, {
      ...base,
      isSpectrum: spectral,
      durationMs: state.stage === 0 ? 2 : 12,
      highlightBand: state.stage === 2 && !state.comparing,
    }))
    if (afterPlot.current) {
      if (state.stage === 3) {
        write(afterReading.current, plotSignal(afterPlot.current, audioSpectrum, { ...base, isSpectrum: true, durationMs: 0 }))
      } else if (state.comparing && state.revealed) {
        write(afterReading.current, plotSignal(afterPlot.current, RadioDSP.analyze(data.stations[0].filtered, index), {
          ...base, isSpectrum: true, durationMs: 0, highlightBand: true, channelId: 0,
        }))
      } else if (state.stage === 2 && !state.comparing) {
        write(afterReading.current, plotSignal(afterPlot.current, RadioDSP.analyze(channel.filtered, index), {
          ...base, isSpectrum: true, durationMs: 0, highlightBand: true,
        }))
      }
    }
    if (fmPlot.current && state.comparing && state.revealed) {
      write(fmReading.current, plotSignal(fmPlot.current, RadioDSP.analyze(data.stations[1].filtered, index), {
        ...base, isSpectrum: true, durationMs: 0, highlightBand: true, channelId: 1,
      }))
    }
    const math = readings.filter((r) => r?.cursorMath).at(-1)?.cursorMath
    if (cursorMath.current && math) cursorMath.current.textContent = math
  }, [])

  // Redesenha quando muda algo da tela; durante a reprodução, a cada 64 ms.
  useLayoutEffect(() => {
    render()
  }, [render, stage, station, comparing, revealed, probe, prep.status, showAfter, showFm])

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
  }, [render, showAfter, showFm])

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
          <button type="button" autoFocus onClick={onClose} className="hmi-button h-11 px-4 text-sm">
            Voltar ao rádio
          </button>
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

          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-5 lg:px-7">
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

            <figure className="plot-figure">
              <figcaption>
                <span>{text.plotLabel}</span>
                <span ref={mainReading} className="plot-reading" />
              </figcaption>
              <canvas ref={mainPlot} role="img" aria-label={`${text.plotLabel}. ${text.note}`} {...pointerHandlers} />
            </figure>

            {showAfter ? (
              <figure className="plot-figure">
                <figcaption>
                  <span>{text.afterLabel}</span>
                  <span ref={afterReading} className="plot-reading" />
                </figcaption>
                <canvas ref={afterPlot} role="img" aria-label={`${text.afterLabel}. ${text.note}`} {...pointerHandlers} />
              </figure>
            ) : null}

            {showFm ? (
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
