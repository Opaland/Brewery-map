import { readFileSync } from 'node:fs'
import { attendreGarde } from './garde'
import { expect, test } from './position'
import { choisirCommune, ouvrirDepart, ouvrirFiltres, sansTuiles } from './reseau'

// Une fiche vérifiée du Morbihan, en activité, lue dans `data/` : elle arrive avec la suite (S294).
const LA_56 = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; d: string; cat: number; fermee?: unknown }[]).find(
  (b) => b.d === '56' && b.fermee === undefined,
)
const FICHE_56 = LA_56?.n

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

test('S466 (CA3) : `?dep=56` ouvre l’application sur le Morbihan, puis quitte l’adresse', async ({ page }) => {
  await page.goto('./?dep=56')
  const compte = page.getByTestId('compte')
  await expect(compte).toContainText('dans le département 56 · Morbihan')
  // Lu une fois, puis retiré : un lien partagé ensuite ne le porte pas.
  await expect.poll(() => page.evaluate(() => window.location.search)).toBe('')
  // La liste peinte ne montre que le Morbihan : chaque ligne dit « (56) ».
  const lignes = page.getByTestId('liste').locator('button.ligne')
  // Une fiche vérifiée du Morbihan y est, pas les seuls points OpenStreetMap
  // du premier temps (revue adverse S466).
  expect(FICHE_56).toBeDefined()
  await expect(lignes.filter({ hasText: FICHE_56 })).toHaveCount(1)
  const ailleurs = await lignes.evaluateAll((l) => l.map((e) => (e as HTMLElement).innerText).filter((t) => !t.includes('(56)')))
  expect(ailleurs).toEqual([])
  // Le menu, dans le repli laissé fermé, porte le même département.
  await ouvrirFiltres(page)
  await expect(page.getByTestId('departement')).toHaveValue('56')
})

test('S466 : tant que les fiches du département arrivent, le compte le dit au lieu d’un nombre partiel', async ({ page }) => {
  let liberer: () => void = () => undefined
  const liberee = new Promise<void>((ok) => (liberer = ok))
  await page.route(/\/assets\/breweries-[^/]+\.js$/, async (route) => {
    await liberee
    await route.continue()
  })
  // « commit » : WebKit n'émet pas `load` tant que le test retient ce fichier (#595).
  await page.goto('./?dep=56', { waitUntil: 'commit' })
  const compte = page.getByTestId('compte')
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'attente')
  await expect(compte).toHaveText('Chargement des fiches des autres régions…')
  liberer()
  await expect(compte).toContainText('dans le département 56 · Morbihan')
})

test('S481 (#501) : une ville tapée dans un département ne trouve rien ; le compte le dit, sans accuser les filtres', async ({ page }) => {
  await page.goto('./?dep=56')
  const compte = page.getByTestId('compte')
  await expect(compte).toContainText('dans le département 56 · Morbihan')
  await page.getByTestId('recherche').fill('zzzzqx')
  await expect(compte).toHaveText(
    'Aucune brasserie du département 56 · Morbihan ne correspond à votre recherche. Effacez-la pour revoir ses brasseries.',
  )
  // Effacer la recherche rend le département.
  await page.getByTestId('recherche').fill('')
  await expect(compte).toContainText('brasseries dans le département 56 · Morbihan')
})

test('S481 : une brasserie nommée que cache une case décochée ; le compte accuse les filtres, pas la recherche (S31)', async ({ page }) => {
  expect(LA_56).toBeDefined()
  await page.goto('./?dep=56')
  const compte = page.getByTestId('compte')
  await page.getByTestId('recherche').fill(LA_56?.n ?? '')
  // Elle répond d'abord à son nom…
  await expect(page.getByTestId('liste').locator('button.ligne').filter({ hasText: LA_56?.n })).toHaveCount(1)
  // … puis sa catégorie décochée la cache : effacer la recherche ne la rendrait pas.
  await ouvrirFiltres(page)
  await page.getByTestId(`categorie-${String(LA_56?.cat)}`).uncheck()
  await expect(compte).toHaveText(
    'Aucune brasserie dans le département 56 · Morbihan avec ces filtres : décochez-en dans « Plus de filtres ».',
  )
})

