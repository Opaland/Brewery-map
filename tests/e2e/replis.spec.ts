import type { Locator } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles, versLeCarnet } from './reseau'

/**
 * S465 (#473, audit design du 26/12, N9) : un seul repli, un seul bord de
 * champ. On compare ce qui est calculé sur les éléments peints.
 */

/** La boîte d'un titre de repli. La graisse, la couleur et la taille peuvent différer (story S465). */
function boite(titre: Locator): Promise<Record<string, string>> {
  return titre.evaluate((e) => {
    const s = getComputedStyle(e)
    return {
      rembourrage: `${s.paddingTop} ${s.paddingRight} ${s.paddingBottom} ${s.paddingLeft}`,
      ligne: s.lineHeight,
      hauteurMin: s.minHeight,
      affichage: s.display,
      curseur: s.cursor,
    }
  })
}

/** Ce qui fait l'habillage d'un champ. */
function habillage(champ: Locator): Promise<Record<string, string>> {
  return champ.evaluate((e) => {
    const s = getComputedStyle(e)
    return {
      bord: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,
      rayon: s.borderTopLeftRadius,
      fond: s.backgroundColor,
    }
  })
}

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

test('S465 (CA1) : les titres de repli ont une seule boîte', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await ouvrirFiltres(page)
  const titres = {
    'Plus de filtres': page.getByTestId('plus-de-filtres-resume'),
    'Quoi de neuf ?': page.getByTestId('quoi-de-neuf').locator('summary'),
    'le stockage': page.getByTestId('stockage-details').locator('summary'),
    'la fin de la fiche': page.getByTestId('fiche-repli-final').locator('summary'),
  }
  // Le repli du stockage est dans l'écran « Mon carnet » (S495) : chacun est vu sur son écran.
  for (const [nom, t] of Object.entries(titres)) if (nom !== 'le stockage') await expect(t).toBeVisible()
  const reference = await boite(titres['Plus de filtres'])
  await versLeCarnet(page)
  await expect(titres['le stockage']).toBeVisible()
  expect(reference.hauteurMin).toBe('44px')
  for (const [nom, t] of Object.entries(titres)) {
    await expect.poll(() => boite(t), { message: nom }).toEqual(reference)
  }
})

test('S465 : à 200 % de texte, les lignes d’un titre de repli ne se chevauchent pas', async ({ page }) => {
  // Revue adverse S465 : 20 px de ligne fixes sous un texte de 30 px, et la
  // phrase de confidentialité (deux à quatre lignes) se recouvrait.
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await page.locator('button.ligne').first().click()
  await ouvrirFiltres(page)
  const titres = page.locator('summary:visible')
  await expect.poll(() => titres.count()).toBeGreaterThanOrEqual(4)
  const serres = await titres.evaluateAll((liste) =>
    liste
      .map((e) => {
        const s = getComputedStyle(e)
        return { texte: e.textContent.slice(0, 30), ligne: parseFloat(s.lineHeight), police: parseFloat(s.fontSize) }
      })
      .filter((x) => !(x.ligne >= x.police * 1.2)),
  )
  expect(serres).toEqual([])
})

// Une garde, pas une preuve : à une densité d'écran émulée (celle des projets
// Playwright), Chromium calcule « 1px » pour un bord de 1 px comme de 1,5 px
// (mesuré le 26/12 à 1, 2, 2,625 et 3 pixels par point). Ce test ne voit donc
// pas l'épaisseur ; elle est tenue par `tests/unit/replis-css.test.ts`, qui lit
// la règle. Lancé avec `--force-device-scale-factor=2`, le navigateur la
// calculerait (revue adverse S465), au prix d'un navigateur à part pour ce
// seul test : écarté. Ici : la couleur du bord, le rayon et le fond.
test('S465 (CA3, garde) : la note a la couleur de bord, le rayon et le fond des autres champs', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  const champs = {
    'la recherche': page.getByTestId('recherche'),
    'la note': page.locator('li.ouverte .fiche-note textarea'),
  }
  for (const c of Object.values(champs)) await expect(c).toBeVisible()
  const reference = await habillage(champs['la recherche'])
  for (const [nom, c] of Object.entries(champs)) {
    await expect.poll(() => habillage(c), { message: nom }).toEqual(reference)
  }
})
