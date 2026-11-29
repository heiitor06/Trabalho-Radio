import { expect, test } from '@playwright/test'
import { lab, openLab, openRadio, watchErrors } from './helpers'

test.describe('laboratório', () => {
  test('Comparar: as leituras das três saídas batem com os filtros', async ({ page }) => {
    const errors = watchErrors(page)
    await openLab(page)
    const l = lab(page)
    await l.getByRole('button', { name: 'Comparar AM e FM neste instante' }).click()
    // Antes de revelar, a fórmula mostra só os limites das faixas (sem a resposta).
    await expect(l.locator('.fx-card')).toContainText('5 a 11')
    await expect(l.locator('.fx-card')).not.toContainText('Y_{')
    await l.getByRole('button', { name: 'Revelar as duas saídas' }).click()
    const rows = l.locator('.lab-hud-row')
    await expect(rows).toHaveCount(3)
    const [entrada, am, fm] = await rows.allTextContents()
    expect(entrada).toContain('16.008 Hz')
    expect(am).toContain('< −72 dBFS')
    // A saída FM conserva o mesmo valor da entrada nesse instante.
    const valor = (t: string) => t.split('·').at(-1)?.trim()
    expect(valor(fm)).toBe(valor(entrada))
    await expect(l.locator('.fx-card')).toContainText('= 0')
    await expect(l.locator('.fx-card')).toContainText('= 1')
    expect(errors).toEqual([])
  })

  test('transição por partículas pode ser pulada e repetida', async ({ page }) => {
    await openLab(page)
    const l = lab(page)
    await l.getByRole('button', { name: '2 · FFT' }).click()
    const skip = l.getByRole('button', { name: 'Pular animação' })
    await expect(skip).toBeVisible()
    await skip.click()
    await expect(skip).toBeHidden()
    await l.getByRole('button', { name: 'Repetir transição' }).click()
    await expect(l.getByRole('button', { name: 'Pular animação' })).toBeVisible()
  })

  test('modo Técnico mostra os gráficos planos', async ({ page }) => {
    await openLab(page)
    const l = lab(page)
    await l.getByRole('radio', { name: 'Técnico' }).click()
    await expect(l.locator('.plot-figure canvas').first()).toBeVisible()
    await expect(l.locator('.lab-stage')).toHaveCount(0)
  })

  test('ferramentas do palco: vista frontal, régua Δf e sistema', async ({ page }) => {
    const errors = watchErrors(page)
    await openLab(page)
    const l = lab(page)
    await l.getByRole('button', { name: '2 · FFT' }).click()
    await l.getByRole('button', { name: 'Pular animação' }).click()
    for (const name of ['Vista frontal', 'Régua Δf']) {
      const b = l.getByRole('button', { name })
      await b.click()
      await expect(b).toHaveAttribute('aria-pressed', 'true')
    }
    await l.getByRole('button', { name: 'Sistema' }).click()
    await expect(l.getByRole('button', { name: 'Voltar aos gráficos' })).toBeVisible()
    await l.getByRole('button', { name: 'Voltar aos gráficos' }).click()
    expect(errors).toEqual([])
  })

  test('ouvir e pausar a estação dentro do laboratório', async ({ page }) => {
    await openLab(page)
    const l = lab(page)
    await l.getByRole('button', { name: 'Ouvir estação' }).click()
    await expect(l.getByRole('button', { name: 'Pausar áudio' })).toBeVisible()
    await expect(l.getByText('● Ao vivo')).toBeVisible()
    await l.getByRole('button', { name: 'Pausar áudio' }).click()
    await expect(l.getByText('Em pausa')).toBeVisible()
  })

  test('com movimento reduzido, o laboratório abre sem o túnel', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const opener = await openRadio(page)
    await opener.click()
    await expect(page.locator('.tunnel')).toHaveCount(0)
    await expect(lab(page)).toBeVisible()
  })
})

test('cena das ondas abre pela cabine e fecha com Esc', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Cena: ondas até o carro' }).click()
  const scene = page.getByRole('dialog', { name: /Ondas chegando ao carro/ })
  await expect(scene).toBeVisible()
  await expect(scene.getByText('Ilustração didática, fora de escala', { exact: false })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(scene).toHaveCount(0)
  expect(errors).toEqual([])
})
