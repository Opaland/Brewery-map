import { readFileSync } from 'node:fs'
import type { Locator } from '@playwright/test'
import { enActivite } from '../../src/core/activite'
import { numerosAppelables } from '../../src/core/fiche'
import type { Brasserie } from '../../src/core/schema'
import { expect, test } from './position'
import { ouvrirFiltres, ouvrirRepliFinal, sansTuiles } from './reseau'

/**
 * S463 (#473, audit design du 26/12, N9) : trois allures de bouton, pas neuf.
 * On compare ce qui est calculé sur les boutons peints, pas le texte du CSS :
 * une règle plus loin dans le fichier qui en défait une autre se verrait ici.
 */

/** Ce qui fait l'allure d'un bouton. Le rembourrage et la marge n'en sont pas. */
function allure(bouton: Locator): Promise<Record<string, string>> {
  return bouton.evaluate((e) => {
    const s = getComputedStyle(e)
    return {
      bord: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,
      rayon: s.borderTopLeftRadius,
      fond: s.backgroundColor,
      texte: s.color,
      graisse: s.fontWeight,
      police: s.fontFamily,
    }
  })
}

test.beforeEach(async ({ page }) => {
  // La couleur de fond a une transition : coupée pour la mesure (AGENTS.md §1bis).
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

test('S463 (CA1) : les boutons secondaires ont une seule allure', async ({ page }) => {
  await ouvrirFiltres(page)
  // Un filtre actif fait paraître « Tout afficher ».
  await page.getByTestId('categorie-3').uncheck()
  const boutons = {
    'Une commune': page.getByTestId('depart-une-commune'),
    'raccourci non actif': page.locator('.raccourci-categorie[aria-pressed="false"]').first(),
    'Carte (barre du compte)': page.getByTestId('vers-carte'),
    'Tout afficher': page.getByTestId('tout-afficher'),
  }
  for (const b of Object.values(boutons)) await expect(b).toBeVisible()
  const reference = await allure(boutons['Une commune'])
  for (const [nom, b] of Object.entries(boutons)) {
    await expect.poll(() => allure(b), { message: nom }).toEqual(reference)
  }
})

test('S463 (CA2) : les boutons principaux ont une seule allure, au cuivre', async ({ page }) => {
  // Une fiche dont la note cite un numéro : le bouton « Appeler » en bloc (S382).
  const rayon = page.getByTestId('rayon')
  await rayon.fill((await rayon.getAttribute('max')) ?? '')
  // Lue dans `data/` : celle qui était écrite ici a reçu un téléphone vérifié (S570).
  const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const citee = fiches.find((b) => enActivite(b) && b.contact?.tel === undefined && numerosAppelables(b.note).length > 0)
  expect(citee, 'une fiche dont seule la note cite un numéro').toBeDefined()
  const nom = citee?.n ?? ''
  await page.getByTestId('recherche').fill(nom)
  await page.locator(`button.ligne[data-nom="${nom}"]`).click()
  await ouvrirRepliFinal(page)
  const boutons = {
    'Autour de moi': page.getByTestId('autour-de-moi'),
    'l’affichette': page.getByTestId('imprimer-affichette'),
    'Appeler (numéro cité)': page.locator('li.ouverte .bouton-appeler').first(),
  }
  for (const b of Object.values(boutons)) await expect(b).toBeVisible()
  const reference = await allure(boutons['Autour de moi'])
  // Plein : le bord a la couleur du fond.
  expect(reference.bord).toContain(reference.fond)
  for (const [nom, b] of Object.entries(boutons)) {
    await expect.poll(() => allure(b), { message: nom }).toEqual(reference)
  }
  // Et le principal ne se confond pas avec le secondaire.
  expect((await allure(page.getByTestId('depart-une-commune'))).fond).not.toBe(reference.fond)
})