// Deux gardes (un code inconnu n'a jamais rien ouvert) et un cas : `976` est
// un département, sans fiche ni point à montrer ; il quitte l'adresse.
for (const recherche of ['?dep=999', '?dep=%3Cscript%3E', '?dep=976']) {
  test(`S466 (CA4) : \`${recherche}\`, inconnu ou sans rien à montrer, n’ouvre aucun département`, async ({ page }) => {
    await page.goto('./')
    const compte = page.getByTestId('compte')
    await expect(compte).toContainText('km')
    const sans = await compte.innerText()
    await page.goto(`./${recherche}`)
    await expect(compte).toHaveText(sans)
    await expect.poll(() => page.evaluate(() => window.location.search)).toBe(recherche === '?dep=976' ? '' : recherche)
    await ouvrirFiltres(page)
    await expect(page.getByTestId('departement')).toHaveValue('')
  })
}

/** S507 (#501) : le dernier geste dit où l'on cherche. */
const LYON = { latitude: 45.764, longitude: 4.8357 }

test('S507 (CA1) : dans un département, choisir une commune de départ en fait sortir', async ({ page }) => {
  await page.goto('./?dep=56')
  await expect(page.getByTestId('compte')).toContainText('dans le département 56 · Morbihan')
  await choisirCommune(page, 'lyon', 'Lyon (69)')
  await expect(page.getByTestId('compte')).toContainText('à moins de 30 km de Lyon (69)')
  await expect(page.getByTestId('compte')).not.toContainText('Morbihan')
  await ouvrirFiltres(page)
  await expect(page.getByTestId('departement')).toHaveValue('')
})

test('S507 (CA4) : un départ, puis un département : les deux restent (S27)', async ({ page }) => {
  await page.goto('./')
  await choisirCommune(page, 'lyon', 'Lyon (69)')
  await ouvrirFiltres(page)
  await page.getByTestId('departement').selectOption('56')
  await expect(page.getByTestId('compte')).toContainText('dans le département 56 · Morbihan, distances depuis Lyon (69)')
})

test('S507 (CA5) : le bouton nomme le département qu’il quitte', async ({ page }) => {
  await page.goto('./?dep=56')
  const bouton = page.getByTestId('tout-afficher')
  await expect(bouton).toHaveText('Quitter le département 56 · Morbihan')
  await ouvrirFiltres(page)
  await page.getByTestId('raccourci-acheter').click()
  await expect(bouton).toHaveText('Quitter le département 56 · Morbihan et lever les filtres')
  await page.getByTestId('departement').selectOption('')
  await expect(bouton).toHaveText('Tout afficher')
})

test('S507 (CA6, Marie) : dans un département, la réglette de distance, sans effet, laisse la place à une phrase', async ({ page }) => {
  await page.goto('./?dep=56')
  await expect(page.getByTestId('compte')).toContainText('distances depuis Brignais (69)')
  await expect(page.getByTestId('rayon')).toHaveCount(0)
  await expect(page.getByTestId('sans-rayon')).toHaveText('Tout le département, sans limite de distance.')
  await page.getByTestId('tout-afficher').click()
  await expect(page.getByTestId('rayon')).toBeVisible()
  await expect(page.getByTestId('sans-rayon')).toHaveCount(0)
})

