import { expect, test } from './position'
import { sansTuiles, versLaCarte } from './reseau'

/**
 * S467 (#418, choix de Cédric du 26/12 : « « Fermée » + bouton secondaire »).
 * Une brasserie fermée ne paraît que cherchée par son nom (décision #35).
 */
const NOM = 'La Voie Maltée'

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill(NOM)
})

test('l’aperçu de la carte dit « Fermée », comme la liste', async ({ page }) => {
  await versLaCarte(page)
  const point = page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)')
  await expect(point).toHaveCount(1)
  await point.click()
  const apercu = page.getByTestId('apercu-carte')
  await expect(apercu).toContainText(NOM)
  const mot = page.getByTestId('apercu-fermee')
  await expect(mot).toHaveText('Fermée')
  // Peint, pas seulement dans le DOM (§1bis).
  await expect
    .poll(() =>
      mot.evaluate((m) => {
        const r = m.getBoundingClientRect()
        const vu = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return vu !== null && m.contains(vu)
      }),
    )
    .toBe(true)
  // Fermée, elle n'est plus « À confirmer » (S600), sur le point non plus.
  await expect(apercu).not.toContainText('À confirmer')
  await expect(point).toHaveClass(/cat-fermee/)
  // La croix du marqueur est expliquée (S604).
  await expect(page.getByTestId('legende-carte').getByRole('listitem').filter({ hasText: 'Fermée' })).toHaveCount(1)
  await expect(point).toHaveAttribute('aria-label', `${NOM} — Fermée`)
  // Aucun état d'ouverture ni itinéraire depuis l'aperçu (S424, S461).
  await expect(page.getByTestId('apercu-etat')).toHaveCount(0)
  await expect(page.getByTestId('apercu-y-aller')).toHaveCount(0)
})

test('sur une fiche fermée, « Y aller » reste mais n’est plus le bouton principal', async ({ page }) => {
  await page.locator(`button.ligne[data-nom="${NOM}"]`).click()
  await expect(page.getByTestId('fiche-fermee')).toBeVisible()
  // S600 : ni « À confirmer » ni réserve sur ce qu'on peut y faire ; « Y aller » rappelle la fermeture.
  const ligne = page.locator(`button.ligne[data-nom="${NOM}"]`)
  await expect(ligne.locator('.badge')).toHaveText(/Fermée/)
  await expect(ligne).toHaveClass(/cat-fermee/)
  await expect(ligne.locator('.badge')).not.toContainText('À confirmer')
  await expect(ligne).not.toContainText('Pourquoi')
  await expect(page.getByTestId('fiche-confiance')).toHaveCount(0)
  await expect(page.getByTestId('fiche-rouverte')).toHaveAttribute('href', /issues\/new/)
  await expect(page.getByTestId('imprimer-affichette')).toHaveCount(0)
  await expect(page.getByTestId('y-aller-fermee')).toHaveText('Rappel : cette brasserie est fermée.')
  const yAller = page.getByTestId('fiche-actions').getByRole('link', { name: /Y aller/ })
  await expect(yAller).toBeVisible()
  await expect(yAller).not.toHaveClass(/bouton-principal/)
  // Ce qui est peint : le fond d'un bouton secondaire, pas le cuivre plein.
  const couleurs = await yAller.evaluate((a) => {
    const sonde = document.createElement('span')
    sonde.style.background = 'var(--blanc-carte)'
    document.body.append(sonde)
    const attendu = getComputedStyle(sonde).backgroundColor
    sonde.remove()
    return { fond: getComputedStyle(a).backgroundColor, attendu }
  })
  expect(couleurs.fond).toBe(couleurs.attendu)
})

test('sur une fiche en activité, « Y aller » reste le bouton principal', async ({ page }) => {
  await page.getByTestId('recherche').fill("Bulles d'Orge")
  await page.locator('button.ligne[data-nom="Bulles d\'Orge"]').click()
  const yAller = page.getByTestId('fiche-actions').getByRole('link', { name: /Y aller/ })
  await expect(yAller).toHaveClass(/bouton-principal/)
})
