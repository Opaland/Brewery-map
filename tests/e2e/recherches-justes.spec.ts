import type { Page } from '@playwright/test'
import { attendreGarde } from './garde'
import { expect, test } from './position'
import { attendreSuite, fermerLaListe, ouvrirFiltres, ouvrirGardes, sansTuiles } from './reseau'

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
      await fermerLaListe(page)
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

/** S802 (#595) : les restes de ces quatre recherches. */
const retenirLesFiches = async (page: Page) => {
  let lacher = () => {}
  const attente = new Promise<void>((ok) => {
    lacher = ok
  })
  await page.route(/assets\/breweries-[^/]*\.js$/, async (route) => {
    await attente
    await route.continue()
  })
  return () => {
    lacher()
  }
}
const RETIRE = 'Filtre par type « Sans alcool » retiré'
/** Entière, dans l'écran, et rien ne la couvre. */
const annonceALEcran = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const a = document.querySelector('[data-testid="annonce"]')
        if (a === null) return 'absente'
        const { top, bottom, left, right } = a.getBoundingClientRect()
        const peint = [top + 2, bottom - 2].every((y) => a.contains(document.elementFromPoint((left + right) / 2, y)))
        return top >= 0 && bottom <= window.innerHeight && peint ? 'à l’écran' : `de ${String(top)} à ${String(bottom)}`
      }),
    )
    .toBe('à l’écran')

for (const parLaListe of [true, false]) {
  for (const deplies of [true, false]) {
    test(`S802 CA5 : l’annonce du type retiré est à l’écran (${parLaListe ? 'liste' : 'bouton'}, filtres ${deplies ? 'ouverts' : 'fermés'})`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 727 })
      await page.goto('/')
      await attendreSuite(page)
      await ouvrirFiltres(page)
      await page.getByTestId('type').selectOption('sans-alcool')
      if (!deplies) await page.getByTestId('plus-de-filtres-resume').click()
      await chercher(page, 'Lot-et-Garonne')
      if (parLaListe) await page.getByRole('option', { name: '47 · Lot-et-Garonne', exact: true }).click()
      else {
        await fermerLaListe(page)
        await page.getByTestId('voir-departement').click()
      }
      await expect(page.getByTestId('annonce')).toContainText(RETIRE)
      await annonceALEcran(page)
      await expect(page.getByTestId('annonce')).toBeFocused()
    })
  }
}

test.describe('sans départ choisi', () => {
  test.use({ depart: 'aucun' })
  test('S802 CA5 : « Voir ses brasseries » amène aussi l’annonce à l’écran, à 320 × 568 et 200 % de texte', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await attendreSuite(page)
  await chercher(page, 'Ardèche')
  await page.getByRole('option', { name: '07 · Ardèche', exact: true }).click()
  await ouvrirFiltres(page)
  await page.getByTestId('type').selectOption('sans-alcool')
  await page.getByTestId('departement').selectOption('')
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await page.getByTestId('departement').selectOption('15')
  await page.getByTestId('voir-ce-departement').click()
  await expect(page.getByTestId('annonce')).toContainText(RETIRE)
  await expect(page.getByTestId('annonce')).toBeFocused()
  await annonceALEcran(page)
})
})

