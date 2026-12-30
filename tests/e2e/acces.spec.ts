import { readFileSync } from 'node:fs'
import { validerBrasseries } from '../../src/core/schema'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

const lues = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
const FICHES = lues.ok ? lues.brasseries : []

// S701 (#383) : sur de vraies fiches, une qui le sait et une qui ne le sait pas.
test('la fiche dit l’entrée d’après sa source ; sans source, « à confirmer »', async ({ page }) => {
  const avec = FICHES.find((b) => b.acces?.entree === 'plain-pied' && b.acces.toilettes === 'adaptees' && b.fermee === undefined)
  const sans = FICHES.find((b) => b.acces === undefined && b.cat !== 0 && b.fermee === undefined)
  if (avec?.acces === undefined || sans === undefined) throw new Error('aucune fiche pour ce test')
  await page.goto(`/#fiche=${encodeURIComponent(avec.n)}`)
  const bloc = page.getByTestId('fiche-acces')
  await expect(bloc).toContainText('Entrée de plain-pied. Toilettes adaptées.')
  await expect(bloc.getByRole('link')).toHaveAttribute('href', avec.acces.source)
  await page.goto('about:blank')
  await page.goto(`/#fiche=${encodeURIComponent(sans.n)}`)
  await expect(page.getByTestId('fiche-y-aller-titre')).toBeVisible()
  await expect(page.getByTestId('fiche-acces')).toHaveCount(0)
  await expect(page.getByTestId('fiche-acces-inconnu')).toBeVisible()
})

test.describe('à 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('S805 CA7 : sous « En bref », un renvoi mène à l’entrée et y pose le focus, sans rien en dire', async ({ page }) => {
    // Une fiche qui a tout au-dessus du renvoi : téléphone, site et horaires.
    const avec = FICHES.find((b) => b.acces !== undefined && b.fermee === undefined && b.contact?.tel !== undefined && b.contact.site !== undefined && b.horaires?.some((h) => h.nature === 'accueil'))
    if (avec === undefined) throw new Error('aucune fiche pour ce test')
    await sansTuiles(page)
    await page.goto(`/#fiche=${encodeURIComponent(avec.n)}`)
    const renvoi = page.getByTestId('renvoi-acces')
    await expect(renvoi).toHaveText('L’entrée et les toilettes, plus bas')
    // Au centième : Firefox mesure parfois 43,99997 px (S809).
    expect(Math.round(((await renvoi.boundingBox())?.height ?? 0) * 100) / 100).toBeGreaterThanOrEqual(44)
    // Il vient après l'état du moment : il ne le pousse pas (Hugo).
    expect(await page.getByTestId('fiche-en-bref').evaluate((e) => e.nextElementSibling?.getAttribute('data-testid'))).toBe('renvoi-acces')
    const titre = page.getByTestId('fiche-acces').getByRole('heading')
    await expect(titre).not.toBeInViewport()
    await renvoi.click()
    await expect(titre).toBeFocused()
    await expect
      .poll(() =>
        titre.evaluate((e) => {
          const r = e.getBoundingClientRect()
          const p = document.elementFromPoint(r.left + 10, r.top + r.height / 2)
          return r.top >= 0 && r.bottom <= window.innerHeight && p !== null && e.contains(p)
        }),
      )
      .toBe(true)
  })

  test('S805 CA7 : pas de renvoi vers « à confirmer »', async ({ page }) => {
    const sans = FICHES.find((b) => b.acces === undefined && b.cat !== 0 && b.fermee === undefined)
    if (sans === undefined) throw new Error('aucune fiche pour ce test')
    await sansTuiles(page)
    await page.goto(`/#fiche=${encodeURIComponent(sans.n)}`)
    await expect(page.getByTestId('fiche-acces-inconnu')).toBeAttached()
    await expect(page.getByTestId('renvoi-acces')).toHaveCount(0)
  })
})
