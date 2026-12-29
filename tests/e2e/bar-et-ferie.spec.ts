import { type Locator } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/** Peint, et non seulement présent (AGENTS.md §1bis). */
const peint = (cible: Locator) =>
  cible.evaluate((e) => {
    e.scrollIntoView({ block: 'center', behavior: 'instant' })
    const r = e.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.width > 0 && r.height > 0 && dessus !== null && (e.contains(dessus) || dessus.contains(e))
  })

/** S742 (#551) : La Rochoise le 31/12 à 15 h, bar fermé pour les fêtes, boutique ouverte. */
test('« En bref » dit le bar fermé et la boutique ouverte, une seule fois chacun', async ({ page }) => {
  await sansTuiles(page)
  await page.clock.setFixedTime(new Date('2026-12-31T14:00:00Z'))
  await page.goto('/')
  await page.getByTestId('recherche').fill('La Rochoise')
  await page.locator('button.ligne', { hasText: 'Brasserie La Rochoise' }).click()
  const bar = page.getByTestId('en-bref-maintenant')
  const vente = page.getByTestId('en-bref-maintenant-vente')
  await expect(bar).toContainText('accueil du public : fermé')
  await expect(vente).toContainText('vente : ouvert jusqu’à 19 h')
  await expect.poll(() => peint(vente)).toBe(true)
  // Le tableau ne redit pas l'état de la vente (S312).
  await expect(page.getByTestId('horaires-maintenant')).toHaveCount(0)
})

/** S744 (#552) : le 1er janvier 2027 à 15 h. */
test('un jour férié, une phrase en tête des ouvertes', async ({ page }) => {
  await sansTuiles(page)
  await page.clock.setFixedTime(new Date('2027-01-01T14:00:00Z'))
  await page.goto('/')
  await ouvrirFiltres(page)
  await page.getByTestId('moment-maintenant').check()
  const phrase = page.getByTestId('groupe-ferie')
  await expect(phrase).toHaveText(/^Jour de l’an, jour férié : les horaires de ces brasseries sont sous réserve/)
  await expect.poll(() => peint(phrase)).toBe(true)
  // S786 (#614) : pendant les fêtes, l'autre phrase vient avant.
  const fetes = page.getByTestId('groupe-fetes')
  await expect(fetes).toHaveText('Pendant les fêtes, beaucoup ferment sans l’annoncer : appelez avant.')
  await expect.poll(() => peint(fetes)).toBe(true)
  await expect(page.locator('[data-testid="groupe-fetes"] + [data-testid="groupe-ferie"]')).toHaveCount(1)
})

test('un jour ordinaire, aucune phrase de férié', async ({ page }) => {
  await sansTuiles(page)
  await page.clock.setFixedTime(new Date('2026-10-24T14:00:00Z'))
  await page.goto('/')
  await ouvrirFiltres(page)
  await page.getByTestId('moment-maintenant').check()
  await expect(page.getByTestId('groupe-ouvertes')).toBeVisible()
  await expect(page.getByTestId('groupe-ferie')).toHaveCount(0)
  await expect(page.getByTestId('groupe-fetes')).toHaveCount(0)
})
