import { expect, test } from './position'
import { choisirCommune, fermerLaListe, ouvrirFiltres, sansTuiles, toucherDepart } from './reseau'

// S783 (#587) : choisir une commune sans brasserie à portée élargit la distance.
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

test('CA1, CA2 : rien à 5 km de la commune choisie, la distance s’élargit et l’écran le dit', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('rayon').fill('5')
  await choisirCommune(page, 'montluçon', 'Montluçon (03)')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  const km = await page.getByTestId('rayon').inputValue()
  expect(Number(km)).toBeGreaterThan(5)
  await expect(page.getByTestId('compte')).toContainText(`moins de ${km} km de Montluçon (03)`)
  await expect(page.getByTestId('annonce').first()).toHaveText(`Distance élargie à ${km} km : rien ne correspond à moins de 5 km.`)
  // Au plus près : un pas de moins ne montre rien, et le curseur l'emporte.
  await page.getByTestId('rayon').fill(String(Number(km) - 5))
  await expect(page.getByTestId('compte')).toContainText('Aucune brasserie')
  await expect(page.getByTestId('annonce')).toHaveCount(0)
  await expect(page.getByTestId('elargir')).toHaveText(`Élargir à ${km} km`)
})

test('CA1 : une commune servie à la distance choisie ne la change pas', async ({ page }) => {
  await page.goto('/')
  await choisirCommune(page, 'lyon', 'Lyon (69)')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('rayon')).toHaveValue('30')
  await expect(page.getByTestId('annonce')).toHaveCount(0)
})

test('CA3 : tant que les brasseries arrivent, la distance attend', async ({ page }) => {
  let laisser = () => {}
  const retenue = new Promise<void>((r) => (laisser = r))
  await page.route(/brasseries-osm/, async (route) => {
    await retenue
    await route.continue()
  })
  // « commit » : WebKit n'émet pas `load` tant que le test retient ce fichier (#595).
  await page.goto('/', { waitUntil: 'commit' })
  await page.getByTestId('rayon').fill('5')
  await choisirCommune(page, 'montluçon', 'Montluçon (03)')
  await expect(page.getByTestId('compte')).toContainText('Montluçon (03)')
  await expect(page.getByTestId('rayon')).toHaveValue('5')
  laisser()
  await expect(page.getByTestId('rayon')).not.toHaveValue('5')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

test('CA3 : une partie des fiches manque, « la plus proche » serait fausse : la distance ne change pas', async ({ page }) => {
  await page.route(/assets\/breweries-/, (route) => route.abort())
  await page.goto('/')
  await page.getByTestId('rayon').fill('5')
  await choisirCommune(page, 'montluçon', 'Montluçon (03)')
  await expect(page.getByTestId('compte')).toContainText('Aucune brasserie')
  await expect(page.getByTestId('rayon')).toHaveValue('5')
})

test('CA4 : le curseur touché pendant l’attente l’emporte, même revenu à sa valeur', async ({ page }) => {
  let laisser = () => {}
  const retenue = new Promise<void>((r) => (laisser = r))
  await page.route(/brasseries-osm/, async (route) => {
    await retenue
    await route.continue()
  })
  // « commit » : WebKit n'émet pas `load` tant que le test retient ce fichier (#595).
  await page.goto('/', { waitUntil: 'commit' })
  await page.getByTestId('rayon').fill('5')
  await choisirCommune(page, 'montluçon', 'Montluçon (03)')
  await page.getByTestId('rayon').fill('15')
  await page.getByTestId('rayon').fill('5')
  laisser()
  await expect(page.getByTestId('elargir')).toBeVisible()
  await expect(page.getByTestId('rayon')).toHaveValue('5')
})

test('CA5 : « Partir de… » élargit, et la phrase reste quand le point de la commune se précise', async ({ page }) => {
  let laisser = () => {}
  const retenue = new Promise<void>((r) => (laisser = r))
  await page.route(/communes\/69/, async (route) => {
    await retenue
    await route.continue()
  })
  // « commit » : WebKit n'émet pas `load` tant que le test retient ce fichier (#595).
  await page.goto('/', { waitUntil: 'commit' })
  await ouvrirFiltres(page)
  for (const c of [0, 2, 3, 4]) await page.getByTestId(`categorie-${String(c)}`).uncheck()
  await page.getByTestId('rayon').fill('5')
  // « Partir de… » ne se montre que sans départ (S488).
  await toucherDepart(page, 'autre-depart')
  await page.getByTestId('recherche').fill('villefranche-sur-saône')
  await fermerLaListe(page)
  await page.getByTestId('partir-de').click()
  await expect(page.getByTestId('rayon')).not.toHaveValue('5')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('annonce').first()).toContainText('Distance élargie')
  // Le point précisé, une image plus tard : la phrase tient toujours.
  const precise = page.waitForResponse(/communes\/69/)
  laisser()
  await (await precise).finished()
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await expect(page.getByTestId('annonce').first()).toContainText('Distance élargie')
})

test('CA5 : favoris seuls, une proposition mène au favori le plus proche (revue adverse)', async ({ page }) => {
  await page.goto('/')
  await page.locator('button.ligne').first().click()
  await page.getByRole('button', { name: /favori/i }).first().click()
  await ouvrirFiltres(page)
  await page.getByTestId('favoris-seulement').check()
  const communes = page.waitForResponse(/communes-france/)
  await page.getByTestId('recherche').fill('près de montluçon')
  // Une fois la réponse là : avant elle, « rien de proposé » est vrai pour tout le monde.
  await (await communes).finished()
  await expect(page.getByTestId('commune-statut')).toHaveText('')
  await expect(page.getByTestId('communes-proposees')).toHaveCount(0)
  await page.getByTestId('recherche').fill('près de villefranche sur saone')
  await page.getByTestId('communes-proposees').getByRole('button').first().click()
  await expect(page.locator('button.ligne')).toHaveCount(1)
  await expect(page.getByTestId('rayon')).not.toHaveValue('30')
})
