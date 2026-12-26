import AxeBuilder from '@axe-core/playwright'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { POLITIQUE_DES_PAGES, identifiantDAdresse } from '../../src/core/adresse-de-page'
import { expect, test } from './position'

/**
 * S411 (#380) : une page statique par brasserie et par département, écrites
 * au build pour qu'un moteur de recherche lise ce que l'application ne
 * montre qu'après son script.
 */
interface Ligne {
  n: string
  d: string
  cat: number
}
const DONNEES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Ligne[]
const NOM = 'Ninkasi Brignais'
const PAGE = `/b/${identifiantDAdresse(NOM)}/`

test('le build écrit une page par fiche, une par département, le sommaire et le plan du site (CA7)', () => {
  const brasseries = readdirSync('dist/b')
  expect(brasseries).toHaveLength(DONNEES.length)
  for (const id of brasseries) expect(existsSync(`dist/b/${id}/index.html`), id).toBe(true)
  const departements = [...new Set(DONNEES.map((b) => b.d))]
  for (const d of departements) expect(existsSync(`dist/d/${d}/index.html`), d).toBe(true)
  expect(existsSync('dist/d/index.html')).toBe(true)
  const plan = readFileSync('dist/sitemap.xml', 'utf8')
  expect(plan.match(/<url>/g)).toHaveLength(DONNEES.length + departements.length + 2)
  // La couche OpenStreetMap, non vérifiée, n'a pas de page : rien d'autre sous b/.
  expect(new Set(brasseries)).toEqual(new Set(DONNEES.map((b) => identifiantDAdresse(b.n))))
})

test('les pages ne sont pas dans le précache : le premier écran ne les charge pas (CA11)', () => {
  const sw = readFileSync('dist/sw.js', 'utf8')
  const liste = /self\.__PRECACHE__ = (\[[^\]]*\])/.exec(sw)?.[1] ?? '[]'
  const fichiers = JSON.parse(liste) as string[]
  expect(fichiers.length).toBeGreaterThan(5)
  expect(fichiers.filter((f) => /^\.\/(b|d)\//.test(f) || f.includes('sitemap') || f.includes('pages.css'))).toEqual([])
})

test.describe('une page statique', () => {
  test('ne charge aucun script et rien hors de l’origine ; sa politique l’interdit (CA8)', async ({ page }) => {
    const demandes: string[] = []
    const erreurs: string[] = []
    page.on('request', (r) => demandes.push(r.url()))
    page.on('console', (m) => {
      if (m.type() === 'error') erreurs.push(m.text())
    })
    await page.goto(PAGE)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(NOM)
    const origine = new URL(page.url()).origin
    expect(demandes.filter((u) => new URL(u).origin !== origine)).toEqual([])
    expect(demandes.filter((u) => /\.m?js(\?|$)/.test(u))).toEqual([])
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', POLITIQUE_DES_PAGES)
    await expect(page.locator('script:not([type="application/ld+json"])')).toHaveCount(0)
    // Le bloc de données structurées ne heurte pas la politique.
    expect(erreurs).toEqual([])
    // La feuille de style est bien appliquée : le bouton a son fond.
    const fond = await page.locator('a.bouton').first().evaluate((e) => getComputedStyle(e).backgroundColor)
    expect(fond).not.toBe('rgba(0, 0, 0, 0)')
  })

  test('la politique refuse vraiment une image tierce et un script en ligne (CA8)', async ({ page }) => {
    // Chromium annonce la requête avant de la refuser : c'est le motif du
    // refus qui prouve la politique (sans elle : un nom introuvable).
    const refus: string[] = []
    page.on('requestfailed', (r) => {
      if (r.url().includes('exemple.invalid')) refus.push(r.failure()?.errorText ?? '')
    })
    await page.route(PAGE, async (route) => {
      const reponse = await route.fetch()
      const html = (await reponse.text()).replace(
        '</main>',
        '<img id="tiers" src="https://exemple.invalid/x.png"><script>document.title = "script exécuté"</script></main>',
      )
      await route.fulfill({ response: reponse, body: html })
    })
    await page.goto(PAGE)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(NOM)
    await expect.poll(() => refus).toEqual(['csp'])
    expect(await page.title()).not.toBe('script exécuté')
  })

  test('porte des données structurées lisibles, la mention sanitaire et son adresse canonique (CA6)', async ({ page }) => {
    await page.goto(PAGE)
    const brut = await page.locator('script[type="application/ld+json"]').textContent()
    const donnees = JSON.parse(brut ?? '') as { '@type': string; name: string }
    expect(donnees['@type']).toBe('Brewery')
    expect(donnees.name).toBe(NOM)
    await expect(page.locator('footer')).toContainText('à consommer avec modération')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${PAGE}$`))
  })

  test('« Ouvrir dans l’application » ouvre la fiche de cette brasserie (CA9)', async ({ page }) => {
    await page.goto(PAGE)
    await page.getByRole('link', { name: 'Ouvrir dans l’application' }).click()
    await expect(page.getByTestId('fiche')).toBeVisible()
    await expect(page.getByTestId('fiche').getByRole('heading', { name: NOM })).toBeVisible()
  })

  test('mène à son département, puis au sommaire, par des liens ordinaires', async ({ page }) => {
    await page.goto(PAGE)
    await page.locator('main').getByRole('link', { name: /Rhône \(69\)/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales : Rhône (69)')
    await expect(page.getByRole('link', { name: NOM })).toBeVisible()
    await page.getByRole('link', { name: 'Toutes les brasseries, par département' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales, par département')
    const departements = new Set(DONNEES.map((b) => b.d)).size
    await expect(page.locator('ul.liste li')).toHaveCount(departements)
  })

  for (const schema of ['light', 'dark'] as const) {
    test(`n’a aucune violation d’accessibilité mesurable (thème ${schema === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: schema })
      for (const chemin of [PAGE, '/d/69/', '/d/']) {
        await page.goto(chemin)
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations.map((v) => `${chemin} ${v.id}`)).toEqual([])
      }
    })
  }

  test('tient dans un écran de 320 px sans défilement horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(PAGE)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
})

test('l’accueil mène aux pages par un lien ordinaire (CA10)', async ({ page }) => {
  await page.goto('/')
  const lien = page.getByTestId('lien-departements')
  await expect(lien).toHaveAttribute('href', 'd/')
  await lien.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales, par département')
})
