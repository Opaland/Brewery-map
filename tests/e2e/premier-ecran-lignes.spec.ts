import { type Locator } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/**
 * S401 (#341, D2) : à 390 × 844, Marie lit une brasserie sans faire défiler.
 * Deux lignes de résultat sont peintes au-dessus de la barre du compte.
 */
test.use({ viewport: { width: 390, height: 844 } })

/** Un point du haut de l'élément est-il peint par lui, au-dessus de la barre ? */
const peinte = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect()
    const barre = document.querySelector('.barre-compte')?.getBoundingClientRect().top ?? window.innerHeight
    const y = r.top + 8
    if (y <= 0 || y >= Math.min(barre, window.innerHeight)) return false
    const p = document.elementFromPoint(r.left + r.width / 2, y)
    return p !== null && e.contains(p)
  })

test('S401 : deux brasseries peintes dans le premier écran', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  const lignes = page.locator('button.ligne')
  await expect(lignes.nth(1)).toBeAttached()
  await expect.poll(() => peinte(lignes.nth(0))).toBe(true)
  await expect.poll(() => peinte(lignes.nth(1))).toBe(true)
  // D'où partent les distances se lit sans l'invitation retirée (Marie) :
  // la barre du compte, peinte, nomme Brignais.
  await expect(page.getByTestId('compte')).toContainText('Brignais')
  await expect
    .poll(() =>
      page.getByTestId('compte').evaluate((e) => {
        const r = e.getBoundingClientRect()
        const p = document.elementFromPoint(r.left + 20, r.top + r.height / 2)
        return r.bottom <= window.innerHeight && p !== null && e.contains(p)
      }),
    )
    .toBe(true)
  // L'en-tête tient sur une ligne, et la phrase d'accroche n'est pas peinte
  // (boîte de 1 px) mais reste lue par le lecteur d'écran (revue adverse S401).
  expect(await page.locator('.entete').evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(72)
  expect(await page.locator('.entete .sous-titre').evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(1)
  // La phrase d'accroche reste lue par le lecteur d'écran.
  await expect(page.locator('.entete .sous-titre')).toHaveText(/brasseries artisanales/)
  await expect(page.locator('.entete .installer-repli summary, .entete [data-testid="bouton-installer"]').first()).toHaveText(
    'Installer l’application',
  )
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('S401 : « Change » et « Install »', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await expect(page.getByTestId('changer-depart')).toHaveText('Change')
    await expect(page.locator('.entete .installer-repli summary').first()).toHaveText('Install the app')
  })
})
