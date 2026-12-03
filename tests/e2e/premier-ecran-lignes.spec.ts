import { type Locator } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirDepart, sansTuiles } from './reseau'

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

test('S401 : deux brasseries peintes dans le premier écran, « Autour de moi » proposé d’emblée', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  const lignes = page.locator('button.ligne')
  await expect(lignes.nth(1)).toBeAttached()
  await expect.poll(() => peinte(lignes.nth(0))).toBe(true)
  await expect.poll(() => peinte(lignes.nth(1))).toBe(true)
  // « Autour de moi » d'emblée (S21), après la phrase sur la position (S8).
  const autour = page.getByTestId('autour-de-moi')
  await expect.poll(() => peinte(autour)).toBe(true)
  const phrase = page.getByTestId('depart').locator('.confidentialite summary')
  const haut = (l: Locator) => l.evaluate((e) => e.getBoundingClientRect().top)
  expect(await haut(phrase)).toBeLessThan(await haut(autour))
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

test('S401 : « Une commune » ouvre le champ, y met le focus, et le replie au choix', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  const bouton = page.getByTestId('depart-une-commune')
  await expect(bouton).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('commune-depart')).toBeHidden()
  await bouton.click()
  await expect(bouton).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByTestId('commune-depart')).toBeFocused()
  await page.getByTestId('commune-depart').fill('Lyon')
  await page.getByRole('option', { name: /^Lyon/ }).first().click()
  await expect(page.getByTestId('depart')).toContainText('Point de départ : Lyon')
  await expect(bouton).toHaveAttribute('aria-expanded', 'false')
  await expect(bouton).toBeFocused()
  // Un départ choisi : le bloc tient sur sa légende et une rangée.
  await expect(page.getByTestId('revenir-brignais')).toBeVisible()
  // Rouvrir pour changer.
  await ouvrirDepart(page)
  await expect(page.getByTestId('commune-depart')).toBeVisible()
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US' })
  test('S401 : « A town » et « Install »', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await expect(page.getByTestId('depart-une-commune')).toHaveText('A town')
    await expect(page.locator('.entete .installer-repli summary').first()).toHaveText('Install the app')
  })
})