test('S671 (CA3) : pendant une recherche, la réglette laisse la place à une phrase', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('rayon')).toBeVisible()
  await page.getByTestId('recherche').fill('Lille')
  await expect(page.getByTestId('compte')).toContainText('toutes distances')
  await expect(page.getByTestId('sans-rayon')).toHaveText('Toutes distances, le temps de cette recherche.')
  await expect(page.getByTestId('rayon')).toHaveCount(0)
  await page.getByTestId('recherche').fill('')
  await expect(page.getByTestId('rayon')).toBeVisible()
  // Une ponctuation seule ne cherche rien : la distance s'applique encore.
  await page.getByTestId('recherche').fill('?')
  await expect(page.getByTestId('recherche')).toHaveValue('?')
  await expect(page.getByTestId('compte')).toContainText('à moins de 30 km')
  await expect(page.getByTestId('rayon')).toBeVisible()
  await page.getByTestId('recherche').fill('')
  await expect(page.getByTestId('rayon')).toBeVisible()
  await expect(page.getByTestId('sans-rayon')).toHaveCount(0)
})

test.describe('avec une position', () => {
  test.use({ geolocation: LYON, permissions: ['geolocation'] })

  test('S507 (CA2) : « Autour de moi », touché, fait sortir du département', async ({ page }) => {
    await page.goto('./?dep=56')
    await expect(page.getByTestId('compte')).toContainText('dans le département 56 · Morbihan')
    await ouvrirDepart(page)
    await page.getByRole('button', { name: 'Autour de moi' }).click()
    await expect(page.getByTestId('compte')).toContainText('à moins de 30 km de votre position')
  })

  test('S507 (CA7, Marie) : un département choisi pendant la localisation l’emporte sur la position qui arrive', async ({ page }) => {
    await page.addInitScript(() => {
      const vraie = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation)
      navigator.geolocation.getCurrentPosition = (ok, ko, o) => {
        ;(window as unknown as { livrer: () => void }).livrer = () => {
          vraie(ok, ko, o)
        }
      }
    })
    await page.goto('./')
    await ouvrirDepart(page)
    await page.getByRole('button', { name: 'Autour de moi' }).click()
    await ouvrirFiltres(page)
    await page.getByTestId('departement').selectOption('56')
    await expect(page.getByTestId('compte')).toContainText('dans le département 56 · Morbihan')
    await page.evaluate(() => {
      ;(window as unknown as { livrer: () => void }).livrer()
    })
    await expect(page.getByTestId('compte')).toContainText('dans le département 56 · Morbihan, distances depuis votre position')
  })

  test('S507 (CA3) : « Autour de moi » gardé, repris tout seul, laisse le département du lien', async ({ page }) => {
    await page.goto('./')
    await ouvrirDepart(page)
    await page.getByRole('button', { name: 'Autour de moi' }).click()
    await expect(page.getByTestId('compte')).toContainText('de votre position')
    await attendreGarde(page, { depart: { type: 'autour' } })
    await page.goto('./?dep=56')
    await expect(page.getByTestId('compte')).toContainText('dans le département 56 · Morbihan, distances depuis votre position')
  })

  test('S671 (CA2) : repris tout seul, l’échec ne déplie rien et ne pousse pas la liste', async ({ page }) => {
    await page.goto('./')
    await ouvrirDepart(page)
    await page.getByRole('button', { name: 'Autour de moi' }).click()
    await expect(page.getByTestId('compte')).toContainText('de votre position')
    await attendreGarde(page, { depart: { type: 'autour' } })
    // La permission reste donnée ; la position, elle, ne vient plus.
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_, echec) => {
        window.setTimeout(() => {
          echec?.({ code: 2, message: '' } as GeolocationPositionError)
          ;(window as unknown as { echouee: boolean }).echouee = true
        }, 300)
      }
    })
    await page.goto('./?dep=56')
    await page.waitForFunction(() => (window as unknown as { echouee?: boolean }).echouee === true)
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await page.getByRole('button', { name: 'Choisir un point de départ' }).click()
    // Un seul toucher l'ouvre : il était donc fermé. La phrase y attend avec son bouton.
    await expect(page.getByTestId('depart-reprendre')).toBeVisible()
    await expect(page.getByTestId('autour-de-moi')).toBeVisible()
  })
})