for (const [dep, type, reste] of [
  ['15', 'sans-alcool', false],
  ['07', 'ipa', true],
] as const) {
  test(`S802 CA3 : un lien ?dep=${dep} et le type gardé « ${type} » : ${reste ? 'il reste' : 'il tombe, et l’écran le dit'}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 727 })
    await page.goto('/')
    await attendreSuite(page)
    await ouvrirFiltres(page)
    await page.getByTestId('type').selectOption(type)
    // Recharger juste après le choix pouvait partir avant son écriture (vu en CI le 30/12).
    await attendreGarde(page, { type })
    await page.goto(`/?dep=${dep}`)
    await attendreSuite(page)
    await expect(page.locator('button.ligne').first()).toBeVisible()
    if (reste) await expect(page.getByTestId('annonce')).toHaveCount(0)
    else {
      await expect(page.getByTestId('annonce')).toContainText(RETIRE)
      await annonceALEcran(page)
    }
    await ouvrirFiltres(page)
    await expect(page.getByTestId('departement')).toHaveValue(dep)
    await expect(page.getByTestId('type')).toHaveValue(reste ? type : '')
  })
}

test('S802 CA4 : « blonde Finistère » choisi avant toutes les fiches garde son style', async ({ page }) => {
  const lacher = await retenirLesFiches(page)
  await page.goto('/', { waitUntil: 'commit' })
  await chercher(page, 'blonde Finistère')
  await expect(page.getByTestId('voir-departement')).toHaveText('Blonde · Voir le département 29 · Finistère')
  await page.getByTestId('voir-departement').click()
  await ouvrirFiltres(page)
  await expect(page.getByTestId('type')).toHaveValue('blonde')
  lacher()
  await attendreSuite(page)
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('type')).toHaveValue('blonde')
  await expect(page.getByTestId('annonce')).toHaveCount(0)
})

for (const autre of [false, true]) {
  test(`S802 CA4 : « sans alcool Cantal » choisi avant toutes les fiches : ${autre ? 'un type choisi ensuite reste' : 'le style tombe à leur arrivée, et l’écran le dit'}`, async ({ page }) => {
    const lacher = await retenirLesFiches(page)
    await page.goto('/', { waitUntil: 'commit' })
    await chercher(page, 'sans alcool Cantal')
    await page.getByTestId('voir-departement').click()
    await ouvrirFiltres(page)
    await expect(page.getByTestId('type')).toHaveValue('sans-alcool')
    if (autre) await page.getByTestId('type').selectOption('stout')
    lacher()
    await attendreSuite(page)
    if (autre) {
      await expect(page.getByTestId('compte')).toContainText('Aucune')
      await expect(page.getByTestId('type')).toHaveValue('stout')
      return
    }
    await expect(page.getByTestId('annonce')).toContainText(RETIRE)
    await expect(page.getByTestId('type')).toHaveValue('')
    await expect(page.locator('button.ligne').first()).toBeVisible()
  })
}

test('S802 CA1, CA2 : « brasseries Lyon » montre celles de Lyon, et partir de Lyon reste à un geste', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  for (const texte of ['brasserie Lyon', 'brasseries Lyon']) {
    await chercher(page, texte)
    for (const nom of ['Malting Pot', 'Platypus', 'La Beer Fabrique']) await expect(page.locator('button.ligne').filter({ hasText: nom }).first(), `${texte} : ${nom}`).toBeVisible()
  }
  await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(0)
  await expect(page.getByTestId('commune-statut')).not.toContainText('Aucune')
  await page.getByRole('option', { name: 'Lyon (69)', exact: true }).click()
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Lyon (69)')
  await expect(page.getByTestId('recherche')).toHaveValue('')
})

test('S802 CA8 : « Tout effacer » lève aussi le département et « Quand ? »', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  await chercher(page, 'Ardèche')
  await page.getByRole('option', { name: '07 · Ardèche', exact: true }).click()
  const maintenant = page.getByRole('button', { name: 'Ouvert maintenant' })
  await maintenant.click()
  await expect(maintenant).toHaveAttribute('aria-pressed', 'true')
  await ouvrirGardes(page)
  await page.getByTestId('tout-effacer').click()
  await page.getByTestId('confirmer-effacer').click()
  await expect(page.getByTestId('annonce-accueil')).toContainText('effacés de cet appareil')
  await expect(page.getByTestId('departement')).toHaveValue('')
  await page.getByTestId('partir-de-brignais').click()
  await expect(maintenant).toHaveAttribute('aria-pressed', 'false')
})

test('S808 (#642) : dans un département, « brasseries Lyon » dit de le quitter, et le bouton y mène', async ({ page }) => {
  await page.goto('/')
  await attendreSuite(page)
  await chercher(page, 'Cantal')
  await page.getByRole('option', { name: '15 · Cantal', exact: true }).click()
  await chercher(page, 'brasseries Lyon')
  await expect(page.getByTestId('compte')).toContainText('mais il y en a ailleurs')
  // Un type que rien ne montre à Lyon ni ailleurs sous ce nom : ne rien promettre (revue adverse).
  await ouvrirFiltres(page)
  await page.getByTestId('type').selectOption('sans-alcool')
  await expect(page.getByTestId('compte')).not.toContainText('ailleurs')
  await page.getByTestId('type').selectOption('')
  await expect(page.getByTestId('compte')).toContainText('mais il y en a ailleurs')
  await page.getByTestId('tout-afficher').click()
  await expect(page.locator('button.ligne').first()).toContainText('Lyon')
  // Un nom que personne ne porte : effacer reste le bon conseil.
  await chercher(page, 'Cantal')
  await page.getByRole('option', { name: '15 · Cantal', exact: true }).click()
  await chercher(page, 'zzzzqq')
  await expect(page.getByTestId('compte')).toContainText('Effacez-la')
})
