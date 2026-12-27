import { expect, test } from './position'
import { attendreSuite, ouvrirFiltres, ouvrirGardes, sansTuiles, versLaCarte, versLaListe, versLeCarnet } from './reseau'

/** S563 (#525) : les défauts bas des revues de la barre du bas (S495). */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await attendreSuite(page)
})

test('CA1 : un double toucher sur « Effacer favoris… » n’efface rien ; « Annuler » a le focus et le rend', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await versLeCarnet(page)
  await ouvrirGardes(page)
  const effacer = page.getByTestId('tout-effacer')
  await effacer.scrollIntoViewIfNeeded()
  const b = await effacer.boundingBox()
  if (b === null) throw new Error('bouton absent')
  // Partout sur le bouton, d'un bord à l'autre.
  for (const part of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const [x, y] = [b.x + b.width * part, b.y + b.height / 2]
    await page.mouse.click(x, y)
    await expect(page.getByText('Sans sauvegarde, rien ne pourra être retrouvé.')).toBeVisible()
    await expect(page.getByTestId('annuler-effacer')).toBeFocused()
    await page.mouse.click(x, y)
    await expect(page.getByTestId('carnet-entree')).toHaveCount(1)
    // Le second toucher tombe sur la phrase, ou sur « Annuler ».
    if ((await page.getByTestId('annuler-effacer').count()) > 0) await page.getByTestId('annuler-effacer').press('Enter')
    await expect(effacer).toBeFocused()
  }
})

test('CA2 : « ajoutée à vos favoris » ne suit pas sur un autre écran et ne revient pas ; « effacés » reste', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await expect(page.getByTestId('annonce')).toContainText('ajoutée à vos favoris')
  await versLaCarte(page)
  await expect(page.getByTestId('annonce')).toHaveCount(0)
  await versLaListe(page)
  await expect(page.getByTestId('compte')).toBeVisible()
  await expect(page.getByTestId('annonce')).toHaveCount(0)
  await versLeCarnet(page)
  await ouvrirGardes(page)
  await page.getByTestId('tout-effacer').click()
  await page.getByTestId('confirmer-effacer').click()
  await expect(page.getByTestId('annonce')).toContainText('effacés de cet appareil')
})

test('CA3 : sur la carte, le compte nomme les filtres qu’il ne disait pas', async ({ page }) => {
  await versLaCarte(page)
  await expect(page.getByTestId('compte-filtres')).toHaveCount(0)
  await versLaListe(page)
  await ouvrirFiltres(page)
  await page.getByTestId('categorie-0').click()
  await expect(page.getByTestId('compte-filtres')).toHaveCount(0)
  await versLaCarte(page)
  await expect(page.getByTestId('compte-filtres')).toHaveText(/· filtres : ce qu’on peut y faire \(\d sur \d\)$/)
})

test('CA4 : à 320 px, l’aperçu montre tous ses boutons sans défiler, « Fermer » à côté du nom', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.getByTestId('recherche').fill('Ninkasi Brignais')
  await versLaCarte(page)
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
  const apercu = page.getByTestId('apercu-carte')
  await expect(page.getByTestId('apercu-etat')).toHaveText(/\S/)
  expect(await apercu.evaluate((a) => a.scrollHeight <= a.clientHeight)).toBe(true)
  const [cadre, fermer, nom] = await Promise.all([apercu.boundingBox(), page.getByTestId('apercu-fermer').boundingBox(), page.locator('#apercu-titre').boundingBox()])
  if (cadre === null || fermer === null || nom === null) throw new Error('aperçu absent')
  expect(fermer.y).toBeGreaterThanOrEqual(cadre.y)
  expect(fermer.height).toBeGreaterThanOrEqual(44)
  expect(fermer.y).toBeLessThan(nom.y + nom.height)
  // Le nom ne passe pas sous le bouton.
  const finDuNom = await page.locator('#apercu-titre').evaluate((h) => {
    const plage = document.createRange()
    plage.selectNodeContents(h)
    return plage.getBoundingClientRect().right
  })
  expect(finDuNom).toBeLessThanOrEqual(fermer.x)
  await page.getByTestId('apercu-fermer').click()
  await expect(apercu).toHaveCount(0)
})

test('CA5 : à 200 % de texte, les icônes de la barre restent sur une ligne', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  const hauts = await page.locator('.barre-ecrans button svg').evaluateAll((l) => l.map((s) => Math.round(s.getBoundingClientRect().top)))
  expect(hauts).toHaveLength(3)
  expect(new Set(hauts).size).toBe(1)
  // La mesure n'a de sens que si un libellé passe bien sur deux lignes.
  const contenus = await page.locator('.barre-ecrans button').evaluateAll((l) => l.map((b) => {
    const plage = document.createRange()
    plage.selectNodeContents(b)
    return Math.round(plage.getBoundingClientRect().height)
  }))
  expect(new Set(contenus).size).toBeGreaterThan(1)
})

test('CA6 : le titre de l’onglet nomme l’écran', async ({ page }) => {
  await expect(page).toHaveTitle('Mousse de Poche — brasseries artisanales')
  await versLaCarte(page)
  await expect(page).toHaveTitle('Carte · Mousse de Poche')
  await versLeCarnet(page)
  await expect(page).toHaveTitle('Mon carnet · Mousse de Poche')
  await versLaListe(page)
  await expect(page).toHaveTitle('Mousse de Poche — brasseries artisanales')
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page).toHaveTitle('Mousse de Poche — brasseries artisanales')
})
