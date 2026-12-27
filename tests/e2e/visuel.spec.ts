import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles, versLaCarte, versLeCarnet } from './reseau'

/**
 * S240 : ce qui est peint, sur cinq écrans figés. Hors de la porte
 * (`PW_VISUEL=1` seulement, voir playwright.config.ts).
 *
 * Les références sont celles du runner CI (workflow « Références
 * visuelles ») : produites dans le conteneur, elles différaient d'environ
 * 10 % des pixels en CI (polices, lissage ; mesuré le 17/10). En local, ce
 * test échoue donc par construction : on le lance en CI.
 *
 * Figé : heure posée (« ouvert maintenant » et la date du carnet en
 * dépendent), thème clair, animations coupées, aucune tuile.
 */
const INSTANT = new Date('2026-10-17T15:00:00+02:00')

// Comparaison serrée : la tolérance par défaut de Playwright (0,2 d'écart de
// couleur par pixel) laissait passer une couleur de texte changée
// (`--encre-douce`, alors #5f5447, → #5f5457 : 5 écrans verts ; en exact, 4 rouges, la
// carte ne l'emploie pas) (S240, §2).
//
// Pas tout à fait exacte depuis S464 (#495) : sur la même machine, le lissage
// des coins arrondis varie d'un niveau de couleur sur 255 d'une exécution à
// l'autre, et le test rougissait sans changement d'écran (deux fois le
// 26/12). Mesuré avec le comparateur de Playwright : à 0,01, ce bruit passe,
// et un texte décalé de 16 niveaux de bleu (le cas de S240) reste rouge, de 8
// niveaux aussi ; de 4 niveaux, non. Écartés : 0,02 (8 niveaux passent) et
// `maxDiffPixels` (un vrai pixel déplacé passerait). Table : docs/stories/S464.md.

/**
 * La barre du compte, collée en bas (au-dessus de la barre des écrans depuis
 * S495, qui, fixée, reste dans l'image), est peinte par-dessus
 * la page qui défile, et le bord droit du bouton varie de 13 à 15 pixels
 * d'une exécution à l'autre sur la même machine, du temps du bouton « Carte » (revue adverse S240 : 2
 * rouges sur 8 ; couper le flou n'y changeait rien, 8 rouges sur 10). Elle
 * est masquée dans les écrans pleins ; son texte et sa place sont tenus par
 * les e2e (uiux.spec.ts, raccourcis.spec.ts).
 */
const exact = (page: Page) => ({ threshold: 0.01, maxDiffPixels: 0, mask: [page.locator('.barre-compte')] })

async function ouvrir(page: Page): Promise<void> {
  await page.clock.setFixedTime(INSTANT)
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test('la liste', async ({ page }) => {
  await ouvrir(page)
  await expect(page).toHaveScreenshot('liste.png', exact(page))
})

test('une fiche ouverte', async ({ page }) => {
  await ouvrir(page)
  const ligneCaribrew = page.locator('button.ligne', { hasText: 'Caribrew' })
  await ligneCaribrew.click()
  await expect(ligneCaribrew).toHaveAttribute('aria-expanded', 'true')
  // L'écran tel que la personne le voit, fiche en haut : capturer l'élément
  // seul le faisait défiler sous le compte collant, qui le coupait au milieu.
  await ligneCaribrew.evaluate((e) => {
    e.scrollIntoView({ block: 'start' })
  })
  await expect(page).toHaveScreenshot('fiche.png', exact(page))
})

test('la carte sans tuiles', async ({ page }) => {
  await ouvrir(page)
  await versLaCarte(page)
  const carte = page.getByTestId('carte')
  await expect(carte.locator('.maplibregl-marker').first()).toBeVisible()
  await expect(carte).toHaveScreenshot('carte.png', exact(page))
})

test('le carnet', async ({ page }) => {
  await ouvrir(page)
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-visite').click()
  await page.getByTestId('bouton-favori').click()
  // L'écran « Mon carnet » (S495), en entier : son entrée, ce qu'il garde, et
  // la barre des écrans dessous.
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-entree')).toHaveCount(1)
  await page.evaluate(() => {
    window.scrollTo(0, 0)
  })
  await expect(page).toHaveScreenshot('carnet.png', exact(page))
})

test('la liste à 200 % de texte', async ({ page }) => {
  await ouvrir(page)
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await expect(page).toHaveScreenshot('liste-200.png', exact(page))
})
