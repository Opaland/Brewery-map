import { expect, test } from './position'
import { sansTuiles, versLeCarnet } from './reseau'

/** S819 (#666, Samir) : « Ma tournée » dit quelle étape a un arrêt à 500 m. */
test('CA3, CA4 : les étapes avec arrêt sont nommées, le fichier demandé au carnet seulement', async ({ page }) => {
  await sansTuiles(page)
  const demandes: string[] = []
  page.on('request', (r) => {
    if (/\/ArretProche-/.test(r.url())) demandes.push(r.url())
  })
  await page.goto('/')
  // Deux brasseries de Lyon et alentour ; Georges a un arrêt dans l'export.
  for (const nom of ['Brasserie Georges', 'Ninkasi']) {
    await page.getByTestId('recherche').fill(nom)
    const ligne = page.locator('button.ligne').filter({ hasText: nom }).first()
    await ligne.click()
    await page.getByTestId('bouton-favori').click()
    await ligne.click()
  }
  // Les fiches ouvertes ont demandé le morceau : la page repart, favoris gardés.
  await page.reload()
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
  await page.waitForLoadState('networkidle')
  demandes.length = 0
  await versLeCarnet(page)
  const bloc = page.getByTestId('tournee-arrets')
  await expect(bloc).toBeVisible()
  await expect(bloc.locator('li[data-etape="Brasserie Georges"]')).toContainText('à environ')
  await expect(bloc).toContainText('Une étape absente de cette liste peut quand même en avoir un')
  await expect(bloc).toContainText('Licence Ouverte 2.0')
})

test('CA4 : sans tournée, le fichier des arrêts n’est pas demandé', async ({ page }) => {
  await sansTuiles(page)
  const demandes: string[] = []
  page.on('request', (r) => {
    if (/\/ArretProche-/.test(r.url())) demandes.push(r.url())
  })
  await page.goto('/')
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
  await versLeCarnet(page)
  await page.waitForLoadState('networkidle')
  expect(demandes).toEqual([])
})
