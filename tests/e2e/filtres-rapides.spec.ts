import type { Locator } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/** S618 (#465, P5) : « Ouvert », « Boire sur place » et « Acheter » à un toucher, repli fermé. */
// Samedi 26/09/2026, 18 h 30 à Paris : Ninkasi Brignais est ouvert.
const SAMEDI_SOIR = new Date('2026-09-26T16:30:00Z')

// Le même samedi à 11 h : Ninkasi Brignais est ouvert, Caribrew n'ouvre qu'à 15 h.
const SAMEDI_MATIN = new Date('2026-09-26T09:00:00Z')
const FERMEE = 'Caribrew'

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.clock.setFixedTime(SAMEDI_SOIR)
})

const peint = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect()
    return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
  })

for (const largeur of [360, 390, 1280]) {
  test(`CA1 : à ${String(largeur)} px, les trois sur une rangée, repli fermé`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 740 })
    await page.goto('/')
    // Sur ordinateur, le repli s'ouvre de lui-même (S565).
    if (largeur < 900) await expect(page.getByTestId('plus-de-filtres')).not.toHaveAttribute('open')
    const trois = page.getByRole('group', { name: 'Filtres rapides' }).getByRole('button')
    await expect(trois).toHaveText(['Ouvert', 'Boire sur place', 'Acheter'])
    const hauts = new Set<number>()
    for (const b of await trois.all()) {
      expect(await peint(b)).toBe(true)
      const r = await b.boundingBox()
      expect(r?.height).toBeGreaterThanOrEqual(44)
      hauts.add(Math.round(r?.y ?? -1))
    }
    expect(hauts.size).toBe(1)
  })
}

test('CA2 : « Ouvert » filtre, s’accorde avec « Quand ? », et se défait d’un second toucher', async ({ page }) => {
  await page.clock.setFixedTime(SAMEDI_MATIN)
  await page.goto('/')
  const lignes = page.locator('button.ligne')
  await expect(lignes.first()).toBeVisible()
  const avant = await page.getByTestId('compte').textContent()
  // Présente avant, retirée ensuite : ses horaires la disent fermée ce soir-là.
  const fermee = lignes.filter({ hasText: FERMEE })
  await expect(fermee).toHaveCount(1)
  const ouvert = page.getByRole('button', { name: 'Ouvert maintenant' })
  await expect(ouvert).toHaveAttribute('aria-pressed', 'false')
  await ouvert.click()
  await expect(ouvert).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('compte')).not.toHaveText(avant ?? '')
  await expect(fermee).toHaveCount(0)
  await expect(lignes.first()).toContainText(/ouvert/i)
  // Le même état, lu dans le repli, et rendu par lui.
  await page.getByTestId('plus-de-filtres-resume').click()
  await expect(page.getByRole('radio', { name: 'Maintenant' })).toBeChecked()
  await page.getByRole('radio', { name: 'Ce soir' }).check()
  await expect(ouvert).toHaveAttribute('aria-pressed', 'false')
  await ouvert.click()
  await ouvert.click()
  await expect(page.getByRole('radio', { name: 'Peu importe' })).toBeChecked()
  await expect(page.getByTestId('compte')).toHaveText(avant ?? '')
})

test('CA4 : « Boire sur place » dit ce qu’il laisse de côté, repli fermé', async ({ page }) => {
  await page.goto('/')
  const note = page.getByTestId('categories-sans-a-confirmer')
  await expect(note).toHaveCount(0)
  await page.getByTestId('raccourci-surPlace').click()
  await expect(page.getByTestId('plus-de-filtres')).not.toHaveAttribute('open')
  await expect.poll(() => peint(note)).toBe(true)
})

test('CA2 : quand « Ouvert » écarte tout, le message dit de le retoucher, repli fermé', async ({ page }) => {
  await page.clock.setFixedTime(SAMEDI_MATIN)
  await page.goto('/')
  await page.getByTestId('recherche').fill(FERMEE)
  await page.getByRole('button', { name: 'Ouvert maintenant' }).click()
  await expect(page.getByTestId('compte')).toContainText('Touchez de nouveau « Ouvert » pour les revoir.')
})

test('CA3 : un raccourci gardé ne rouvre pas le repli à la visite suivante', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.goto('/')
  const bouton = page.getByTestId('raccourci-surPlace')
  await bouton.click()
  await expect(bouton).toHaveAttribute('aria-pressed', 'true')
  // L'écriture en base suit le geste sans rien montrer : rien à guetter à l'écran.
  await page.waitForTimeout(500)
  await page.reload()
  await expect(bouton).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('plus-de-filtres')).not.toHaveAttribute('open')
})
