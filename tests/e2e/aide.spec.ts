import { expect, test } from './position'
import type { Page } from '@playwright/test'

/** S610 (#345) : une aide en un seul endroit. */

async function ouvrirUneFiche(page: Page) {
  await page.goto('/#fiche=' + encodeURIComponent('Ninkasi Brignais'))
  await expect(page.getByTestId('fiche')).toBeVisible()
}

test('CA1, CA3 : « Aide » ouvre six entrées ; Échap referme et rend le focus', async ({ page }) => {
  await page.goto('/')
  const bouton = page.getByTestId('bouton-aide')
  await bouton.click()
  const aide = page.getByRole('dialog', { name: 'Aide' })
  await expect(aide.getByRole('heading', { level: 3 })).toHaveText([
    'L’application',
    'Ce qu’on peut y faire',
    'Peut-on s’y fier ?',
    'Les horaires',
    'Votre vie privée',
    'Corriger une fiche',
  ])
  await page.keyboard.press('Escape')
  await expect(aide).toHaveCount(0)
  await expect(bouton).toBeFocused()
  // Et une seconde fois, par le bouton de la fenêtre.
  await bouton.click()
  await page.getByTestId('aide-fermer').click()
  await expect(aide).toHaveCount(0)
  await expect(bouton).toBeFocused()
})

test('CA2, CA3 : depuis une fiche, l’aide s’ouvre à la bonne entrée, et la fiche reste ouverte', async ({ page }) => {
  await ouvrirUneFiche(page)
  for (const [entree, titre] of [
    ['categories', 'Ce qu’on peut y faire'],
    ['fiabilite', 'Peut-on s’y fier ?'],
  ] as const) {
    const bouton = page.getByTestId('fiche').getByTestId(`aide-${entree}`)
    await bouton.click()
    const h = page.getByRole('dialog').getByRole('heading', { name: titre })
    await expect(h).toBeFocused()
    await expect(h).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(bouton).toBeFocused()
    // Échap ferme l'aide, pas la fiche dessous (S453).
    await expect(page.getByTestId('fiche')).toBeVisible()
  }
})

test('CA7 : le pied de page n’explique plus, il garde licences, mention et liens', async ({ page }) => {
  await page.goto('/')
  const pied = page.locator('footer')
  await expect(pied).not.toContainText('Distances à vol d’oiseau')
  await expect(pied).not.toContainText('Une erreur sur une fiche ?')
  for (const id of ['sources-fiches', 'sources-osm', 'sources-communes', 'mention-alcool', 'signaler-absente', 'lien-departements']) {
    await expect(pied.getByTestId(id)).toBeVisible()
  }
})

test('CA3 : « retour » referme l’aide avec la fiche, et le focus va à « Aide »', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('liste').getByRole('button').first().click()
  await page.getByTestId('fiche').getByTestId('aide-categories').click()
  await expect(page.getByTestId('aide')).toBeVisible()
  await page.goBack()
  await expect(page.getByTestId('aide')).toHaveCount(0)
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await expect(page.getByTestId('bouton-aide')).toBeFocused()
})
