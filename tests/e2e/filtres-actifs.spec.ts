import { expect, test } from './position'
import { sansTuiles, ouvrirFiltres } from './reseau'

/**
 * S393 (#335, audit du 02/12, constat 8) : les filtres actifs se nomment, et
 * « Tout afficher » les lève sans toucher au carnet ni à la distance.
 */

const nombre = async (page: import('@playwright/test').Page) => page.locator('button.ligne').count()

test('S393 : sans filtre actif, pas de « Tout afficher »', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('tout-afficher')).toHaveCount(0)
})

test('S393 : « Tout afficher » lève les filtres, garde le favori et la distance', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  // Un favori, pour vérifier que le carnet n'est pas touché.
  const nom = await page.locator('button.ligne').nth(1).getAttribute('data-nom')
  await page.locator('button.ligne').nth(1).click()
  await page.getByTestId('bouton-favori').click()
  await expect(page.getByTestId('bouton-favori')).toHaveText(/^★ Retirer de mes favoris /)
  // Une distance choisie, qui doit rester.
  const rayon = page.getByTestId('rayon')
  await rayon.fill((await rayon.getAttribute('max')) ?? '')
  const distance = await rayon.inputValue()
  await expect.poll(() => nombre(page)).toBeGreaterThan(1)
  const total = await nombre(page)

  await ouvrirFiltres(page)
  await page.getByTestId('categorie-1').uncheck()
  await page.getByTestId('favoris-seulement').check()
  const resume = page.getByTestId('plus-de-filtres-resume')
  await expect(resume).toContainText('2 filtres actifs : ce qu’on peut y faire (4 sur 5), seulement mes favoris')

  const bouton = page.getByTestId('tout-afficher')
  await expect(bouton).toBeVisible()
  await bouton.click()
  await expect.poll(() => nombre(page)).toBe(total)
  await expect(resume).toHaveText('Plus de filtres et mes favoris · 1 favori')
  await expect(page.getByTestId('tout-afficher')).toHaveCount(0)
  // Le carnet et la distance n'ont pas bougé.
  await expect(page.locator(`button.ligne[data-nom="${nom ?? ''}"]`).getByTestId('marque-favori')).toHaveCount(1)
  await expect(rayon).toHaveValue(distance)
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US' })
  test('S393 : « Show everything »', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await ouvrirFiltres(page)
    await page.getByTestId('categorie-1').uncheck()
    await expect(page.getByTestId('plus-de-filtres-resume')).toContainText(
      '1 active filter: what you can do there (4 of 5)',
    )
    await expect(page.getByTestId('tout-afficher')).toHaveText('Show everything')
  })
})
