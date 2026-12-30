import { expect, test } from './position'
import { choisirCommune, communeSeulementOsm, ouvrirRepliFinal, sansTuiles, toucherDepart } from './reseau'
import couche from '../../src/donnees-osm/brasseries-osm.json' with { type: 'json' }

/** S413 (#382) : une note sur OpenStreetMap, sans compte, sur les points de sa couche seulement. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

test('un point OpenStreetMap : la note d’abord, et GitHub ne se dit plus seul moyen (CA2, CA4)', async ({ page }) => {
  const { texte, libelle } = communeSeulementOsm()
  await page.goto('/')
  await choisirCommune(page, texte, libelle)
  await page.locator('button.ligne', { has: page.getByTestId('badge-osm') }).first().click()
  await ouvrirRepliFinal(page)
  const note = page.getByTestId('note-osm')
  await expect(note).toBeVisible()
  await expect(note).toHaveAttribute('target', '_blank')
  const github = page.getByTestId('fiche-signaler')
  await expect(github).toContainText('compte GitHub')
  await expect(github).not.toContainText('pas d’autre moyen')
  const haut = async (l: typeof note) => (await l.boundingBox())?.y ?? NaN
  expect(await haut(note)).toBeLessThan(await haut(github))
})

test('une de nos fiches : pas de note OpenStreetMap (CA3)', async ({ page }) => {
  await page.goto('/')
  await page.locator('button.ligne').filter({ hasNot: page.getByTestId('badge-osm') }).first().click()
  await ouvrirRepliFinal(page)
  await expect(page.getByTestId('fiche-signaler')).toContainText('pas d’autre moyen pour l’instant')
  await expect(page.getByTestId('corriger-osm')).toHaveCount(0)
})

test('l’aide dit que cette voie existe (CA6)', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('voir-corriger').click()
  await expect(page.getByTestId('aide-note-osm')).toContainText('sans compte')
  await expect(page.getByTestId('aide-note-osm')).toBeVisible()
})

test.describe('avec « Autour de moi »', () => {
  // À 1 km environ d'un point de la couche, sans être dessus : le lien doit porter le point, pas la personne.
  const [, , , , lat, lon] = couche.brasseries[0] as unknown as [string, string, string, string, number, number]
  test.use({ geolocation: { latitude: lat + 0.01, longitude: lon + 0.004 }, permissions: ['geolocation'] })

  test('le lien porte le point de la brasserie, et rien ne part vers openstreetmap.org (CA5)', async ({ page }) => {
    const parties: string[] = []
    page.on('request', (r) => parties.push(new URL(r.url()).hostname))
    await page.goto('/')
    await toucherDepart(page, 'autour-de-moi')
    await page.locator('button.ligne').filter({ hasText: couche.brasseries[0]?.[0] as string }).first().click()
    await ouvrirRepliFinal(page)
    await expect(page.getByTestId('note-osm')).toHaveAttribute('href', `https://www.openstreetmap.org/note/new#map=18/${String(lat)}/${String(lon)}`)
    expect(parties.filter((h) => h === 'www.openstreetmap.org' || h === 'api.openstreetmap.org')).toEqual([])
  })
})
