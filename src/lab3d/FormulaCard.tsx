import katex from 'katex'
import 'katex/dist/katex.min.css'
import { useEffect, useMemo, useState } from 'react'
import { RadioDSP } from '../dsp/radio'
import { STATIONS, type StationId } from '../lib/stations'
import type { Stage } from '../store/radioStore'

/** Cada termo marcado com \step{n}{…} aparece na ordem n (animação em CSS). */
const step = (n: number, tex: string, tone = '') => `\\htmlClass{fx-step fx-s${n}${tone ? ` fx-${tone}` : ''}}{${tex}}`
const khz = (hz: number) => (hz / 1000).toLocaleString('pt-BR')
const tone = (id: StationId) => (id === 0 ? 'am' : 'fm')

function bandLines(id: StationId, first: number): string {
  const s = STATIONS[id]
  return (
    step(first, `\\text{${s.mode}:}\\ f_c \\pm B`, tone(id)) +
    step(first + 1, `= ${khz(s.carrier)} \\pm ${khz(s.halfBand)}`) +
    step(first + 2, `= ${khz(s.carrier - s.halfBand)}\\ \\text{a}\\ ${khz(s.carrier + s.halfBand)}\\ \\text{kHz}`, tone(id))
  )
}

interface Formula {
  title: string
  lines: string[]
}

function formulaFor(stage: Stage, station: StationId, comparing: boolean, revealed: boolean, probe: number): Formula {
  if (comparing) {
    const lines = [bandLines(0, 1), bandLines(1, 4)]
    if (revealed) {
      // Mesmo índice do cursor nas duas saídas: H vale 1 dentro da faixa e 0 fora.
      const bin = Math.round((probe / 1024) * (RadioDSP.frameSize / 2))
      const hz = (bin * RadioDSP.fs) / RadioDSP.frameSize
      const h = (id: StationId) => (Math.abs(hz - STATIONS[id].carrier) <= STATIONS[id].halfBand ? 1 : 0)
      lines.push(step(7, `Y_{\\text{AM}}[${bin}] = S[${bin}]\\cdot`) + step(8, `H_{\\text{AM}}[${bin}] = ${h(0)}`, 'am'))
      lines.push(step(9, `Y_{\\text{FM}}[${bin}] = S[${bin}]\\cdot`) + step(10, `H_{\\text{FM}}[${bin}] = ${h(1)}`, 'fm'))
    }
    return { title: revealed ? 'Uma entrada, duas máscaras' : 'Limites das faixas: f_min = f_c − B, f_max = f_c + B', lines }
  }
  switch (stage) {
    case 0:
      return {
        title: 'Mistura que chega ao receptor',
        lines: [
          step(1, 'r[n] =') +
            step(2, 'm_1[n]\\cos\\!\\left(2\\pi\\,8000\\,\\tfrac{n}{F_s}\\right)', 'am') +
            step(3, '+') +
            step(4, '0{,}40\\cos\\varphi[n]', 'fm'),
        ],
      }
    case 1:
      return {
        title: 'Transformada discreta de Fourier (FFT)',
        lines: [
          step(1, 'S[k] =') + step(2, '\\sum_{n=0}^{N-1} s[n]') + step(3, '\\,e^{-j2\\pi kn/N}', 'accent'),
          step(4, '\\Delta f = \\frac{F_s}{N}') + step(5, '= \\frac{48\\,000}{2\\,048}') + step(6, '= 23{,}4375\\ \\text{Hz}', 'accent'),
        ],
      }
    case 2:
      return {
        title: 'Filtragem no domínio da frequência',
        lines: [bandLines(station, 1), step(4, 'Y[k] =') + step(5, 'S[k]') + step(6, '\\cdot H[k]', tone(station))],
      }
    default:
      return {
        title: 'Reconstrução e recuperação',
        lines: [
          step(1, 'y[n] =') + step(2, '\\frac{1}{N}\\sum_{k=0}^{N-1} Y[k]') + step(3, '\\,e^{\\,j2\\pi kn/N}', 'accent'),
          station === 1
            ? step(4, '\\text{FM:}\\ m[n] \\approx', 'fm') + step(5, '\\frac{\\Delta\\varphi[n]\\,F_s/2\\pi - f_c}{600}')
            : step(4, '\\text{AM:}\\ m[n] =', 'am') + step(5, '\\mathrm{PB}\\{\\,2\\,y[n]\\cos(2\\pi f_c n/F_s)\\}'),
        ],
      }
  }
}

/**
 * Fórmula da etapa como objeto da cena: termos que aparecem em sequência, com as cores das
 * estações nos termos que pertencem a cada uma. Texto matemático nítido (KaTeX, HTML).
 */
export function FormulaCard(props: { stage: Stage; station: StationId; comparing: boolean; revealed: boolean; probe: number }) {
  const { stage, station, comparing, revealed } = props
  // Remonta a cada etapa: a revelação em sequência acontece só na entrada, não a cada movimento do cursor.
  return <FormulaBody key={`${stage}-${station}-${comparing}-${revealed}`} {...props} />
}

function FormulaBody({ stage, station, comparing, revealed, probe }: { stage: Stage; station: StationId; comparing: boolean; revealed: boolean; probe: number }) {
  const [fresh, setFresh] = useState(true)
  useEffect(() => {
    const id = setTimeout(() => setFresh(false), 2600)
    return () => clearTimeout(id)
  }, [])
  const formula = formulaFor(stage, station, comparing, revealed, probe)
  const html = useMemo(
    () => formula.lines.map((tex) => katex.renderToString(tex, { displayMode: true, throwOnError: false, trust: (ctx) => ctx.command === '\\htmlClass', strict: false })),
    [formula.lines],
  )
  return (
    <aside className={`fx-card${fresh ? ' fx-fresh' : ''}`} aria-label={`Fórmula: ${formula.title}`}>
      <p className="fx-title">{formula.title}</p>
      {html.map((h, i) => (
        <div key={i} className="fx-line" dangerouslySetInnerHTML={{ __html: h }} />
      ))}
    </aside>
  )
}
