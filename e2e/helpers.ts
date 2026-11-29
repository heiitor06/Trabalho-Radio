import { expect, type Page } from '@playwright/test'

/** Guarda erros do console e exceções da página durante o teste. */
export function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })
  return errors
}

/** Cabine → central → Rádio → FM, com as estações já preparadas. */
export async function openRadio(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir central multimídia' }).click()
  // Há dois botões "Rádio" (ícone da barra e bloco da tela inicial); os dois abrem o rádio.
  await page.locator('.central').getByRole('button', { name: 'Rádio', exact: true }).first().click()
  await page.locator('.central').getByRole('button', { name: /FM · 16 kHz/ }).click()
  const opener = page.locator('[data-lab-opener]')
  await expect(opener).toBeEnabled({ timeout: 45_000 })
  return opener
}

/** Abre o laboratório (passando pelo túnel, se houver) e espera o diálogo. */
export async function openLab(page: Page) {
  const opener = await openRadio(page)
  await opener.click()
  await expect(page.getByRole('dialog', { name: 'Laboratório de Fourier' })).toBeVisible()
}

export const lab = (page: Page) => page.getByRole('dialog', { name: 'Laboratório de Fourier' })
