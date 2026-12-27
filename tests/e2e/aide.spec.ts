import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { attendreSuite, ouvrirFiltres, sansTuiles } from './reseau'

/** S640 (#345) : une aide en un seul endroit, ouverte depuis l'en-tête ou depuis la question qu'on se pose. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await attendreSuite(page)
})

/** L'entrée dépliée et focalisée, vue dans la fenêtre. */
const entree = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement
    const d = a?.parentElement
    const r = a?.getBoundingClientRect()
    return d instanceof HTMLDetailsElement && d.open && r !== undefined && r.top >= 0 && r.bottom <= window.innerHeight
      ? d.dataset.sujet
      : undefined
  })

for (const largeur of [320, 360, 390, 412, 1280]) {
  test(`CA1 : à ${String(largeur)} px, « Aide » ouvre six entrées repliées ; l’en-tête ne grandit pas`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 740 })
    const bouton = page.getByTestId('ouvrir-aide')
    const r = await bouton.boundingBox()
    expect(r?.height).toBeGreaterThanOrEqual(44)
    // Une rangée dès 390 px. Plus étroit, « Installer » passe dessous, comme avant l'aide (96 px).
    const hauteur = await page.locator('.entete').evaluate((e) => e.getBoundingClientRect().height)
    expect(hauteur).toBeLessThanOrEqual(largeur < 390 ? 96 : 80)
    await bouton.click()
    const aide = page.getByRole('dialog', { name: 'Aide' })
    await expect(aide.locator('details')).toHaveCount(6)
    await expect(aide.locator('details[open]')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
  })
}

test('CA2 : chaque question ouvre son entrée, dépliée, le focus dessus', async ({ page }) => {
  await page.getByTestId('voir-vie-privee').click()
  await expect.poll(() => entree(page)).toBe('vie-privee')
  await page.getByTestId('fermer-aide').click()
  await ouvrirFiltres(page)
  await page.getByTestId('voir-categories').click()
  await expect.poll(() => entree(page)).toBe('categories')
  await expect(page.getByTestId('aide-categories').locator('dt')).toHaveCount(5)
  await page.getByTestId('fermer-aide').click()
  await page.locator('button.ligne').first().click()
  await page.getByTestId('voir-confiance').click()
  await expect.poll(() => entree(page)).toBe('confiance')
  await page.getByTestId('fermer-aide').click()
  await page.getByTestId('voir-corriger').click()
  await expect.poll(() => entree(page)).toBe('corriger')
})

const FERMETURES: Record<string, (page: Page) => Promise<void>> = {
  'Échap': (page) => page.keyboard.press('Escape'),
  '« Fermer »': (page) => page.getByTestId('fermer-aide').click(),
  'un toucher à côté': (page) => page.mouse.click(2, 2),
}
for (const [nom, fermer] of Object.entries(FERMETURES)) {
  test(`CA3 : ${nom} referme l’aide seule, et le focus revient à la question`, async ({ page }) => {
    await page.locator('button.ligne').first().click()
    const question = page.getByTestId('voir-confiance')
    await question.scrollIntoViewIfNeeded()
    const avant = await page.evaluate(() => window.scrollY)
    await question.click()
    await expect(page.getByTestId('aide')).toBeVisible()
    await fermer(page)
    await expect(page.getByTestId('aide')).toHaveCount(0)
    await expect(question).toBeFocused()
    await expect(page.getByTestId('fiche')).toBeVisible()
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - avant)).toBeLessThan(2)
  })
}

test('CA3 : rouvrir la même entrée après l’avoir fermée marche encore', async ({ page }) => {
  for (let i = 0; i < 2; i++) {
    await page.getByTestId('voir-vie-privee').click()
    await expect(page.getByTestId('confidentialite')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('aide')).toHaveCount(0)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test(`l’aide entière, dépliée, sans défaut d’accessibilité (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.getByTestId('ouvrir-aide').click()
    await page.getByTestId('aide').locator('details').evaluateAll((l) => {
      for (const d of l) (d as HTMLDetailsElement).open = true
    })
    const { violations } = await new AxeBuilder({ page }).include('[data-testid="aide"]').analyze()
    expect(violations.map((v) => v.id)).toEqual([])
  })
}
