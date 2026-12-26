import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/**
 * S411 (#380, première partie) : les pages par département écrites au build
 * (`src/core/pages-departement.ts`). Elles se lisent sans JavaScript, ne
 * demandent rien hors du site, et mènent à l'application.
 */
test.describe('JavaScript coupé', () => {
  test.use({ javaScriptEnabled: false })

  test('CA7 : la page du Rhône liste ses brasseries, et rien ne part hors du site', async ({ page }) => {
    const demandes: string[] = []
    const console_: string[] = []
    page.on('request', (r) => demandes.push(r.url()))
    page.on('console', (m) => console_.push(m.text()))
    await page.goto('/d/69/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rhône (69) : brasseries artisanales')
    await expect(page.getByRole('link', { name: 'Ninkasi Brignais', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: /Acheter et consommer sur place/ })).toBeVisible()
    await expect(page.getByText('à consommer avec modération')).toBeVisible()
    // La feuille de style est appliquée : sans elle, le bouton serait un lien nu.
    const bouton = page.getByRole('link', { name: 'Ouvrir ce département dans l’application' })
    await expect(bouton).toHaveCSS('border-radius', '999px')
    const site = new URL(page.url()).origin
    expect(demandes.filter((u) => new URL(u).origin !== site)).toEqual([])
    // Un refus de la politique de sécurité s'écrit dans la console.
    expect(console_.filter((t) => /Content Security Policy|Refused to/i.test(t))).toEqual([])
  })

  test('CA6 : le sommaire mène à chaque département', async ({ page }) => {
    await page.goto('/d/')
    await page.getByRole('link', { name: 'Rhône (69)' }).click()
    await expect(page).toHaveURL(/\/d\/69\/$/)
    await page.getByRole('link', { name: 'Tous les départements' }).click()
    await expect(page).toHaveURL(/\/d\/$/)
  })

  test('CA12 : sans JavaScript, l’accueil mène au sommaire', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /département par département/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales par département')
  })
})

test.describe('vers l’application', () => {
  test.beforeEach(async ({ page }) => {
    await sansTuiles(page)
  })

  test('CA7 : aucune violation de la politique de sécurité, données structurées lisibles', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __violations: string[] }
      w.__violations = []
      document.addEventListener('securitypolicyviolation', (e) => {
        w.__violations.push(`${e.violatedDirective} ${e.blockedURI}`)
      })
    })
    await page.goto('/d/73/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Savoie (73)')
    const donnees = await page.evaluate(
      () => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}') as { '@type'?: string; numberOfItems?: number },
    )
    expect(donnees['@type']).toBe('ItemList')
    expect(donnees.numberOfItems).toBe(await page.locator('main li').count())
    expect(await page.evaluate(() => (window as unknown as { __violations: string[] }).__violations)).toEqual([])
  })

  for (const [nom, adresse] of [['une page de département', '/d/69/'], ['le sommaire', '/d/']] as const) {
    for (const theme of ['light', 'dark'] as const) {
      test(`${nom}, thème ${theme} : axe sans violation, liens d’au moins 44 px, rien ne déborde`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme })
        await page.goto(adresse)
        const axe = await new AxeBuilder({ page }).analyze()
        expect(axe.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
        // Un lien est une cible (WCAG 2.5.5), sauf dans la phrase d'un
        // paragraphe. Le nom d'une brasserie, suivi de son adresse dans le
        // même élément de liste, reste une cible : la règle « d'autres mots
        // autour » d'`accessibilite.spec.ts` l'aurait laissé passer (vu à la
        // mutation, §1).
        const petits = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLAnchorElement>('a[href]')]
            .filter((a) => !(a.parentElement instanceof HTMLParagraphElement && /\p{L}{2,}/u.test(a.parentElement.textContent.replace(a.textContent, ''))))
            .map((a) => ({ nom: a.textContent.slice(0, 30), r: a.getBoundingClientRect() }))
            .filter(({ r }) => r.height < 43.5 || r.width < 43.5)
            .map(({ nom, r }) => `${nom} ${String(Math.round(r.width))}×${String(Math.round(r.height))}`),
        )
        expect(petits).toEqual([])
        // La largeur posée, pas `innerWidth`, qui s'élargit au contenu (§1bis).
        const largeur = page.viewportSize()?.width ?? 0
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
      })
    }
  }

  test('CA8 : « Ouvrir ce département » ouvre l’application sur la Savoie, puis l’adresse redevient propre', async ({ page }) => {
    await page.goto('/d/73/')
    await page.getByRole('link', { name: 'Ouvrir ce département dans l’application' }).click()
    await expect(page.getByTestId('compte')).toContainText('dans le département 73 · Savoie')
    await expect(page.getByTestId('departement')).toHaveValue('73')
    // Le menu qui permet d'en sortir est sous les yeux, pas dans un repli fermé.
    await expect(page.getByTestId('departement')).toBeVisible()
    const lieux = await page.locator('.ligne-lieu').allTextContents()
    expect(lieux.length).toBeGreaterThan(0)
    expect(lieux.every((t) => t.includes('(73)'))).toBe(true)
    await expect.poll(() => page.evaluate(() => window.location.search)).toBe('')
  })

  test('CA8 : un département inconnu est ignoré', async ({ page }) => {
    await page.goto('/?dep=ZZ')
    await expect(page.getByTestId('compte')).not.toContainText('dans le département')
    await expect(page.locator('button.ligne').first()).toBeVisible()
  })

  test('CA9 : le nom d’une brasserie ouvre sa fiche dans l’application', async ({ page }) => {
    await page.goto('/d/69/')
    await page.getByRole('link', { name: 'Ninkasi Brignais', exact: true }).click()
    await expect(page.locator('button.ligne[data-nom="Ninkasi Brignais"]')).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByTestId('fiche')).toBeVisible()
  })

  test('CA12 : le pied de page de l’application mène au sommaire des départements', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('par-departement').getByRole('link').click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales par département')
  })
})
