// Textos do laboratório, copiados de renderAnalysis (prototipo/graficos.js).
import { RadioDSP } from '../dsp/radio'
import { STATIONS, type StationId } from '../lib/stations'

export const STAGE_BUTTONS = ['1 · Mistura', '2 · FFT', '3 · Filtro', '4 · Áudio'] as const

export interface StageText {
  title: string
  note: string
  plotLabel: string
  afterLabel: string
  calcTitle: string
  calcFormula: string
  calcExplain: string
  frequencyNote: string
}

export function stageText(stage: number, station: StationId, comparing: boolean, revealed: boolean): StageText {
  const s = STATIONS[station]
  const fc = RadioDSP.carriers[station] / 1000
  const half = RadioDSP.halfBands[station] / 1000
  const band = `${fc - half}–${fc + half} kHz`
  const titles = ['Duas transmissões no mesmo sinal', 'Onde estão as duas estações?', 'O que o filtro deixa passar?', 'Da transmissão à melodia']
  const notes = [
    'Duas músicas compartilham o mesmo sinal. Durante a reprodução, esta janela acompanha dois milissegundos da mistura.',
    'A FFT representa a mistura em frequências. Os picos azuis se agrupam em torno de 8 kHz e os laranjas, de 16 kHz. Aqui vemos a metade positiva do espectro.',
    `A área sombreada marca a faixa da ${s.name} (${band}). Pause e mova o cursor para comparar a mesma frequência na entrada e na saída.`,
    `A IFFT reconstrói a transmissão. ${station === 0 ? 'Na AM, o receptor multiplica pela portadora sincronizada.' : 'Na FM, o receptor mede a variação da fase a cada amostra.'} O passa-baixas conserva o áudio até 3 kHz.`,
  ]
  const spectral = stage === 1 || stage === 2
  const label = spectral ? 'Magnitude (dBFS) × frequência (kHz)' : 'Amplitude × tempo na janela (ms)'
  const calculations: [string, string, string][] = [
    ['Duração da janela no tempo', '96 amostras ÷ 48.000 amostras/s = 0,002 s = 2 ms',
      'O gráfico cobre 96 intervalos entre amostras. A altura em cada instante é a soma da transmissão AM com a FM.'],
    ['Resolução da FFT do gráfico', '48.000 Hz ÷ 2.048 = 23,4375 Hz por intervalo',
      'A FFT usa uma janela de Hann de 2.048 amostras. Ela abrange 2.048 ÷ 48.000 = 42,67 ms. O ponto k do espectro representa k × 23,4375 Hz.'],
    [`Limites da máscara ${s.mode}`, `${fc} − ${half} = ${fc - half} kHz     |     ${fc} + ${half} = ${fc + half} kHz`,
      'O filtro do receptor conserva os coeficientes entre esses limites e a faixa espelhada nas frequências negativas. Os gráficos mostram o espectro de uma janela curta antes e depois dessa seleção.'],
    station === 0
      ? ['Recuperação da AM com portadora suprimida', '2 · m(t) · cos²(2π f꜀ t) = m(t) + m(t) · cos(4π f꜀ t)',
        'Ao multiplicar pela portadora de 8 kHz, surge uma cópia na banda original e outra centrada em 16 kHz. O passa-baixas de 3 kHz preserva a primeira.']
      : ['Recuperação da FM por diferença de fase', 'm[n] ≈ (fᵢ[n] − 16.000 Hz) ÷ 600 Hz',
        'A frequência instantânea vem do avanço de fase: fᵢ = Δφ × 48.000 ÷ (2π). Exemplo: 16.120 Hz correspondem a (16.120 − 16.000) ÷ 600 = 0,20 de amplitude antes do passa-baixas.'],
  ]
  const [calcTitle, calcFormula, calcExplain] = comparing
    ? ['Faixas dos dois receptores', 'AM · 8 ± 3 = 5 a 11 kHz     |     FM · 16 ± 4 = 12 a 20 kHz',
      'Cada filtro conserva uma faixa da mesma mistura. As duas saídas ainda são transmissões moduladas.']
    : calculations[stage]
  return {
    title: comparing ? 'Uma entrada, duas sintonias' : titles[stage],
    note: comparing
      ? revealed
        ? 'Compare a mesma frequência nas três curvas. As escalas e o instante são iguais.'
        : 'O instante está congelado. Em qual saída você espera encontrar o pico perto de 16 kHz?'
      : notes[stage],
    plotLabel: (stage === 2 ? 'Entrada · ' : '') + label,
    afterLabel: comparing
      ? `Saída AM · ${label}`
      : stage === 3
        ? 'Espectro do áudio recuperado · magnitude (dBFS) × frequência (kHz)'
        : `Saída do filtro · ${label}`,
    calcTitle,
    calcFormula,
    calcExplain,
    frequencyNote: station === 0
      ? 'Na AM, a portadora didática fica em 8 kHz enquanto as notas da música mudam.'
      : 'Na FM, a frequência instantânea varia em torno da portadora didática de 16 kHz conforme a música.',
  }
}
