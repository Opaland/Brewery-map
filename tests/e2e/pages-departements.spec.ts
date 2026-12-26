import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { POLITIQUE_DES_PAGES } from '../../src/core/adresse-de-page'
import { expect, test } from './position'
import { promessePrecache } from './precache'
import { sansTuiles } from './reseau'

/**
 * S432 : les pages par département telles que le build les écrit dans
 * `dist/`, lisibles sans JavaScript, et le chemin entre elles et
 * l'application.
 */
test.describe('JavaScript coupé', () => {
  test.use({ javaScriptEnabled: false })

  test('la page du Rhône nomme ses brasseries, et rien ne part hors du site', async ({ page }) => {
    const demandes: string[] = []
    page.on('request', (r) => demandes.push(r.url()))
    await page.goto('/departements/69/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales : Rhône (69)')
    const caribrew = page.locator('article', { has: page.getByRole('link', { name: 'Caribrew', exact: true }) })
    await expect(caribrew).toContainText('Acheter et consommer sur place')
    await expect(caribrew).toContainText('Accueil du public : Jeudi : 18 h – 22 h 30')
    await expect(page.locator('footer')).toContainText('à consommer avec modération')
    const site = new URL(page.url()).origin
    expect(demandes.filter((u) => new URL(u).origin !== site)).toEqual([])
  })

  test('l’index mène à chaque département', async ({ page }) => {
    await page.goto('/departements/')
    await page.getByRole('link', { name: 'Finistère (29)' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales : Finistère (29)')
  })
})

test('la page porte la politique stricte des pages statiques, sans violation ni erreur, et passe axe', async ({ page }) => {
  const erreurs: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(m.text())
  })
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await page.goto('/departements/69/')
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', POLITIQUE_DES_PAGES)
  // Rien ne déborde sur un téléphone (§1bis : comparer à la largeur posée).
  const largeur = page.viewportSize()?.width ?? 0
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  expect(erreurs).toEqual([])
})

test('un nom mène à sa fiche, ouverte dans l’application', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/departements/69/')
  await page.getByRole('link', { name: 'Caribrew', exact: true }).click()
  await expect(page.locator('button.ligne', { hasText: 'Caribrew' })).toHaveAttribute('aria-expanded', 'true')
})

test('le pied de page de l’application mène aux pages par département', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('lien-departements').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les brasseries artisanales, département par département')
})

test('les pages ne sont pas précachées ; le plan du site est servi', async ({ request }) => {
  const { fichiers } = promessePrecache(readFileSync('dist/sw.js', 'utf8'))
  expect(fichiers.length).toBeGreaterThan(8)
  expect(fichiers.filter((f) => f.includes('departements/') && f.endsWith('.html'))).toEqual([])
  expect(fichiers.filter((f) => f.includes('sitemap'))).toEqual([])
  const plan = await request.get('/sitemap.xml')
  expect(plan.ok()).toBe(true)
  expect(await plan.text()).toContain('<loc>https://opaland.github.io/Brewery-map/departements/69/</loc>')
})

// S442 : un seul habillage, et les cibles que l'application s'impose.
test('S442 : dans le sommaire, chaque lien de département fait au moins 44 px de haut', async ({ page }) => {
  await page.goto('/departements/')
  const hauteurs = await page.locator('ul.colonnes a').evaluateAll((liens) => liens.map((a) => Math.round(a.getBoundingClientRect().height)))
  expect(hauteurs.length).toBeGreaterThan(90)
  expect(hauteurs.filter((h) => h < 44)).toEqual([])
})

for (const schema of ['light', 'dark'] as const) {
  test(`S442 : sommaire et département sans violation mesurable, la feuille appliquée (thème ${schema === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: schema })
    for (const chemin of ['/departements/', '/departements/69/']) {
      await page.goto(chemin)
      // La feuille est appliquée : le bouton a son fond.
      const fond = await page.locator('a.bouton').first().evaluate((e) => getComputedStyle(e).backgroundColor)
      expect(fond, chemin).not.toBe('rgba(0, 0, 0, 0)')
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => `${chemin} ${v.id}`)).toEqual([])
    }
  })
}

test('S442 : le sommaire et la page d’un département tiennent dans 320 px, le sommaire à portée dès l’en-tête', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const chemin of ['/departements/', '/departements/69/']) {
    await page.goto(chemin)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: chemin }).toBeLessThanOrEqual(320)
    const boite = await page.locator('header a', { hasText: 'Par département' }).boundingBox()
    expect(boite?.height, chemin).toBeGreaterThanOrEqual(44)
    expect((boite?.y ?? 999) + (boite?.height ?? 0), chemin).toBeLessThan(640)
  }
})
