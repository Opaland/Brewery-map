import AxeBuilder from '@axe-core/playwright'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { POLITIQUE_DES_PAGES } from '../../src/core/adresse-de-page'
import { expect, test } from './position'

/**
 * S411 (#380) : une page statique par brasserie, écrite au build à côté des
 * pages par département (S432, `pages-departements.spec.ts`), pour qu'un moteur de recherche lise ce que l'application ne
 * montre qu'après son script.
 */
interface Ligne {
  id: string
  n: string
  d: string
  cat: number
  fermee?: unknown
}
const DONNEES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Ligne[]
const NOM = 'Ninkasi Brignais'
// S492 : l'adresse d'une page est l'`id` figé de sa fiche.
const pageDe = (nom: string): string => `/brasseries/${DONNEES.find((b) => b.n === nom)?.id ?? ''}/`
const PAGE = pageDe(NOM)

test('le build écrit une page par fiche, et le plan du site les nomme avec les départements (CA7)', () => {
  const brasseries = readdirSync('dist/brasseries')
  expect(brasseries).toHaveLength(DONNEES.length)
  for (const id of brasseries) expect(existsSync(`dist/brasseries/${id}/index.html`), id).toBe(true)
  // La couche OpenStreetMap, non vérifiée, n'a pas de page : rien d'autre sous brasseries/.
  expect(new Set(brasseries)).toEqual(new Set(DONNEES.map((b) => b.id)))
  const plan = readFileSync('dist/sitemap.xml', 'utf8')
  const departements = new Set(DONNEES.filter((b) => b.fermee === undefined).map((b) => b.d))
  expect(plan.match(/<url>/g)).toHaveLength(DONNEES.length + departements.size + 4 + readdirSync('dist/nouveautes').length) // accueil, index des départements, couverture (S406), données ouvertes (S408) ; une page de nouveautés par mois (S617)
})

// Leur feuille y est depuis S803, pour la page de repli hors ligne.
test('les pages ne sont pas dans le précache : le premier écran ne les charge pas (CA11)', () => {
  const sw = readFileSync('dist/sw.js', 'utf8')
  const liste = /self\.__PRECACHE__ = (\[[^\]]*\])/.exec(sw)?.[1] ?? '[]'
  const fichiers = JSON.parse(liste) as string[]
  expect(fichiers.length).toBeGreaterThan(5)
  expect(fichiers.filter((f) => /^\.\/(brasseries|departements|nouveautes)\//.test(f) || f.includes('sitemap'))).toEqual([])
})

test.describe('une page statique', () => {
  test('S607 : le titre est peint en Fraunces, seule police chargée, celle de l’application', async ({ page }) => {
    const polices: string[] = []
    page.on('response', (r) => {
      if (r.url().endsWith('.woff2')) polices.push(new URL(r.url()).pathname)
    })
    await page.goto(PAGE)
    // `check` seul est vrai pour une famille inconnue : la police doit être chargée.
    await expect.poll(() => page.evaluate(() => [...document.fonts].map((f) => `${f.family.replace(/"/g, '')} ${f.status}`))).toEqual(['Fraunces Variable loaded'])
    expect(await page.locator('h1').evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?Fraunces Variable/)
    expect(polices).toHaveLength(1)
    expect(polices[0]).toMatch(/^\/assets\/fraunces-/)
    expect(existsSync(`dist${polices[0] ?? ''}`)).toBe(true)
  })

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
    // L'image tierce existe et répondrait : seule la politique l'empêche de
    // se charger. Lu sur l'image elle-même, pas sur le motif d'un refus que
    // chaque moteur dit à sa façon (Firefox n'annonce pas la requête : ce
    // test y était rouge depuis S411).
    const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    await page.route('https://exemple.invalid/**', (route) => route.fulfill({ contentType: 'image/png', body: Buffer.from(PIXEL, 'base64') }))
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
    await page.waitForLoadState('load')
    // Le logo, lui, est de la même origine : il se charge (le témoin que la mesure sait voir une image).
    await expect.poll(() => page.locator('header img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
    expect(await page.locator('#tiers').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(0)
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

  test('S791 : « Signaler une erreur » est peint, se touche, et mène à l’issue préremplie sans position ni provenance', async ({ page, context }) => {
    const demandes: { url: string; referer: string | undefined }[] = []
    await context.route('https://github.com/**', async (route) => {
      demandes.push({ url: route.request().url(), referer: route.request().headers()['referer'] })
      await route.fulfill({ contentType: 'text/html', body: '<h1>GitHub</h1>' })
    })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(PAGE)
    const lien = page.getByRole('link', { name: 'Signaler une erreur sur cette fiche' })
    await expect(page.locator('main')).toContainText('Il faut un compte GitHub (gratuit).')
    await lien.scrollIntoViewIfNeeded()
    expect((await lien.boundingBox())?.height).toBeGreaterThanOrEqual(44)
    await lien.click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('GitHub')
    expect(demandes).toHaveLength(1)
    expect(demandes[0]?.referer).toBeUndefined()
    const lu = new URL(demandes[0]?.url ?? '').searchParams
    expect(lu.get('title')).toContain(NOM)
    const { lat, lon } = DONNEES.find((b) => b.n === NOM) as unknown as { lat: number; lon: number }
    for (const c of [lat, lon]) expect(lu.get('body')).not.toContain(c.toFixed(2))
  })

  test('mène à son département, qui renvoie à elle, par des liens ordinaires', async ({ page }) => {
    await page.goto(PAGE)
    await page.locator('main').getByRole('link', { name: /Rhône \(69\)/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales : Rhône (69)')
    await page.locator('article', { has: page.getByRole('heading', { name: NOM, exact: true }) }).getByRole('link', { name: 'Sa page' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(NOM)
    await page.getByRole('link', { name: 'Toutes les brasseries, par département' }).click()
    await expect(page).toHaveURL(/\/departements\/$/)
  })

  for (const schema of ['light', 'dark'] as const) {
    test(`n’a aucune violation d’accessibilité mesurable (thème ${schema === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: schema })
      for (const chemin of [PAGE, pageDe('Brasserie St Rieul'), pageDe('La Rouget de Lisle'), '/donnees/']) {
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

test('S648 : la page 404 est écrite par le build, tient sur un téléphone, et n’est pas précachée', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  // `vite preview` rend l'application à une adresse inconnue : le fichier est lu par son nom.
  await page.goto('/404.html')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cette page n’existe pas')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  expect(readFileSync('dist/sw.js', 'utf8')).not.toContain('404.html')
})

test.describe('S648, CA5 : l’application déjà ouverte', () => {
  test.use({ serviceWorkers: 'allow' })
  test('une adresse inconnue rend la 404 du serveur, pas l’application blanche', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Playwright n’intercepte les requêtes du service worker que sous Chromium (S629)')
    await page.goto('/')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
      if (navigator.serviceWorker.controller === null) await new Promise((ok) => { navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }) })
    })
    // Ce que Pages répond, et que `vite preview` ne sait pas faire. La requête vient du service worker.
    let vue = false
    await context.route(/\/nexistepas\/$/, async (r) => {
      if (r.request().serviceWorker() !== null) vue = true
      await r.fulfill({ status: 404, contentType: 'text/html', body: readFileSync('dist/404.html', 'utf8') })
    })
    const r = await page.goto('/nexistepas/')
    expect(r?.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cette page n’existe pas')
    expect(vue).toBe(true)
  })
})
