import { readFileSync } from 'node:fs'
import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles, versLeCarnet } from './reseau'

/**
 * S398 (#348, D9) : sur des fiches réelles, chaque icône est cachée au lecteur
 * d'écran, et le lien, le bouton ou la marque qui la porte a un libellé texte
 * sans elle. Une marque de la liste est lue dans son propre span, pas dans le
 * nom de la brasserie qui la précède (revue adverse S398).
 */
async function relever(page: Page, vues: Set<string>) {
  const icones = await page.locator('svg.icone').evaluateAll((svgs) =>
    svgs.map((svg) => {
      const porteur = svg.closest('a, button, .ligne-favori, .ligne-visite, .carnet-marques > span')
      const copie = porteur?.cloneNode(true) as HTMLElement | undefined
      copie?.querySelectorAll('svg').forEach((s) => {
        s.remove()
      })
      return {
        nom: svg.getAttribute('data-icone') ?? '',
        cachee: svg.getAttribute('aria-hidden') === 'true' && svg.getAttribute('focusable') === 'false',
        libelle: (copie?.textContent ?? '').trim(),
      }
    }),
  )
  for (const icone of icones) {
    expect(icone.cachee, icone.nom).toBe(true)
    expect(icone.libelle, icone.nom).not.toBe('')
    vues.add(icone.nom)
  }
}

test('S398 : aucune icône sans libellé, sur des fiches réelles', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  const vues = new Set<string>()
  const lignes = page.locator('button.ligne')
  const total = Math.min(await lignes.count(), 12)
  for (let i = 0; i < total; i++) {
    await lignes.nth(i).click()
    await expect(page.getByTestId('bouton-favori')).toBeVisible()
    await relever(page, vues)
    if (i === 0) {
      // Le carnet, pour voir l'étoile pleine, la coche et le crayon, dans la
      // fiche comme dans la liste.
      await page.getByTestId('bouton-favori').click()
      await page.getByTestId('bouton-visite').click()
      await page.locator('.fiche-note textarea').fill('à revoir')
      await expect(page.getByTestId('marque-note')).toHaveCount(1)
      await relever(page, vues)
    }
    await page.getByTestId('refermer-fiche').click()
  }
  // L'écran « Mon carnet » (S495) : l'étoile et la coche de l'entrée, chacune
  // avec son mot ; et les trois icônes de la barre des écrans.
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-favori')).toHaveText('Favori')
  await expect(page.getByTestId('carnet-visite')).toHaveText(/^\s*Visitée le /)
  await relever(page, vues)
  // Le test ne vaut que s'il a vu ces icônes. `bieres` (Untappd) dépend des
  // fiches lues : le test de composant la tient dans tous les cas.
  for (const nom of ['favori-vide', 'favori', 'lieu', 'visite', 'note', 'partager', 'refermer', 'itineraire', 'appeler', 'site', 'liste', 'carte', 'carnet']) {
    expect([...vues], nom).toContain(nom)
  }
})

test('S737 (CA7) : le lien Untappd d’une fiche porte son icône et son libellé', async ({ page }) => {
  // La première fiche qui a ce lien, lue dans les données : écrite en dur, elle mentirait à un lot.
  const fiche = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; contact?: { untappd?: string } }[]).find(
    (b) => b.contact?.untappd !== undefined,
  )
  expect(fiche).toBeDefined()
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill(fiche?.n ?? '')
  await page.locator(`button.ligne[data-nom="${fiche?.n ?? ''}"]`).click()
  const lien = page.getByRole('link', { name: /^Untappd/ })
  await expect(lien.locator('svg[data-icone="bieres"]')).toHaveCount(1)
  const vues = new Set<string>()
  await relever(page, vues)
  expect([...vues]).toContain('bieres')
})
