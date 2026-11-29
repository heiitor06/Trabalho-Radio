import { expect, test } from '@playwright/test'
import { lab, openLab, watchErrors } from './helpers'

// Rodado no projeto "celular" (Pixel 7, toque).
test('celular: laboratório abre no Técnico, sem rolagem lateral, e o 3D funciona', async ({ page }) => {
  const errors = watchErrors(page)
  await openLab(page)
  const l = lab(page)
  await expect(l.getByRole('radio', { name: 'Técnico' })).toHaveAttribute('aria-checked', 'true')
  const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(await noSideScroll()).toBe(true)
  await l.getByRole('radio', { name: 'Apresentação' }).click()
  await expect(l.locator('.lab-stage canvas')).toBeVisible()
  await l.getByRole('button', { name: 'Sistema' }).click()
  await expect(l.getByRole('button', { name: 'Voltar aos gráficos' })).toBeVisible()
  expect(await noSideScroll()).toBe(true)
  expect(errors).toEqual([])
})
