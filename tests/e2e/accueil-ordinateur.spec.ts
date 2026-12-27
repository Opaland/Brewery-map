import { expect, test } from './position'
import { sansTuiles } from './reseau'

/** S643 (#536) : à côté de « Par où commencer ? », ce qu'on va trouver. */
test.use({ depart: 'aucun', viewport: { width: 1280, height: 800 } })
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
})

test('CA1, CA2, CA5 : les nombres, à droite des choix, et leur somme juste ; un départ les remplace', async ({ page }) => {
  const encart = page.getByTestId('accueil-apercu')
  await expect(encart).toBeVisible()
  const titre = ((await encart.getByRole('heading').textContent()) ?? '').replace(/(\d)\s(\d)/, '$1$2')
  const [, total, departements] = /^(\d+) brasseries artisanales, dans (\d+) départements$/.exec(titre) ?? []
  const parCategorie = (await encart.locator('li strong').allTextContents()).map(Number)
  expect(parCategorie).toHaveLength(5)
  expect(parCategorie.reduce((a, b) => a + b, 0)).toBe(Number(total))
  // Le même nombre de départements que dans le menu, à côté (« Choisir… » en moins).
  expect(await page.getByTestId('departement').locator('option:not([value=""])').count()).toBe(Number(departements))
  const [choix, boite] = await Promise.all([page.getByTestId('depart').boundingBox(), encart.boundingBox()])
  if (choix === null || boite === null) throw new Error('boîte absente')
  expect(boite.x).toBeGreaterThanOrEqual(choix.x + choix.width)
  expect(boite.y + boite.height).toBeLessThanOrEqual(800)
  await page.getByTestId('partir-de-brignais').click()
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(encart).toHaveCount(0)
})

test('CA3 : « Comment les fiches sont vérifiées » ouvre l’aide à cette entrée', async ({ page }) => {
  await page.getByTestId('apercu-aide').click()
  await expect(page.getByTestId('aide').getByText('Une phrase dit ce que vaut la source', { exact: false })).toBeVisible()
})

test('CA4 : ni sur téléphone, ni à 1000 px, ni à 200 % de texte', async ({ page }) => {
  const encart = page.getByTestId('accueil-apercu')
  await expect(encart).toBeVisible()
  for (const width of [390, 1000]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(encart).toBeHidden()
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(encart).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await expect(encart).toBeHidden()
})
