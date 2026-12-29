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
  await expect(page.getByTestId('bouton-favori')).toHaveText(/^Favori : retirer /)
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
  await expect(resume).toContainText('2 filtres actifs : sans « Acheter et consommer sur place », seulement mes favoris')

  const bouton = page.getByTestId('tout-afficher')
  await expect(bouton).toBeVisible()
  await bouton.click()
  await expect.poll(() => nombre(page)).toBe(total)
  // S737 (CA5) : le geste dit ce qu'il a épargné, et le geste suivant efface la phrase.
  const annonce = page.getByTestId('annonce')
  await expect(annonce).toHaveText('Filtres levés : vos favoris, visites et notes sont gardés.')
  await expect(resume).toHaveText('Plus de filtres et mes favoris · 1 favori')
  await expect(page.getByTestId('tout-afficher')).toHaveCount(0)
  // Le carnet et la distance n'ont pas bougé.
  await expect(page.locator(`button.ligne[data-nom="${nom ?? ''}"]`).getByTestId('marque-favori')).toHaveCount(1)
  await expect(rayon).toHaveValue(distance)
  await rayon.fill(String(Number(distance) - 5))
  await expect(annonce).toHaveCount(0)
  // Revenir aux mêmes critères ne la fait pas reparaître : rien n'a été levé.
  await rayon.fill(distance)
  await expect.poll(() => nombre(page)).toBe(total)
  await expect(annonce).toHaveCount(0)
})

test('S737 (CA4) : aucun favori ne correspond sous d’autres filtres, le compte le dit', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await ouvrirFiltres(page)
  await page.getByTestId('favoris-seulement').check()
  const compte = page.getByTestId('compte')
  for (const c of [1, 2, 3, 4, 0]) await page.getByTestId(`categorie-${String(c)}`).uncheck()
  // Aucune case : la cause est connue, et dite comme avant.
  await expect(compte).toContainText('Aucune catégorie n’est cochée')
  // Une seule case, qui n'est pas celle du favori.
  await page.getByTestId('categorie-3').check()
  await expect(compte).toContainText(
    'Aucun de vos favoris ne correspond, et d’autres filtres jouent aussi. Levez-les, ou décochez « Afficher seulement mes favoris ».',
  )
  await expect(compte).not.toContainText('toutes les brasseries')
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('S393 : « Show everything »', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await ouvrirFiltres(page)
    await page.getByTestId('categorie-1').uncheck()
    await expect(page.getByTestId('plus-de-filtres-resume')).toContainText(
      '1 active filter: without “Buy and drink on site”',
    )
    await expect(page.getByTestId('tout-afficher')).toHaveText('Show everything')
  })
})

test('S393 : chaque filtre est levé, le focus va au compte, et le rechargement le garde levé', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  // Une visite, pour que « pas encore visitées » et « mon carnet » aient un sens.
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-visite').click()
  await ouvrirFiltres(page)
  const departement = page.getByTestId('departement')
  await departement.selectOption({ index: 1 })
  await page.getByTestId('categorie-1').uncheck()
  const type = page.getByTestId('type')
  if ((await type.count()) > 0) await type.selectOption({ index: 1 })
  await page.getByTestId('moment-sam').check()
  await page.getByTestId('favoris-seulement').check()
  await page.getByTestId('pas-visitees').check()
  await page.getByTestId('carnet-seulement').check()
  const osm = page.getByTestId('avec-osm')
  if ((await osm.count()) > 0 && (await osm.isChecked())) await osm.uncheck()
  const resume = page.getByTestId('plus-de-filtres-resume')
  await expect(resume).toContainText(/\d filtres actifs : .* et \d autres/)

  await page.getByTestId('tout-afficher').click()
  await expect(page.getByTestId('compte')).toBeFocused()
  await expect(resume).toHaveText('Plus de filtres et mes favoris')
  await expect(page.getByTestId('tout-afficher')).toHaveCount(0)

  await page.reload()
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('plus-de-filtres-resume')).toHaveText('Plus de filtres et mes favoris')
  await expect(page.getByTestId('tout-afficher')).toHaveCount(0)
})
