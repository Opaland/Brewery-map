import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/**
 * S435, Hugo : « Ouvertes maintenant » ne garde que les brasseries dont les
 * horaires publiés couvrent cette minute, et dit combien de fiches il peut
 * juger. Brasserie Stéphanoise : vente le samedi, 14 h – 18 h 30. La Bière
 * des Loups : aucun horaire publié.
 */
test('le filtre garde une brasserie ouverte à cette heure, écarte une fiche sans horaires, et le dit', async ({ page }) => {
  await sansTuiles(page)
  // Samedi 24/10, 16 h à Paris.
  await page.clock.setFixedTime(new Date('2026-10-24T14:00:00Z'))
  await page.goto('/')
  await ouvrirFiltres(page)
  await expect(page.getByTestId('maintenant-aide')).toHaveText(/^Seules \d+ brasseries sur \d+ disent si elles sont ouvertes à cette heure\.$/)
  await page.getByTestId('maintenant').check()
  await expect(page.getByTestId('plus-de-filtres-resume')).toContainText('1 filtre actif : ouvertes maintenant')
  // Chaque ligne gardée dit qu'elle est ouverte : le filtre et la ligne lisent la même règle.
  const lignes = page.locator('button.ligne')
  await expect(lignes.first()).toBeVisible()
  await expect
    .poll(() => lignes.evaluateAll((ls) => ls.length > 0 && ls.every((l) => /ouverte? (au public )?maintenant/i.test(l.textContent))))
    .toBe(true)
  const recherche = page.getByTestId('recherche')
  await recherche.fill('stéphanoise')
  await expect(page.locator('button.ligne', { hasText: 'Brasserie Stéphanoise' })).toHaveCount(1)
  await recherche.fill('bière des loups')
  await expect(lignes).toHaveCount(0)
  // La liste vide dit la cause, et comment en sortir.
  await expect(page.getByTestId('compte')).toContainText('n’est annoncée ouverte à cette heure dans ses horaires publiés. Décochez « Ouvertes maintenant »')
  await page.getByTestId('maintenant').uncheck()
  await expect(page.locator('button.ligne', { hasText: 'La Bière des Loups' })).toHaveCount(1)
  // Pas gardé d'une visite à l'autre : l'heure change (CA4).
  await page.getByTestId('maintenant').check()
  await page.reload()
  await ouvrirFiltres(page)
  await expect(page.getByTestId('maintenant')).not.toBeChecked()
})

/** Revue adverse S435 : au tic de la minute, la fiche qu'on lit ne disparaît pas. */
test('la brasserie dont la fiche est ouverte reste à l’écran quand elle ferme ; refermée, elle sort', async ({ page }) => {
  await sansTuiles(page)
  // Samedi 24/10, 18 h 29 à Paris : la vente de la Stéphanoise ferme à 18 h 30.
  await page.clock.install({ time: new Date('2026-10-24T16:29:00Z') })
  await page.goto('/')
  await ouvrirFiltres(page)
  await page.getByTestId('recherche').fill('stéphanoise')
  await page.getByTestId('maintenant').check()
  const ligne = page.locator('button.ligne', { hasText: 'Brasserie Stéphanoise' })
  await expect(ligne).toHaveCount(1)
  await ligne.click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await page.clock.runFor(2 * 60_000)
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(ligne).toContainText('Vente fermée maintenant')
  await page.getByTestId('refermer-fiche').click()
  await expect(ligne).toHaveCount(0)
})

/** Revue adverse S435 : les deux filtres d'horaires cochés, la liste vide nomme le filtre. */
test('« ce week-end » et « maintenant » cochés ensemble : la liste vide dit quoi décocher', async ({ page }) => {
  await sansTuiles(page)
  await page.clock.setFixedTime(new Date('2026-10-24T14:00:00Z'))
  await page.goto('/')
  await ouvrirFiltres(page)
  await page.getByTestId('week-end').check()
  await page.getByTestId('maintenant').check()
  await page.getByTestId('recherche').fill('bière des loups')
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('Décochez « Ouvertes maintenant »')
})

test('une brasserie fermée à cette heure sort de la liste ; une liste vide pour une autre raison n’accuse pas le filtre', async ({ page }) => {
  await sansTuiles(page)
  // Samedi 24/10, 20 h à Paris : la vente de la Stéphanoise a fermé à 18 h 30.
  await page.clock.setFixedTime(new Date('2026-10-24T18:00:00Z'))
  await page.goto('/')
  await ouvrirFiltres(page)
  const recherche = page.getByTestId('recherche')
  await recherche.fill('stéphanoise')
  await expect(page.locator('button.ligne', { hasText: 'Brasserie Stéphanoise' })).toHaveCount(1)
  await page.getByTestId('maintenant').check()
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('Décochez « Ouvertes maintenant »')
  await recherche.fill('zzzzqx')
  await expect(page.getByTestId('compte')).toHaveText(/Aucune brasserie/)
  await expect(page.getByTestId('compte')).not.toContainText('Ouvertes maintenant')
})

test('la case prend toute la largeur de la grille, comme celle du week-end', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await ouvrirFiltres(page)
  const cas = page.getByTestId('filtre-maintenant')
  await expect
    .poll(() =>
      cas.evaluate((c) => {
        const grille = c.closest('fieldset')
        if (grille === null) return null
        const g = getComputedStyle(grille)
        const interieur =
          grille.getBoundingClientRect().width -
          parseFloat(g.paddingLeft) -
          parseFloat(g.paddingRight) -
          parseFloat(g.borderLeftWidth) -
          parseFloat(g.borderRightWidth)
        return Math.abs(c.getBoundingClientRect().width - interieur) <= 1
      }),
    )
    .toBe(true)
})
