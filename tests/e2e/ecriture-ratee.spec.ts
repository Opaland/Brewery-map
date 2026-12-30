import { attendreGarde, faireDeLaPlace, lireGarde, remplirLAppareil } from './garde'
import { type Page } from '@playwright/test'
import { VERSION_PREFERENCES } from '../../src/core/preferences'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/** S801 (#629) : ce qui ne s'écrit pas se dit, une fois, à toute taille d'écran et de texte. */
const alerte = (page: Page) => page.getByRole('status').getByTestId('alerte-ecriture')
/** Peint, pas seulement « visible » (AGENTS.md §1bis). */
const attendrePeinte = (page: Page) =>
  expect
    .poll(() =>
      alerte(page).evaluate((e) => {
        const r = e.getBoundingClientRect()
        return r.top >= 0 && r.bottom <= window.innerHeight && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 20))
      }),
    )
    .toBe(true)

for (const [largeur, hauteur, texte] of [
  [412, 839, 100],
  [320, 568, 100],
  [360, 640, 200],
  [1280, 720, 100],
] as const) {
  test(`CA1, CA2 : appareil plein, ${String(largeur)} × ${String(hauteur)}, texte à ${String(texte)} % : dit une fois, sans prendre le focus ; la place faite, tout est gardé`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await sansTuiles(page)
    await page.goto('/')
    await page.addStyleTag({ content: `html { font-size: ${String(texte)}% !important; }` })
    await page.locator('button.ligne').first().click()
    const nom = (await page.locator('button.ligne').first().getAttribute('data-nom')) ?? ''
    await expect(page.getByTestId('ma-note')).toBeVisible()
    await remplirLAppareil(page)
    const avant = await lireGarde(page)

    await page.getByTestId('ma-note').pressSequentially('bon')
    await expect(alerte(page)).toContainText('n’a pas pu garder ce changement : il sera oublié en fermant la page')
    await expect(page.getByTestId('ma-note')).toBeFocused()
    await attendrePeinte(page)
    expect(await lireGarde(page)).toEqual(avant)

    // Un second geste s'annonce ; l'alerte reste, tant que rien ne s'écrit.
    await page.getByTestId('bouton-favori').click()
    await expect(page.getByTestId('annonce')).toContainText('ajoutée à vos favoris')
    await attendrePeinte(page)
    // Fermée, elle ne revient pas à chaque échec.
    await alerte(page).getByRole('button', { name: 'Fermer' }).click()
    await page.getByTestId('ma-note').pressSequentially('n')
    // `lireGarde` passe après l'écriture ratée : même magasin, dans l'ordre.
    expect(await lireGarde(page)).toEqual(avant)
    // Une alerte en trop viendrait après l'écriture : lui en laisser le temps.
    await page.waitForTimeout(300)
    await expect(alerte(page)).toHaveCount(0)

    await faireDeLaPlace(page)
    await page.getByTestId('ma-note').pressSequentially('e')
    await expect(page.getByTestId('annonce')).toContainText('garde de nouveau vos changements, les derniers compris')
    await attendreGarde(page, { favoris: [nom], notes: [{ nom, texte: 'bonne' }] })
  })
}

test('CA1 : la place faite puis reprise, un nouvel échec se redit, même après une sauvegarde ouverte entre les deux', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.locator('button.ligne').first().click()
  await expect(page.getByTestId('bouton-favori')).toBeVisible()
  await remplirLAppareil(page)
  await page.getByTestId('bouton-favori').click()
  await expect(alerte(page)).toBeVisible()
  await faireDeLaPlace(page)
  await page.getByTestId('fichier-sauvegarde').setInputFiles({
    name: 's.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ application: 'mousse-de-poche', version: 1, enregistreeLe: '2026-10-17', preferences: { version: VERSION_PREFERENCES, favoris: ['Caribrew'], notes: [] } })),
  })
  await expect(alerte(page)).toHaveCount(0)
  await remplirLAppareil(page)
  await page.getByTestId('bouton-favori').click()
  await expect(alerte(page)).toBeVisible()
})
