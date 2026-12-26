import { expect, test } from './position'
import { sansTuiles } from './reseau'

/**
 * S453 (#474, audit design du 26/12, N11), Inès : Échap referme la fiche, et
 * le repli de provenance se lit comme un repli.
 */
test('Échap referme la fiche et rend le focus à sa ligne ; dans la note, il ne referme rien', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  const ligne = page.locator('button.ligne').first()
  await ligne.click()
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  // Dans un champ de texte, Échap appartient au champ (CA2).
  const note = page.getByTestId('ma-note')
  await note.fill('à revoir')
  await note.press('Escape')
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await expect(note).toHaveValue('à revoir')
  // Depuis un bouton de la fiche (CA1).
  await page.getByTestId('refermer-fiche').focus()
  await page.keyboard.press('Escape')
  await expect(ligne).toHaveAttribute('aria-expanded', 'false')
  await expect(ligne).toBeFocused()
  // Après un clic sur un texte de la fiche, le focus est sur `body` (et
  // sous Safari après un clic sur la ligne) : Échap referme quand même.
  await ligne.click()
  await page.locator('.fiche h4.fiche-titre:not([tabindex])').first().click()
  await expect.poll(() => page.evaluate(() => document.activeElement === document.body)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(ligne).toHaveAttribute('aria-expanded', 'false')
  // Hors de la fiche, Échap ne la referme pas : il appartient au champ.
  await ligne.click()
  await page.getByTestId('recherche').press('Escape')
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await page.getByTestId('refermer-fiche').click()
  // Depuis la ligne elle-même.
  await page.keyboard.press('Enter')
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(ligne).toHaveAttribute('aria-expanded', 'false')
  await expect(ligne).toBeFocused()
})

test('le repli « D’où vient cette fiche » porte le triangle natif et garde 44 px', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.locator('button.ligne').first().click()
  const resume = page.locator('.fiche details > summary', { hasText: 'D’où vient cette fiche' })
  await expect(resume).toBeVisible()
  // `list-item` : c'est ce qui fait dessiner le triangle au navigateur.
  await expect.poll(() => resume.evaluate((s) => getComputedStyle(s).display)).toBe('list-item')
  await expect.poll(() => resume.evaluate((s) => s.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
})
