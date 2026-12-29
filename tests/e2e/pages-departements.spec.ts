import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { type Page } from '@playwright/test'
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
    await page.locator('details.sommaire', { hasText: 'Bretagne' }).locator('summary').click()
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

/** Ce qui est replié est ce qu'une sonde oublie (§6quinquies). */
const deplier = (page: Page) =>
  page.locator('details.sommaire').evaluateAll((l) => {
    for (const d of l) (d as HTMLDetailsElement).open = true
  })

test('S645 : imprimé, le sommaire garde ses départements, replis fermés', async ({ page }) => {
  await page.goto('/departements/')
  const lien = page.getByRole('link', { name: 'Finistère (29)' })
  await expect(lien).toBeHidden()
  await page.emulateMedia({ media: 'print' })
  await expect(lien).toBeVisible()
  expect((await lien.boundingBox())?.height).toBeGreaterThan(10)
})

test.describe('S645 : le sommaire par région, JavaScript coupé', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  test('CA2, CA3 : page courte, un repli s’ouvre et mène au département', async ({ page }) => {
    await page.goto('/departements/')
    expect((await page.locator('body').boundingBox())?.height).toBeLessThan(2000)
    const bretagne = page.locator('details.sommaire', { hasText: 'Bretagne' })
    await expect(bretagne.getByRole('link', { name: 'Finistère (29)' })).toBeHidden()
    const titre = bretagne.locator('summary')
    expect((await titre.boundingBox())?.height).toBeGreaterThanOrEqual(44)
    await titre.click()
    await bretagne.getByRole('link', { name: 'Finistère (29)' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales : Finistère (29)')
  })
})

test.describe('S484 : le sommaire des communes, JavaScript coupé', () => {
  test.use({ javaScriptEnabled: false })

  test('ouvrir « Aller à une commune », toucher une commune : son titre est peint à l’écran', async ({ page }) => {
    await page.goto('/departements/69/')
    const repli = page.locator('details.sommaire')
    // Par la balise : replié, le lien n'est pas dans l'arbre d'accessibilité.
    const lien = repli.locator('a[href="#c-villie-morgon"]')
    // Présent dans la page, mais replié : « caché » seul passerait aussi pour un lien absent (§1bis).
    await expect(lien).toHaveCount(1)
    await expect(lien).toBeHidden()
    await repli.locator('summary').click()
    await expect(lien).toBeVisible()
    // 44 px : la cible que l'application s'impose, mesurée sur ce qui est posé.
    const boites = await repli.locator('a, summary').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
    expect(boites.length).toBeGreaterThan(30)
    expect(Math.min(...boites)).toBeGreaterThanOrEqual(44)
    await lien.click()
    await expect(page).toHaveURL(/#c-villie-morgon$/)
    const titre = page.getByRole('heading', { level: 2, name: 'Villié-Morgon', exact: true })
    await expect
      .poll(() =>
        titre.evaluate((h) => {
          const r = h.getBoundingClientRect()
          const dessus = document.elementFromPoint(r.left + 4, r.top + r.height / 2)
          return r.top >= 0 && r.bottom <= window.innerHeight && dessus !== null && h.contains(dessus)
        }),
      )
      .toBe(true)
    // Le chemin du retour : la liste des communes revient à l'écran.
    await page.locator('section', { has: titre }).getByRole('link', { name: 'Revenir à la liste des communes' }).click()
    await expect(page).toHaveURL(/#communes$/)
    await expect(repli.locator('summary')).toBeInViewport()
  })
})

test('S485 : la pastille est peinte à la couleur de sa catégorie ; « À confirmer » est un anneau creux', async ({ page }) => {
  await page.goto('/departements/69/')
  const lire = (cat: number) =>
    page
      .locator(`article .pastille.cat-${String(cat)}`)
      .first()
      .evaluate((p, c) => {
        const r = p.getBoundingClientRect()
        const style = getComputedStyle(p)
        const temoin = document.createElement('i')
        temoin.style.color = `var(--cat-${String(c)})`
        document.body.append(temoin)
        const attendue = getComputedStyle(temoin).color
        temoin.remove()
        const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + 1)
        return {
          largeur: r.width,
          hauteur: r.height,
          fond: style.backgroundColor,
          bord: `${style.borderTopWidth} ${style.borderTopColor}`,
          attendue,
          peinte: dessus === p,
          lue: p.getAttribute('aria-hidden'),
          libelle: p.parentElement?.textContent ?? '',
        }
      }, cat)
  // Chaque catégorie pleine que la page du Rhône porte : la 4 n'y est pas toujours, la feuille la tient (pages-css.test.ts).
  const pleines: number[] = []
  for (const cat of [1, 2, 3, 4]) if ((await page.locator(`article .pastille.cat-${String(cat)}`).count()) > 0) pleines.push(cat)
  expect(pleines.length).toBeGreaterThanOrEqual(3)
  for (const cat of pleines) {
    await page.locator(`article .pastille.cat-${String(cat)}`).first().scrollIntoViewIfNeeded()
    const p = await lire(cat)
    expect(p.attendue, String(cat)).toMatch(/^rgb\(\d+, \d+, \d+\)$/)
    expect(p, String(cat)).toMatchObject({ largeur: 12, hauteur: 12, fond: p.attendue, peinte: true, lue: 'true' })
    expect(p.libelle.length).toBeGreaterThan(8)
  }
  await page.locator('article .pastille.cat-0').first().scrollIntoViewIfNeeded()
  const creux = await lire(0)
  expect(creux).toMatchObject({ largeur: 12, hauteur: 12, fond: 'rgba(0, 0, 0, 0)', bord: `2px ${creux.attendue}`, peinte: true })
})

test('S484 : sommaire déplié, axe ne relève rien sur la page du Rhône', async ({ page }) => {
  await page.goto('/departements/69/')
  await page.locator('details.sommaire summary').click()
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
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
  await deplier(page)
  const hauteurs = await page.locator('ul.colonnes a').evaluateAll((liens) => liens.map((a) => Math.round(a.getBoundingClientRect().height)))
  expect(hauteurs.length).toBeGreaterThan(90)
  expect(hauteurs.filter((h) => h < 44)).toEqual([])
})

for (const schema of ['light', 'dark'] as const) {
  test(`S442 : sommaire et département sans violation mesurable, la feuille appliquée (thème ${schema === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: schema })
    for (const chemin of ['/departements/', '/departements/69/']) {
      await page.goto(chemin)
      await deplier(page)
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
    await deplier(page)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: chemin }).toBeLessThanOrEqual(320)
    const boite = await page.locator('header a', { hasText: 'Par département' }).boundingBox()
    expect(boite?.height, chemin).toBeGreaterThanOrEqual(44)
    expect((boite?.y ?? 999) + (boite?.height ?? 0), chemin).toBeLessThan(640)
  }
})

test.describe('S408 (#377) : les données ouvertes, JavaScript coupé', () => {
  test.use({ javaScriptEnabled: false })

  test('la page dit la licence, et ses fichiers répondent sans un seul téléphone', async ({ page, request }) => {
    await page.goto('donnees/')
    await expect(page.getByRole('heading', { level: 1, name: 'Les données ouvertes' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open Database License (ODbL) 1.0' })).toBeVisible()
    await expect(page.locator('main')).toContainText('contributeurs OpenStreetMap')
    const liens = await page.locator('main a[download]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    expect(liens).toEqual(['fiches.json', 'fiches.csv', 'fiches-csv.json', 'fiches.geojson'])
    for (const f of liens) {
      const r = await request.get(`donnees/${f ?? ''}`)
      expect(r.status(), f ?? '').toBe(200)
      const texte = await r.text()
      // Le compagnon du CSV (S791) n'a pas de fiches : ses colonnes sont celles du CSV publié.
      if (f === 'fiches-csv.json') expect((JSON.parse(texte) as { colonnes: string[] }).colonnes.join(',')).toBe((await (await request.get('donnees/fiches.csv')).text()).replace(/^\uFEFF/, '').split('\r\n')[0])
      else expect(texte.length, f ?? '').toBeGreaterThan(100_000)
      expect(texte.match(/(?<!\d)0[1-9]([ .]?)\d{2}(?:\1\d{2}){3}(?!\d)/g) ?? [], f ?? '').toEqual([])
    }
    // La page tient dans 390 px (§1bis : comparée à la largeur posée).
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0)
  })
})

test('S408 : la page des données passe axe, et rien d’elle n’est précaché', async ({ page, request }) => {
  await page.goto('donnees/')
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  const sw = await (await request.get('sw.js')).text()
  expect(sw).toContain('./index.html')
  expect(sw).not.toContain('donnees/')
})

test.describe('S406 (#375) : la couverture, JavaScript coupé', () => {
  test.use({ javaScriptEnabled: false })

  test('le tableau se lit, la page ne déborde pas, et un département mène à sa page', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('couverture/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ce que la carte sait, département par département')
    const cadre = page.getByRole('region', { name: 'Par département' })
    await expect(cadre).toBeVisible()
    // La page tient dans 320 px (§1bis : comparée à la largeur posée) ; le tableau, lui, défile dans son cadre.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    expect(await cadre.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true)
    // Au clavier : le cadre prend le focus, et la flèche le fait défiler.
    await cadre.focus()
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => cadre.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0)
    await expect(cadre.getByRole('row', { name: /^France / })).toHaveCount(1)
    await cadre.getByRole('link', { name: 'Rhône (69)' }).click()
    await expect(page).toHaveURL(/departements\/69\/$/)
  })
})

test('S406 : la couverture passe axe dans les deux thèmes, et n’est pas précachée', async ({ page, request }) => {
  for (const schema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: schema })
    await page.goto('couverture/')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((v) => `${schema} ${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  }
  expect(await (await request.get('sw.js')).text()).not.toContain('couverture/index')
})

test('S617 (#49) : « Quoi de neuf ? » mène aux nouveautés du mois ; axe, 320 px, mois précédent', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await page.getByTestId('quoi-de-neuf').locator('summary').click()
  await page.getByTestId('nouveautes-du-mois').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Les nouveautés de \S+ 20\d\d$/)
  for (const schema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: schema })
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((v) => `${schema} ${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('link', { name: 'novembre 2026' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les nouveautés de novembre 2026')
  await page.locator('main .liste a').first().click()
  await expect(page).toHaveURL(/brasseries\/[^/]+\/$/)
})

test('S700 : un département mène à ses voisins ; axe, sans débordement', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.goto('/departements/29/')
  await expect(page.getByRole('heading', { level: 2, name: 'Ailleurs en région Bretagne' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => v.id)).toEqual([])
  await page.getByRole('link', { name: 'Morbihan (56)' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales : Morbihan (56)')
})

test('S728 (CA3) : au téléphone, le nom d’une brasserie et le retour aux communes offrent 44 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/departements/69/')
  // Ce qui répond au doigt, pas la boîte du lien (§1bis) : la ligne suivante la recouvrait.
  const hauteurs = (selecteur: string) =>
    page.locator(selecteur).evaluateAll((liens) =>
      liens.map((a) => {
        a.scrollIntoView({ block: 'center' })
        const r = a.getBoundingClientRect()
        const x = r.left + 4
        let n = 0
        for (let y = Math.floor(r.top) - 2; y <= Math.ceil(r.bottom) + 2; y++) if (document.elementFromPoint(x, y + 0.5) === a) n++
        return n
      }),
    )
  for (const selecteur of ['article h3 a', 'section a[href="#communes"]']) {
    const vues = await hauteurs(selecteur)
    expect(vues.length, selecteur).toBeGreaterThan(5)
    expect(Math.min(...vues), selecteur).toBeGreaterThanOrEqual(44)
  }
})
