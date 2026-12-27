import type { Locator } from '@playwright/test'
import { expect, test } from './position'
import { attendreGarde, lireGarde } from './garde'
import { attendreSuite, sansTuiles, versLaCarte, versLaListe, toucherDepart } from './reseau'

/**
 * S488 (choix de Cédric du 26/12 : « « Par où commencer ? » seul ») : sans
 * départ choisi, ni liste, ni carte, ni compte ; et dès qu'on cherche sans
 * départ, aucune distance.
 */
test.use({ depart: 'aucun' })

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

/** Le point au centre de l'élément est-il peint par lui (§1bis) ? */
const peint = (cible: Locator) =>
  cible.evaluate((el) => {
    el.scrollIntoView({ block: 'center' })
    const r = el.getBoundingClientRect()
    const vu = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return vu !== null && (el === vu || el.contains(vu))
  })

test('première visite : « Par où commencer ? » seul, sans liste, carte ni compte (CA4)', async ({ page }) => {
  const demandes: string[] = []
  page.on('request', (r) => demandes.push(r.url()))
  await page.goto('/')
  await attendreSuite(page)
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Par où commencer ?')
  for (const id of ['autour-de-moi', 'commune-depart', 'departement', 'recherche', 'partir-de-brignais']) {
    await expect.poll(() => peint(page.getByTestId(id)), id).toBe(true)
  }
  await expect(page.getByTestId('partir-de-brignais')).toHaveText('Partir de Brignais (69)')
  for (const id of ['liste', 'carte', 'carte-en-attente', 'compte', 'plus-de-filtres', 'rayon', 'barre-ecrans', 'changer-depart', 'autre-depart']) {
    await expect(page.getByTestId(id), id).toHaveCount(0)
  }
  await expect(page.locator('button.ligne')).toHaveCount(0)
  // Rien ne nomme Brignais comme un départ, ni ne compte une distance.
  await expect(page.locator('main')).not.toContainText('départ par défaut')
  await expect(page.locator('main')).not.toContainText(' km')
  // Le pied de page reste : la mention sanitaire est due sur tout écran.
  await expect(page.getByTestId('mention-alcool')).toBeVisible()
  // Le code de la carte n'est pas demandé, même en allant au bas de la page.
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight)
  })
  await expect(page.getByTestId('mention-alcool')).toBeInViewport()
  expect(demandes.filter((u) => /\/assets\/Carte-/.test(u))).toEqual([])
  // Rien n'est gardé tant que rien n'est choisi.
  expect(await lireGarde(page)).toBeUndefined()
})

test('« Partir de Brignais (69) » : une commune comme une autre, gardée (CA5)', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('partir-de-brignais').click()
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Point de départ : Brignais (69)')
  await expect(page.getByTestId('compte')).toContainText('à moins de 30 km de Brignais (69)')
  await expect(page.getByTestId('compte')).not.toContainText('départ par défaut')
  await expect(page.locator('button.ligne').first()).toContainText(' km')
  // Le bouton a disparu : le focus va au compte, qui dit la liste.
  await expect(page.getByTestId('compte')).toBeFocused()
  await attendreGarde(page, { depart: { type: 'commune', cle: 'Brignais|69', nom: 'Brignais' } })
  await page.reload()
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Point de départ : Brignais (69)')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

test('un nom tapé sans départ : par nom, sans aucune distance (CA6)', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  await page.getByTestId('recherche').fill('ninkasi')
  const lignes = page.locator('button.ligne')
  await expect.poll(() => lignes.count()).toBeGreaterThan(1)
  await expect(page.getByTestId('compte')).toContainText('dans toute la France, par ordre alphabétique')
  await expect(page.getByTestId('compte')).not.toContainText('Brignais')
  await expect(page.locator('.ligne-distance')).toHaveCount(0)
  // Aucune ligne ne dit de kilomètres, même hors de `.ligne-distance`.
  const lieux = await page.locator('.ligne-lieu').allTextContents()
  expect(lieux.filter((l) => /\d\s*k?m\b/.test(l))).toEqual([])
  const noms = await page.locator('.ligne-nom').evaluateAll((els) => els.map((e) => (e.firstChild?.textContent ?? '').trim()))
  expect(noms).toEqual([...noms].sort((a, b) => a.localeCompare(b, 'fr')))
  await expect(page.getByTestId('liste')).toHaveAttribute('aria-label', 'Brasseries, par ordre alphabétique')
  // Ni réglette de distance, ni tournée depuis un départ que personne n'a choisi.
  await expect(page.getByTestId('rayon')).toHaveCount(0)
  // Le mot effacé, l'écran redevient « Par où commencer ? ».
  await page.getByTestId('recherche').fill('')
  await expect(page.getByTestId('liste')).toHaveCount(0)
  await expect(page.getByTestId('partir-de-brignais')).toBeVisible()
})

