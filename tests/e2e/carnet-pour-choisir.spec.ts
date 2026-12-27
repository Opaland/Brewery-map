import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { attendreSuite, sansTuiles, versLeCarnet } from './reseau'

/**
 * S502 (#523) — « Mon carnet » aide à choisir où retourner : l'état du
 * moment, la distance depuis le départ choisi, la plus proche en premier.
 */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  // Samedi 17/10, 17 h à Paris : Caribrew accueille.
  await page.clock.setFixedTime(new Date('2026-10-17T15:00:00Z'))
})

/** Garde ces favoris comme l'application les garde, puis ouvre le carnet. */
async function carnetAvec(page: Page, noms: readonly string[]): Promise<void> {
  await page.goto('/')
  await attendreSuite(page)
  for (const nom of noms) {
    await page.getByTestId('recherche').fill(nom)
    await page.locator(`button.ligne[data-nom="${nom}"]`).click()
    await page.getByTestId('bouton-favori').click()
  }
  await page.getByTestId('recherche').fill('')
}
const nomsDuCarnet = (page: Page) => page.getByTestId('carnet-entree').locator('h3').allTextContents()

test('CA1 : l’entrée dit l’état du moment, avec les mots de la liste', async ({ page }) => {
  await carnetAvec(page, ['Caribrew'])
  const ligne = page.locator('button.ligne[data-nom="Caribrew"]')
  const dit = (await ligne.getByTestId('ligne-ouvert').innerText()).trim()
  expect(dit).toContain('Ouvert')
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-etat')).toHaveText(dit)
})

test('CA2 : avec un départ, la plus proche d’abord, chacune avec sa distance', async ({ page }) => {
  await carnetAvec(page, ['Caribrew', 'Ninkasi Brignais'])
  await versLeCarnet(page)
  expect(await nomsDuCarnet(page)).toEqual(['Ninkasi Brignais', 'Caribrew'])
  await expect(page.getByTestId('carnet-distance')).toHaveText(['moins de 1 km', '≈ 5 km'])
  await expect(page.getByTestId('carnet-resume')).toHaveText('2 brasseries · 2 favorites · la plus proche d’abord, depuis Brignais (69)')
})

test.describe('sans départ choisi', () => {
  test.use({ depart: 'aucun' })
  test('CA3 : par nom, sans aucune distance', async ({ page }) => {
    await carnetAvec(page, ['Ninkasi Brignais', 'Caribrew'])
    // Le carnet est replié sous « Par où commencer ? » (S488).
    await page.getByTestId('accueil-carnet').locator('summary').first().click()
    expect(await nomsDuCarnet(page)).toEqual(['Caribrew', 'Ninkasi Brignais'])
    await expect(page.getByTestId('carnet-distance')).toHaveCount(0)
    await expect(page.getByTestId('carnet-resume')).toHaveText('2 brasseries · 2 favorites · par ordre alphabétique')
  })
})

test('CA5 : « Voir la fiche » à côté du nom à 390 px, dessous à 320 px et 200 % ; rien ne déborde', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await carnetAvec(page, ['Ninkasi Brignais'])
  await versLeCarnet(page)
  const nom = page.getByTestId('carnet-entree').locator('h3')
  const bouton = page.getByTestId('carnet-voir')
  const places = async () => {
    const [a, b] = [await nom.boundingBox(), await bouton.boundingBox()]
    if (a === null || b === null) throw new Error('nom ou bouton sans place à l’écran')
    return { cote: b.y < a.y + a.height && b.x >= a.x + a.width - 1, dessous: b.y >= a.y + a.height, hauteur: b.height }
  }
  expect(await places()).toMatchObject({ cote: true, dessous: false })
  expect((await places()).hauteur).toBeGreaterThanOrEqual(44)

  await page.setViewportSize({ width: 320, height: 640 })
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await expect.poll(async () => (await places()).dessous).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})
