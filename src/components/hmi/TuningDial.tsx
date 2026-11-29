import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { broadcast, positionIndex, selectStation, setMuted } from '../../audio/engine'
import { RadioDSP } from '../../dsp/radio'
import { touchFeedback } from '../../lib/feedback'
import { dialElement } from '../../lib/dialElement'
import { motionAllowed } from '../../lib/motion'
import { DIAL_MAX, DIAL_MIN, STATIONS, bandLabel, type StationId } from '../../lib/stations'
import { fractionToHz, hzToFraction, lockedStation, nearestStation } from '../../lib/tuning'
import { useRadio } from '../../store/radioStore'

const WIDTH = 592
const HEIGHT = 236
const PAD_X = 22
const BARS = 128
const SCALE_Y = 186
const FRAME_MS = 64

/**
 * Dial de sintonia. A escala (4 a 20 kHz) é o eixo de frequência da FFT: atrás dela
 * corre o espectro real da mistura no instante tocado, e a janela sombreada é a
 * máscara do receptor. Arrastar o ponteiro muda de estação; entre as estações o
 * áudio silencia (nenhum som ou espectro é inventado ali).
 */
export function TuningDial() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const station = useRadio((s) => s.station)
  const needleHz = useRadio((s) => s.needleHz)
  const dragging = useRadio((s) => s.dragging)
  const playing = useRadio((s) => s.playing)
  const ready = useRadio((s) => s.prep.status === 'ready')
  const set = useRadio((s) => s.set)
  const locked = lockedStation(needleHz)
  const between = dragging && locked === null

  const draw = useCallback(() => {
    const el = canvas.current
    if (!el) return
    const { needleHz: hz, station: active, dragging: moving } = useRadio.getState()
    const density = window.devicePixelRatio || 1
    if (el.width !== WIDTH * density) {
      el.width = WIDTH * density
      el.height = HEIGHT * density
    }
    const pen = el.getContext('2d')!
    pen.setTransform(density, 0, 0, density, 0, 0)
    pen.clearRect(0, 0, WIDTH, HEIGHT)
    const x = (f: number) => PAD_X + hzToFraction(f) * (WIDTH - 2 * PAD_X)
    const top = 34
    const bottom = SCALE_Y - 14

    // Janela do receptor da estação sintonizada (a máscara real).
    const s = STATIONS[active]
    if (!moving || lockedStation(hz) === active) {
      pen.fillStyle = `${s.color}22`
      pen.fillRect(x(s.carrier - s.halfBand), top - 6, x(s.carrier + s.halfBand) - x(s.carrier - s.halfBand), bottom - top + 6)
      pen.fillStyle = s.color
      pen.fillRect(x(s.carrier - s.halfBand), top - 6, 1.5, bottom - top + 6)
      pen.fillRect(x(s.carrier + s.halfBand) - 1.5, top - 6, 1.5, bottom - top + 6)
    }

    // Espectro real da mistura (FFT de 2.048 amostras, Hann), de −72 a 0 dBFS.
    const data = broadcast()
    if (data) {
      const values = RadioDSP.analyze(data.samples, positionIndex())
      const { fs, frameSize } = RadioDSP
      const step = (DIAL_MAX - DIAL_MIN) / BARS
      const barWidth = (WIDTH - 2 * PAD_X) / BARS
      for (let i = 0; i < BARS; i++) {
        const lo = DIAL_MIN + i * step
        let peak = 0
        for (let k = Math.ceil((lo * frameSize) / fs); k < Math.ceil(((lo + step) * frameSize) / fs); k++) peak = Math.max(peak, values[k])
        const level = Math.max(0, 1 + (20 * Math.log10(peak)) / 72)
        const center = lo + step / 2
        const owner = STATIONS.find((st) => Math.abs(center - st.carrier) <= st.halfBand)
        pen.fillStyle = !owner ? '#56616b' : owner.id === active && !(moving && lockedStation(hz) !== active) ? owner.color : `${owner.color}66`
        const h = (bottom - top) * level
        pen.fillRect(PAD_X + i * barWidth + 0.5, bottom - h, barWidth - 1.2, h)
      }
    } else {
      pen.fillStyle = '#8995a0'
      pen.font = '500 15px Barlow, sans-serif'
      pen.textAlign = 'center'
      pen.fillText('Preparando as estações…', WIDTH / 2, (top + bottom) / 2)
    }

    // Escala: o eixo de frequência.
    pen.fillStyle = '#3a4651'
    pen.fillRect(PAD_X, SCALE_Y, WIDTH - 2 * PAD_X, 1)
    for (let khz = 4; khz <= 20; khz++) {
      const major = khz % 4 === 0
      pen.fillStyle = major ? '#b4bec7' : '#56616b'
      pen.fillRect(x(khz * 1000), SCALE_Y, 1, major ? 10 : 5)
    }
    pen.font = '500 14px "Barlow Condensed", sans-serif'
    pen.textAlign = 'center'
    pen.fillStyle = '#b4bec7'
    for (const khz of [4, 8, 12, 16, 20]) pen.fillText(String(khz), x(khz * 1000), SCALE_Y + 26)
    pen.textAlign = 'right'
    pen.fillStyle = '#8995a0'
    pen.fillText('kHz', WIDTH - 4, SCALE_Y + 26)
    pen.textAlign = 'center'
    pen.font = '600 12px Barlow, sans-serif'
    for (const st of STATIONS) {
      pen.fillStyle = st.color
      pen.fillText(`${st.mode} · ${st.short}`, x(st.carrier), 18)
    }

    // Durante o arraste, o contorno da janela segue o ponteiro (tracejado: ainda não é a máscara).
    if (moving && lockedStation(hz) !== active) {
      const half = STATIONS[nearestStation(hz)].halfBand
      pen.setLineDash([4, 4])
      pen.strokeStyle = '#e8ecef99'
      pen.strokeRect(x(hz - half), top - 6, x(hz + half) - x(hz - half), bottom - top + 6)
      pen.setLineDash([])
    }

    // Ponteiro.
    const nx = x(hz)
    pen.fillStyle = '#f4f1ea'
    pen.fillRect(nx - 1, top - 10, 2, SCALE_Y - top + 18)
    pen.beginPath()
    pen.arc(nx, top - 12, 6, 0, Math.PI * 2)
    pen.fill()
  }, [])

  useLayoutEffect(() => {
    dialElement.current = canvas.current
    draw()
  }, [draw, station, needleHz, dragging, ready])

  useEffect(() => {
    if (!playing && !dragging) return
    let frame = 0
    let last = -Infinity
    const loop = (time: number) => {
      if (time - last >= FRAME_MS && !document.hidden) {
        draw()
        last = time
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [playing, dragging, draw])

  const hzAt = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return fractionToHz((event.clientX - rect.left - (PAD_X / WIDTH) * rect.width) / (rect.width * (1 - (2 * PAD_X) / WIDTH)))
  }

  const moveNeedle = (hz: number) => {
    const current = useRadio.getState().station
    setMuted(lockedStation(hz) !== current)
    set({ needleHz: hz })
  }

  /** Solta o ponteiro: encaixa na portadora mais próxima, com um "clique" de trava. */
  const settle = (hz: number) => {
    const target = nearestStation(hz)
    const goal = STATIONS[target].carrier
    set({ dragging: false })
    touchFeedback()
    const finish = () => {
      selectStation(target)
      setMuted(false)
    }
    if (!motionAllowed()) {
      set({ needleHz: goal })
      finish()
      return
    }
    const start = performance.now()
    const animate = (now: number) => {
      const t = Math.min(1, (now - start) / 220)
      const eased = 1 - (1 - t) ** 3
      set({ needleHz: hz + (goal - hz) * eased })
      if (t < 1) requestAnimationFrame(animate)
      else finish()
    }
    requestAnimationFrame(animate)
  }

  const tuneTo = (id: StationId) => {
    touchFeedback()
    setMuted(false)
    selectStation(id)
  }

  return (
    <div className="grid gap-2">
      <canvas
        ref={canvas}
        role="slider"
        tabIndex={0}
        aria-label="Dial de sintonia"
        aria-valuemin={DIAL_MIN}
        aria-valuemax={DIAL_MAX}
        aria-valuenow={Math.round(needleHz)}
        aria-valuetext={`${(needleHz / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kHz${locked !== null ? ` · ${STATIONS[locked].name}` : ' · entre estações'}`}
        className="dial-canvas"
        style={{ width: WIDTH, height: HEIGHT }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          set({ dragging: true })
          moveNeedle(hzAt(e))
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) moveNeedle(hzAt(e))
        }}
        onPointerUp={(e) => {
          if (useRadio.getState().dragging) settle(hzAt(e))
        }}
        onPointerCancel={() => settle(useRadio.getState().needleHz)}
        onKeyDown={(e) => {
          if (['ArrowLeft', 'ArrowDown', 'Home', 'PageDown'].includes(e.key)) {
            e.preventDefault()
            tuneTo(0)
          } else if (['ArrowRight', 'ArrowUp', 'End', 'PageUp'].includes(e.key)) {
            e.preventDefault()
            tuneTo(1)
          }
        }}
      />
      <p className="text-center text-sm text-ink-2" aria-live="polite">
        {between ? (
          <span className="text-ink">Entre estações · solte para sintonizar a mais próxima</span>
        ) : (
          <>
            Faixa do receptor <span style={{ color: STATIONS[station].color }}>{bandLabel(STATIONS[station])}</span> · arraste o ponteiro ou gire o botão SINT
          </>
        )}
      </p>
    </div>
  )
}
