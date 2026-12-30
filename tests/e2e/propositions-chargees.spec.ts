import { expect, test } from './position'

/** S810 (#588) : l'affichage des propositions a son fichier, hors du premier écran. */
const FICHIER = /\/assets\/PropositionsDepart-[^/]+\.js$/

// Le service worker rendrait le fichier sans passer par `page.route`.
test.use({ serviceWorkers: 'block' })

test('il est demandé dès l’ouverture, avant toute frappe', async ({ page }) => {
  const demande = page.waitForRequest(FICHIER)
  await page.goto('./')
  await demande
})

test('s’il manque, la recherche marche ; revenu, il se redemande à la frappe suivante', async ({ page }) => {
  let essais = 0
  let coupe = true
  await page.route(FICHIER, (route) => {
    essais++
    return coupe ? route.abort() : route.continue()
  })
  await page.goto('./')
  await expect.poll(() => essais).toBeGreaterThan(0)
  const champ = page.getByTestId('recherche')
  await champ.fill('Caribrew')
  await expect(page.getByRole('listitem').filter({ hasText: 'Caribrew' }).first()).toBeVisible()
  await champ.fill('dans le Morbihan')
  await expect(page.getByRole('listitem').filter({ hasText: 'Caribrew' })).toHaveCount(0)
  await expect(page.getByTestId('voir-departement')).toHaveCount(0)
  // Le compte n'envoie pas vers un bouton qui n'est pas là (revue adverse).
  await expect(page.getByTestId('compte')).not.toContainText('Choisissez un département')
  coupe = false
  await champ.fill('dans le Morbihan ')
  await expect(page.getByTestId('voir-departement')).toBeVisible()
  await expect(page.getByTestId('compte')).toContainText('Choisissez un département')
})
