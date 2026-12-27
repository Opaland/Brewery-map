import { expect, test } from './position'
import { attendreSuite, ouvrirFiltres, ouvrirGardes, sansTuiles, versLaCarte, versLaListe, versLeCarnet } from './reseau'

/** S563 (#525) : les défauts bas des revues de la barre du bas (S495). */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await attendreSuite(page)
})

for (const [largeur, hauteur] of [[320, 568], [412, 839]] as const) {
  test(`CA1 : à ${String(largeur)} px, un double toucher au doigt sur « Effacer favoris… » n’efface rien ; les deux réponses se voient`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'un toucher au doigt, avec son rayon, ne se simule que par CDP ; le délai avant « Oui » est vérifié partout, plus bas')
    test.setTimeout(60_000)
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.locator('button.ligne').first().click()
    await page.getByTestId('bouton-favori').click()
    await versLeCarnet(page)
    await ouvrirGardes(page)
    const effacer = page.getByTestId('tout-effacer')
    const cdp = await page.context().newCDPSession(page)
    // Un doigt de 20 px de rayon : le navigateur recale le toucher sur le bouton proche.
    const toucher = async (x: number, y: number) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, radiusX: 20, radiusY: 20 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    for (const part of [0.1, 0.5, 0.9])
      for (const haut of [0.15, 0.85]) {
        await page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight)
        })
        const b = await effacer.boundingBox()
        if (b === null) throw new Error('bouton absent')
        const [x, y] = [b.x + b.width * part, b.y + b.height * haut]
        await toucher(x, y)
        await expect(page.getByTestId('confirmer-effacer')).toBeVisible()
        await toucher(x, y)
        // Le second toucher a rendu la question, ou l'a laissée : jamais effacé.
        await expect(page.getByTestId('carnet-entree')).toHaveCount(1)
        if ((await page.getByTestId('annuler-effacer').count()) > 0) {
          const barre = (await page.getByTestId('barre-ecrans').boundingBox())?.y ?? 0
          const oui = await page.getByTestId('confirmer-effacer').boundingBox()
          expect((oui?.y ?? 0) + (oui?.height ?? 0)).toBeLessThanOrEqual(barre)
          await page.getByTestId('annuler-effacer').press('Enter')
        }
        await expect(effacer).toBeFocused()
      }
  })
}

test('CA1 : « Oui, tout effacer » attend un instant ; quitter l’écran retire la question', async ({ page }) => {
  await versLeCarnet(page)
  await ouvrirGardes(page)
  // Les deux gestes dans la même tâche : aucun délai de test entre eux.
  const desactive = await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid=tout-effacer]')?.click()
    return document.querySelector<HTMLButtonElement>('[data-testid=confirmer-effacer]')?.disabled
  })
  expect(desactive).toBe(true)
  await expect(page.getByTestId('annuler-effacer')).toBeFocused()
  await expect(page.getByTestId('confirmer-effacer')).toBeEnabled()
  await versLaCarte(page)
  await versLeCarnet(page)
  await expect(page.getByTestId('tout-effacer')).toBeVisible()
  await expect(page.getByTestId('confirmer-effacer')).toHaveCount(0)
})

test.describe('sans départ choisi', () => {
  test.use({ depart: 'aucun' })
  test('CA1 : tout effacer depuis l’accueil rend le focus au bloc du départ', async ({ page }) => {
    await page.getByTestId('accueil-carnet').locator('summary').first().click()
    await ouvrirGardes(page)
    await page.getByTestId('tout-effacer').click()
    await page.getByTestId('confirmer-effacer').click()
    await expect(page.getByTestId('annonce')).toContainText('effacés de cet appareil')
    await expect(page.getByTestId('depart')).toBeFocused()
  })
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
  await expect(page.getByTestId('compte-filtres')).toHaveText(/· Filtres : ce qu’on peut y faire \(\d sur \d\)$/)
})

for (const nom of ['Ninkasi Brignais', 'BIM Brasserie Indépendante Montbrisonnaise']) {
  test(`CA4 : à 320 px, l’aperçu de « ${nom} » tient ses trois boutons sur une ligne, sans défiler ni déborder`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.getByTestId('recherche').fill(nom)
    await versLaCarte(page)
    await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
    const apercu = page.getByTestId('apercu-carte')
    await expect(page.locator('#apercu-titre')).toHaveText(nom)
    const hauts = await apercu.locator('.depart-actions button').evaluateAll((l) => l.map((b) => Math.round(b.getBoundingClientRect().top)))
    expect(hauts).toHaveLength(3)
    expect(new Set(hauts).size).toBe(1)
    expect(await apercu.evaluate((a) => [a.scrollHeight <= a.clientHeight, a.scrollWidth <= a.clientWidth])).toEqual([true, true])
    // À 200 % de texte, un nom long se coupe plutôt que de sortir du cadre.
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
    await expect.poll(() => apercu.evaluate((a) => a.scrollWidth <= a.clientWidth)).toBe(true)
  })
}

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
  // Une fiche ouverte depuis le carnet : son nom (S644, #525).
  const ligne = page.locator('button.ligne').first()
  const nom = (await ligne.getAttribute('data-nom')) ?? ''
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  await versLeCarnet(page)
  await page.getByRole('button', { name: `Voir la fiche de ${nom}` }).click()
  await expect(page).toHaveTitle(`${nom} · Mousse de Poche`)
  await page.getByTestId('revenir-carnet').click()
  await expect(page).toHaveTitle('Mon carnet · Mousse de Poche')
  await versLaListe(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page).toHaveTitle('Mousse de Poche — brasseries artisanales')
})
