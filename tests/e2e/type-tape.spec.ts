import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/** S721 (#549), Marie : « ipa » ne trouvait qu'un nom ; le filtre en annonce des centaines. */
test('« ipa » propose le filtre par type, qui le choisit et vide la recherche', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('ipa')
  await page.getByRole('button', { name: 'Filtrer par type : IPA' }).click()
  await expect(page.getByTestId('recherche')).toHaveValue('')
  // Le bouton disparaît : le focus va au compte, comme après le département.
  await expect(page.getByTestId('compte')).toBeFocused()
  await ouvrirFiltres(page)
  await expect(page.getByTestId('type')).toHaveValue('ipa')
  await expect(page.getByTestId('type-actif')).toBeVisible()
})

test('S763 : « sans alcool » propose son filtre', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('sans alcool')
  await page.getByRole('button', { name: 'Filtrer par type : Sans alcool' }).click()
  await ouvrirFiltres(page)
  await expect(page.getByTestId('type')).toHaveValue('sans-alcool')
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('S763 : « wheat beer » propose le filtre, dans ses mots', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await page.getByTestId('recherche').fill('wheat beer')
    await expect(page.getByRole('button', { name: 'Filter by type: Wheat beer' })).toBeVisible()
  })
})

test('un nom de brasserie ne propose aucun filtre', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('ninkasi')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /^Filtrer par type/ })).toHaveCount(0)
})

test('le nom d’une commune n’est pas un style : « Les Rousses » ne propose pas l’ambrée', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('Les Rousses')
  await expect(page.getByTestId('compte')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Filtrer par type/ })).toHaveCount(0)
})

test.describe('sans point de départ', () => {
  test.use({ depart: 'aucun' })
  test('le filtre n’est pas proposé : il ramenait à l’accueil, posé sans se voir', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await page.getByTestId('recherche').fill('ipa')
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await expect(page.getByRole('button', { name: /^Filtrer par type/ })).toHaveCount(0)
  })
})
