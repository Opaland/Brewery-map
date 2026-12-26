import { readFileSync } from 'node:fs'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

// Une fiche vérifiée du Morbihan, en activité, lue dans `data/` : elle arrive avec la suite (S294).
const FICHE_56 = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; d: string; fermee?: unknown }[]).find(
  (b) => b.d === '56' && b.fermee === undefined,
)?.n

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
  await page.goto('./?dep=56')
  const compte = page.getByTestId('compte')
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'attente')
  await expect(compte).toHaveText('Chargement des fiches des autres régions…')
  liberer()
  await expect(compte).toContainText('dans le département 56 · Morbihan')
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
