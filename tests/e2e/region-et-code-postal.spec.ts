import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { attendreSuite, fermerLaListe, ouvrirFiltres, sansTuiles } from './reseau'

/** S773 (#578) : une région, un code postal, « st etienne 42 » donnaient une liste vide et rien à faire. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})
const chercher = (page: Page, texte: string) => page.getByTestId('recherche').fill(texte)
const departements = (page: Page) => page.getByTestId('groupe-departement').getByRole('option')
const lignes = (page: Page) => page.locator('button.ligne')
const BRETAGNE = ['22 · Côtes-d\'Armor', '29 · Finistère', '35 · Ille-et-Vilaine', '56 · Morbihan']

for (const depart of ['aucun', undefined] as const) {
  test.describe(depart === undefined ? 'départ choisi' : 'sans départ choisi', () => {
    if (depart !== undefined) test.use({ depart })

    test('CA1, CA2 : la commune et son numéro montrent ses brasseries', async ({ page }) => {
      await page.goto('/')
      await attendreSuite(page)
      for (const texte of ['st etienne 42', 'Saint-Étienne (42)', 'saint etienne 42100']) {
        await chercher(page, texte)
        await expect(lignes(page).filter({ hasText: 'Ninkasi Saint-Étienne' }), texte).toBeVisible()
        // Saint-Étienne-du-Rouvray est en Seine-Maritime.
        await expect(lignes(page).filter({ hasText: '1989 Brewing' }), texte).toHaveCount(0)
      }
      await chercher(page, 'vol 56')
      await expect(lignes(page)).toHaveCount(1)
      // Pas une liste partielle : le département entier se propose.
      await chercher(page, 'brasserie 07')
      await expect(page.getByTestId('voir-departement')).toHaveText('Voir le département 07 · Ardèche')
    })

    test('CA3, CA7 : un code postal mène à son département, et rien n’en part sur le réseau', async ({ page }) => {
      const demandes: string[] = []
      page.on('request', (r) => demandes.push(`${r.url()} ${r.postData() ?? ''}`))
      await page.goto('/')
      await attendreSuite(page)
      await chercher(page, '42100')
      await expect(page.getByTestId('compte')).toHaveText('Choisissez un département pour voir ses brasseries.')
      await chercher(page, 'ipa 69003')
      await expect(page.getByTestId('voir-departement')).toHaveText('IPA · Voir le département 69 · Rhône')
      await chercher(page, '69003')
      await expect(departements(page)).toHaveText(['69 · Rhône'])
      await departements(page).click()
      await expect(lignes(page).first()).toBeVisible()
      await ouvrirFiltres(page)
      await expect(page.getByTestId('departement')).toHaveValue('69')
      expect(demandes.filter((u) => u.includes('69003'))).toEqual([])
    })

    test('CA4 : une région propose ses départements, dans la liste puis en boutons', async ({ page }) => {
      await page.goto('/')
      await attendreSuite(page)
      await chercher(page, 'Bretagne')
      await expect(departements(page)).toHaveText(BRETAGNE)
      // Avant la commune du même nom, et rien n'est choisi d'office.
      await expect(page.getByRole('option').first()).toHaveText('22 · Côtes-d\'Armor')
      await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(0)
      await expect(page.getByTestId('region-tapee')).toHaveCount(0)
      // Liste fermée, Bain-de-Bretagne répond : ses deux brasseries ne sont pas toute la région.
      await page.getByTestId('recherche').press('Escape')
      await expect(lignes(page).first()).toBeVisible()
      await expect(page.getByTestId('region-tapee').getByRole('button')).toHaveText(BRETAGNE)
      await chercher(page, 'en Alsace')
      await expect(page.getByTestId('compte')).toHaveText('Choisissez un département pour voir ses brasseries.')
      await expect(departements(page)).toHaveText(['67 · Bas-Rhin', '68 · Haut-Rhin'])
      await page.getByTestId('recherche').press('Escape')
      await page.getByTestId('region-tapee').getByRole('button', { name: '68 · Haut-Rhin' }).click()
      await expect(lignes(page).first()).toBeVisible()
      await expect(page.getByTestId('recherche')).toHaveValue('')
      await ouvrirFiltres(page)
      await expect(page.getByTestId('departement')).toHaveValue('68')
    })

    test('CA5 : « ipa en Bretagne » pose le style et le département', async ({ page }) => {
      await page.goto('/')
      await attendreSuite(page)
      await chercher(page, 'ipa en Bretagne')
      const region = page.getByTestId('region-tapee')
      await expect(region.locator('p')).toHaveText('IPA · Voir un département de cette région :')
      const boutons = await region.getByRole('button').allTextContents()
      expect(boutons.length).toBeGreaterThan(0)
      expect(BRETAGNE).toEqual(expect.arrayContaining(boutons))
      // Chaque bouton montre au moins une brasserie, avec le style.
      for (const nom of boutons) {
        await chercher(page, 'ipa en Bretagne')
        await region.getByRole('button', { name: nom, exact: true }).click()
        await expect(lignes(page).first(), nom).toBeVisible()
        await ouvrirFiltres(page)
        await expect(page.getByTestId('type')).toHaveValue('ipa')
        await expect(page.getByTestId('departement')).toHaveValue(nom.slice(0, 2))
      }
    })
  })
}

test('CA5 : un style absent de la région n’est pas annoncé, et le type posé avant tombe', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  await ouvrirFiltres(page)
  // L'Alsace a des blondes : le type tombe parce qu'un autre est tapé, pas parce que la liste serait vide.
  await page.getByTestId('type').selectOption('blonde')
  await chercher(page, 'sans alcool en Alsace')
  await expect(page.getByTestId('region-tapee').locator('p')).toHaveText('Voir un département de cette région :')
  await page.getByTestId('region-tapee').getByRole('button').first().click()
  await expect(lignes(page).first()).toBeVisible()
  await expect(page.getByTestId('type')).toHaveValue('')
})

test('CA5 : avant toutes les fiches, « ipa en Bretagne » ne propose rien qui perdrait le style', async ({ page }) => {
  let lacher = () => {}
  const attente = new Promise<void>((ok) => {
    lacher = ok
  })
  await page.route(/assets\/breweries-[^/]*\.js$/, async (route) => {
    await attente
    await route.continue()
  })
  // « commit » : WebKit n'émet pas `load` tant que le test retient ce fichier (#595).
  await page.goto('/', { waitUntil: 'commit' })
  // Le témoin : les propositions sont là, sur les seuls points OpenStreetMap.
  await chercher(page, 'Bretagne')
  // La liste se charge à part : pressé avant elle, Échap viderait le champ.
  await fermerLaListe(page)
  await expect(page.getByTestId('region-tapee')).toBeVisible()
  await chercher(page, 'ipa en Bretagne')
  await expect(page.getByTestId('region-tapee')).toHaveCount(0)
  lacher()
  await attendreSuite(page)
  await expect(page.getByTestId('region-tapee').locator('p')).toHaveText('IPA · Voir un département de cette région :')
})

test('CA4 : treize départements ne font pas déborder un téléphone de 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await attendreSuite(page)
  await chercher(page, 'Occitanie')
  await expect(departements(page)).toHaveCount(13)
  await page.getByTestId('recherche').press('Escape')
  await expect(page.getByTestId('region-tapee').getByRole('button')).toHaveCount(13)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('CA6 : « ipa in Brittany »', async ({ page }) => {
    await page.goto('/')
    await attendreSuite(page)
    await chercher(page, 'ipa in Brittany')
    await expect(page.getByTestId('region-tapee').locator('p')).toHaveText('IPA · See a département in this region:')
  })
})
