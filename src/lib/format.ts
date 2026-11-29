/** Número em pt-BR com até `digits` casas decimais (mesma formatação do protótipo). */
export const numberBR = (value: number, digits = 2) => value.toLocaleString('pt-BR', { maximumFractionDigits: digits })

/** Tempo da faixa no formato 0:00,0. */
export function trackTime(seconds: number): string {
  const tenths = Math.floor(seconds * 10)
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')},${tenths % 10}`
}
