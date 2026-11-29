// Grava as animações do laboratório como sequências de quadros (sem ffmpeg), com o Chrome instalado.
// Uso: npm run build && npx vite preview --host 127.0.0.1 --port 4794 --strictPort  (em outro terminal)
//      node scripts/gravar-videos.mjs <pasta de saída>
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUT = process.argv[2] ?? 'videos'
const BASE = 'http://127.0.0.1:4794/'
const SIZE = { width: 1366, height: 768 }
mkdirSync(OUT, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function openRadio(page) {
  await page.goto(BASE)
  await page.mouse.move(SIZE.width / 2, SIZE.height / 2)
  await page.getByRole('button', { name: 'Abrir central multimídia' }).click()
  await page.locator('.central').getByRole('button', { name: 'Rádio', exact: true }).first().click()
  await page.locator('.central').getByRole('button', { name: /FM · 16 kHz/ }).click()
  await page.locator('[data-lab-opener]').waitFor()
  await page.waitForFunction(() => !document.querySelector('[data-lab-opener]')?.hasAttribute('disabled'), null, { timeout: 45000 })
}

const lab = (page) => page.getByRole('dialog', { name: 'Laboratório de Fourier' })

/**
 * Cada clipe: capturas de tela em sequência enquanto a cena roda (sem ffmpeg). Salva os quadros
 * (JPEG) e os tempos; scripts/montar-animacoes.py junta tudo num WebP animado.
 */
async function clip(browser, name, run) {
  if (only && !only.some((id) => name.startsWith(id))) return
  const context = await browser.newContext({ viewport: SIZE })
  const page = await context.newPage()
  const dir = join(OUT, `${name}-quadros`)
  mkdirSync(dir, { recursive: true })
  const frames = []
  let recording = false
  const loop = (async () => {
    while (true) {
      if (recording) {
        const t = Date.now()
        try {
          const buf = await page.screenshot({ type: 'jpeg', quality: 72 })
          frames.push({ t, buf })
        } catch {
          // página trocando de estado: segue para o próximo quadro
        }
      } else await wait(30)
      if (loop.stop) break
    }
  })()
  loop.stop = false
  const start = () => (recording = true)
  await run(page, start)
  recording = false
  loop.stop = true
  await loop
  const times = frames.map((f, i) => (i + 1 < frames.length ? frames[i + 1].t - f.t : 120))
  frames.forEach((f, i) => writeFileSync(join(dir, `${String(i).padStart(4, '0')}.jpg`), f.buf))
  writeFileSync(join(dir, 'tempos.json'), JSON.stringify(times))
  await context.close()
  console.log('gravado', name, frames.length, 'quadros')
}

// HEADED=1 usa a placa de vídeo (o túnel só aparece bem assim); CLIPS=01,03 grava só esses clipes.
const browser = await chromium.launch({ channel: 'chrome', headless: process.env.HEADED !== '1' })
const only = process.env.CLIPS?.split(',')

await clip(browser, '01-cabine-tunel-e-laboratorio', async (page, start) => {
  await openRadio(page)
  await wait(800)
  start()
  await page.locator('[data-lab-opener]').click()
  await lab(page).waitFor()
  await lab(page).getByRole('radio', { name: 'Cinema' }).click()
  await page.locator('.lab-stage').scrollIntoViewIfNeeded()
  await wait(3000)
})

await clip(browser, '02-transicoes-mistura-fft-filtro-audio', async (page, start) => {
  await openRadio(page)
  await page.locator('[data-lab-opener]').click()
  const l = lab(page)
  await l.waitFor()
  await l.getByRole('radio', { name: 'Cinema' }).click()
  await page.locator('.lab-stage').scrollIntoViewIfNeeded()
  await wait(1500)
  start()
  for (const step of ['2 · FFT', '3 · Filtro', '4 · Áudio']) {
    await l.getByRole('button', { name: step }).click()
    await page.locator('.lab-stage').scrollIntoViewIfNeeded()
    await wait(4200)
  }
  await l.getByRole('button', { name: 'Ouvir estação' }).click()
  await wait(4000)
})

await clip(browser, '03-comparar-previsao-revelacao-lado-a-lado', async (page, start) => {
  await openRadio(page)
  await page.locator('[data-lab-opener]').click()
  const l = lab(page)
  await l.waitFor()
  await wait(1500)
  start()
  await l.getByRole('button', { name: 'Comparar AM e FM neste instante' }).click()
  await page.locator('.lab-stage').scrollIntoViewIfNeeded()
  await wait(3500)
  await l.getByRole('button', { name: 'Revelar as duas saídas' }).click()
  await page.locator('.lab-stage').scrollIntoViewIfNeeded()
  await wait(4000)
  await l.getByRole('button', { name: 'Vista frontal' }).click()
  await wait(3000)
  await l.getByRole('button', { name: 'Vista frontal' }).click()
  await l.getByRole('button', { name: 'Lado a lado' }).click()
  await wait(3500)
})

await clip(browser, '04-regua-delta-f-e-sistema', async (page, start) => {
  await openRadio(page)
  await page.locator('[data-lab-opener]').click()
  const l = lab(page)
  await l.waitFor()
  await wait(1200)
  start()
  await l.getByRole('button', { name: '2 · FFT' }).click()
  await page.locator('.lab-stage').scrollIntoViewIfNeeded()
  await wait(2500)
  await l.getByRole('button', { name: 'Régua Δf' }).click()
  await wait(3500)
  await l.getByRole('button', { name: 'Sistema' }).click()
  await wait(3500)
  await page.locator('.lab-stage canvas').click({ position: { x: 560, y: 220 } })
  await wait(2500)
})

await clip(browser, '05-ondas-ate-o-carro', async (page, start) => {
  await page.goto(BASE)
  await page.getByRole('button', { name: 'Cena: ondas até o carro' }).click()
  await wait(1500)
  start()
  await wait(14000)
})

await browser.close()
