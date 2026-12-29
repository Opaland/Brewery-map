import { type Locator } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/** Peint, et non seulement présent (AGENTS.md §1bis). */
const peint = (cible: Locator) =>
  cible.evaluate((e) => {
    e.scrollIntoView({ block: 'center', behavior: 'instant' })
    const r = e.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.width > 0 && r.height > 0 && dessus !== null && (e.contains(dessus) || dessus.contains(e))
  })

/** Une grille datée, sans suite, posée par le test : celles de `data/` changeront en janvier. */
const NOM = 'La Bouquine'
const GRILLE = { nature: 'accueil', jeu: [['17:00', '20:00']], jusquau: '2026-12-31', source: 'https://exemple.test/', verifieLe: '2026-12-16' }

for (const { langue, phrase } of [
  { langue: 'fr-FR', phrase: 'Ces horaires s’arrêtent le 31 décembre 2026.' },
  { langue: 'en-US', phrase: 'These hours end on 31 December 2026.' },
]) {
  test.describe(langue, () => {
    test.use({ locale: langue })
    /** S774 (#552). */
    test('le tableau des horaires dit, avant les heures, que la grille s’arrête', async ({ page }) => {
      await sansTuiles(page)
      await page.route(/\/assets\/breweries-[^/]+\.js$/, async (route) => {
        const reponse = await route.fetch()
        const code = await reponse.text()
        const pose = code.replace(/export\{(\w+) as default\}/, (fin, e: string) => `${e}.find((x)=>x.n===${JSON.stringify(NOM)}).horaires=[${JSON.stringify(GRILLE)}];${fin}`)
        expect(pose).not.toBe(code)
        await route.fulfill({ response: reponse, body: pose })
      })
      // Mardi 29/12/2026, 12 h à Paris.
      await page.clock.setFixedTime(new Date('2026-12-29T11:00:00Z'))
      await page.goto('/')
      await page.getByTestId('recherche').fill(NOM)
      const ligne = page.locator('button.ligne', { hasText: NOM })
      await ligne.click()
      const dite = page.getByTestId('horaires-fin-proche')
      await expect(dite).toHaveText(phrase)
      await expect.poll(() => peint(dite)).toBe(true)
      // Avant les heures, et la date n'est pas redite dessous.
      // Les deux mesures dans la même image : la page défile encore.
      const ecart = await page.getByTestId('fiche-horaires').evaluate((f) => {
        const phrase = f.querySelector('[data-testid="horaires-fin-proche"]')
        const table = f.querySelector('table')
        return phrase === null || table === null ? NaN : table.getBoundingClientRect().top - phrase.getBoundingClientRect().bottom
      })
      expect(ecart).toBeGreaterThanOrEqual(0)
      await expect(page.getByTestId('horaires-validite')).toHaveCount(0)
      // La ligne de la liste n'en est pas allongée.
      await expect(ligne.getByTestId('ligne-ouvert')).not.toContainText('31')
    })
  })
}