test('un département choisi dans « Par où commencer ? » : ses brasseries par nom, sans distance (CA7)', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  // Le menu seul ne change pas l'écran (CA14, WCAG 3.2.2) : aux flèches, la
  // première touche fermait l'accueil et emportait le focus.
  await page.getByTestId('departement').focus()
  await page.getByTestId('departement').selectOption('59')
  await expect(page.getByTestId('departement')).toBeFocused()
  await expect(page.getByTestId('liste')).toHaveCount(0)
  await page.getByTestId('voir-ce-departement').click()
  await expect(page.getByTestId('compte')).toBeFocused()
  await expect(page.getByTestId('compte')).toContainText('dans le département 59 · Nord, par ordre alphabétique')
  await expect(page.getByTestId('compte')).not.toContainText('Brignais')
  await expect(page.locator('button.ligne').first()).toContainText('(59)')
  await expect(page.locator('.ligne-distance')).toHaveCount(0)
  // S671 : le bloc du départ tient sur une ligne, et se déplie au geste.
  const depart = page.getByTestId('depart')
  await expect(depart.locator('.groupe-titre')).toHaveText('Aucun point de départ')
  await expect(page.getByTestId('depart-choix')).toBeHidden()
  await page.getByRole('button', { name: 'Choisir un point de départ' }).click()
  await expect(page.getByTestId('autour-de-moi')).toBeVisible()
  await page.getByRole('button', { name: 'Choisir un point de départ' }).click()
  await expect(page.getByTestId('depart-choix')).toBeHidden()
  // Le choix reste lisible et défaisable, dans « Plus de filtres » cette fois.
  await expect(page.getByTestId('departement')).toHaveCount(1)
  await expect(page.getByTestId('departement')).toHaveValue('59')
})

test('après la première visite, la barre du compte est suivie comme après un rechargement (CA12)', async ({ page }) => {
  const marge = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--hauteur-compte'))
  await page.goto('/')
  await page.getByTestId('partir-de-brignais').click()
  await expect.poll(marge).toMatch(/^[1-9]\d*px$/)
  await versLaCarte(page)
  await versLaListe(page)
  // Un départ effacé puis repris : la barre est un autre nœud, suivi aussi.
  await toucherDepart(page, 'autre-depart')
  await expect.poll(marge).toBe('')
  await page.getByTestId('partir-de-brignais').click()
  await expect.poll(marge).toMatch(/^[1-9]\d*px$/)
})

test.describe('des favoris sans départ choisi', () => {
  test('ils restent à portée, avec la sauvegarde (CA13)', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('partir-de-brignais').click()
    await page.locator('button.ligne').first().click()
    await page.getByTestId('bouton-favori').click()
    await toucherDepart(page, 'autre-depart')
    await attendreGarde(page, { depart: { type: 'brignais' } })
    await page.reload()
    await expect(page.getByTestId('liste')).toHaveCount(0)
    await page.getByTestId('accueil-carnet').locator('summary').first().click()
    await page.getByTestId('stockage-details').locator('summary').click()
    await expect(page.getByTestId('fichier-sauvegarde')).toBeAttached()
    await expect(page.getByTestId('pas-visitees')).toHaveCount(0)
    await page.getByTestId('favoris-seulement').check()
    await expect(page.locator('button.ligne')).toHaveCount(1)
    await expect(page.getByTestId('compte')).toBeFocused()
  })
})

test('l’écran dit à quoi sert l’application (CA15)', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => peint(page.locator('.entete .sous-titre'))).toBe(true)
  // Avec la liste, elle laisse la place aux brasseries sur téléphone (S401).
  await page.getByTestId('partir-de-brignais').click()
  await expect(page.getByTestId('compte')).toBeVisible()
  await expect.poll(async () => (await page.locator('.entete .sous-titre').boundingBox())?.height).toBe(1)
})

test('« Effacer ce départ » ramène à « Par où commencer ? », le focus sur le bloc (CA8)', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('partir-de-brignais').click()
  await expect(page.getByTestId('liste')).toBeVisible()
  await toucherDepart(page, 'autre-depart')
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Par où commencer ?')
  await expect(page.getByTestId('liste')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toHaveCount(0)
  await expect(page.getByTestId('depart')).toBeFocused()
  await attendreGarde(page, { depart: { type: 'brignais' } })
})

test('une commune choisie depuis « Par où commencer ? » : la liste, le focus sur « Changer »', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('commune-depart').fill('Lille')
  await page.getByRole('option', { name: 'Lille (59)', exact: true }).click()
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Point de départ : Lille (59)')
  await expect(page.getByTestId('compte')).toContainText('km de Lille (59)')
  await expect(page.getByTestId('changer-depart')).toBeFocused()
})

test('sans départ, la carte d’une recherche n’a pas de repère de départ', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  await page.getByTestId('recherche').fill('ninkasi')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await versLaCarte(page)
  const carte = page.locator('[data-testid="carte"], [data-testid="carte-absente"]')
  await expect(carte).toBeVisible({ timeout: 15_000 })
  test.skip((await page.getByTestId('carte-absente').count()) > 0, 'pas de WebGL : pas de repère à regarder')
  await expect(page.getByTestId('repere-depart')).toHaveCount(1)
  await expect(page.getByTestId('repere-depart')).toBeHidden()
})

test('S495 : sans départ, une fiche vue depuis le carnet replié y ramène ; pas d’écran à rendre', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  await page.getByTestId('recherche').fill('Caribrew')
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await page.getByTestId('recherche').fill('')
  await expect(page.getByTestId('barre-ecrans')).toHaveCount(0)
  await page.getByTestId('accueil-carnet').locator('summary').first().click()
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(page.locator('.ligne-distance')).toHaveCount(0)
  await expect(page.getByTestId('rendre-la-liste')).toHaveCount(0)
  await page.getByTestId('revenir-carnet').click()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Par où commencer ?')
  await expect(page.locator('#titre-carnet')).toBeFocused()
  await expect(page.locator('#titre-carnet')).toBeInViewport()
})
