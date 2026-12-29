import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { attendreSuite, ouvrirFiltres, sansTuiles } from './reseau'

/** S772 : quatre recherches qui disaient ou faisaient faux (#577, #584, #585, #586). */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

const chercher = (page: Page, texte: string) => page.getByTestId('recherche').fill(texte)

test('CA2 : « st etienne » se cherche dans toute la France comme « saint etienne »', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  // Depuis Brest, Saint-Étienne n'est pas près du départ.
  await chercher(page, 'brest 29')
  await page.getByRole('option', { name: 'Brest (29)', exact: true }).click()
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Brest (29)')
  for (const texte of ['saint etienne', 'st etienne']) {
    await chercher(page, texte)
    await expect(page.getByRole('option', { name: 'Saint-Étienne (42)', exact: true }), texte).toBeVisible()
  }
})

test.describe('sans départ choisi', () => {
  test.use({ depart: 'aucun' })

  test('CA3 : un département OpenStreetMap seul, la couche décochée : « Par où commencer ? » revient', async ({ page }) => {
    await page.goto('/')
    await attendreSuite(page)
    // Le Lot-et-Garonne n'a que des points OpenStreetMap.
    await chercher(page, 'Lot-et-Garonne')
    await page.getByRole('option', { name: '47 · Lot-et-Garonne', exact: true }).click()
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await expect(page.getByTestId('depart')).toContainText('Aucun point de départ')
    await ouvrirFiltres(page)
    // Pas `uncheck` : la case part avec la liste, l'accueil prend sa place.
    await page.getByTestId('avec-osm').click()
    await expect(page.locator('button.ligne')).toHaveCount(0)
    await expect(page.getByTestId('depart')).toContainText('Par où commencer ?')
  })

  test('CA4 : depuis l’accueil, « Voir ses brasseries » lève aussi le type gardé qui n’y montre rien', async ({ page }) => {
    await page.goto('/')
    await attendreSuite(page)
    await chercher(page, 'Ardèche')
    await page.getByRole('option', { name: '07 · Ardèche', exact: true }).click()
    await ouvrirFiltres(page)
    await page.getByTestId('type').selectOption('sans-alcool')
    await page.getByTestId('departement').selectOption('')
    await expect(page.getByTestId('depart')).toContainText('Par où commencer ?')
    await page.getByTestId('departement').selectOption('15')
    await page.getByTestId('voir-ce-departement').click()
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await expect(page.getByTestId('annonce')).toContainText('Filtre par type « Sans alcool » retiré')
  })

  test('CA3 : « Autour de moi » lève un département lié dont les points arrivent pendant la localisation', async ({ page }) => {
    // Le GPS répond quand le test le dit.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: (ok: PositionCallback) => {
            ;(window as unknown as { repondre: () => void }).repondre = () => {
              ok({ coords: { latitude: 45.764, longitude: 4.8357, accuracy: 10 } } as GeolocationPosition)
            }
          },
        },
      })
    })
    let lacher = () => {}
    const attente = new Promise<void>((ok) => {
      lacher = ok
    })
    await page.route(/assets\/brasseries-osm-[^/]*\.js$/, async (route) => {
      await attente
      await route.continue()
    })
    // « commit » : WebKit n'émet pas `load` tant que le test retient ce fichier (#595).
    await page.goto('/?dep=47', { waitUntil: 'commit' })
    // Sans `load`, tout le premier chargement tient dans cette attente : plus que les 5 s par défaut.
    await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret', { timeout: 15_000 })
    // Le bloc garde le département lié tant que ses points n'arrivent pas.
    await page.getByTestId('changer-depart').click()
    await page.getByRole('button', { name: 'Autour de moi' }).click()
    lacher()
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await page.evaluate(() => {
      ;(window as unknown as { repondre: () => void }).repondre()
    })
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Lyon')
    await ouvrirFiltres(page)
    await expect(page.getByTestId('departement')).toHaveValue('')
  })
})

for (const parLaListe of [true, false]) {
  test(`CA4 : un type qui ne montre rien dans le département tombe, et l’écran le dit (${parLaListe ? 'liste' : 'bouton'})`, async ({ page }) => {
    await page.goto('/')
    await attendreSuite(page)
    await ouvrirFiltres(page)
    const aller = async (nom: string, option: string) => {
      await chercher(page, nom)
      if (parLaListe) {
        await page.getByRole('option', { name: option, exact: true }).click()
        return
      }
      await page.getByTestId('recherche').press('Escape')
      await page.getByTestId('voir-departement').click()
    }
    await page.getByTestId('type').selectOption('sans-alcool')
    await aller('Cantal', '15 · Cantal')
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await expect(page.getByTestId('type')).toHaveValue('')
    await expect(page.getByTestId('annonce')).toHaveText('Filtre par type « Sans alcool » retiré : il ne laissait aucune brasserie à montrer dans le département 15 · Cantal.')
    // Un type qui montre des brasseries dans le département reste, sans annonce.
    await page.getByTestId('type').selectOption('ipa')
    await aller('Ardèche', '07 · Ardèche')
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await expect(page.getByTestId('departement')).toHaveValue('07')
    await expect(page.getByTestId('type')).toHaveValue('ipa')
    await expect(page.getByTestId('annonce')).toHaveCount(0)
  })
}

test('CA4 : avant l’arrivée de toutes les fiches, le type reste', async ({ page }) => {
  // La suite des fiches retenue : le Finistère n'a encore que des points OpenStreetMap, sans bières.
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
  await ouvrirFiltres(page)
  await page.getByTestId('type').selectOption('ipa')
  await chercher(page, 'Finistère')
  await page.getByRole('option', { name: '29 · Finistère', exact: true }).click()
  await expect(page.getByTestId('departement')).toHaveValue('29')
  await expect(page.getByTestId('type')).toHaveValue('ipa')
  // Un autre style tapé : rien ne dit encore que le Morbihan n'a pas d'IPA.
  await chercher(page, 'blonde Morbihan')
  await page.getByTestId('voir-departement').click()
  await expect(page.getByTestId('recherche')).toHaveValue('')
  await expect(page.getByTestId('annonce')).toHaveCount(0)
  await page.getByTestId('type').selectOption('ipa')
  lacher()
  await attendreSuite(page)
  await expect(page.getByTestId('type')).toHaveValue('ipa')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

test('CA4 : un style tapé que le département n’a pas lève le type posé avant, même s’il y montrait des brasseries', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  await ouvrirFiltres(page)
  await page.getByTestId('type').selectOption('blonde')
  await chercher(page, 'sans alcool Bas-Rhin')
  await expect(page.getByTestId('voir-departement')).toHaveText('Voir le département 67 · Bas-Rhin')
  await page.getByTestId('voir-departement').click()
  await expect(page.getByTestId('departement')).toHaveValue('67')
  await expect(page.getByTestId('type')).toHaveValue('')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})
