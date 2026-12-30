import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/** S415 (#384) : le filtre « Visites », et ce que la fiche en dit. */

test('S415 CA6, CA7 : le filtre ne garde que celles qui se visitent, dit ce qu’il ne sait pas, et se lève', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  const rayon = page.getByTestId('rayon')
  await rayon.fill((await rayon.getAttribute('max')) ?? '')
  const total = await page.locator('button.ligne').count()

  await ouvrirFiltres(page)
  const part = page.getByTestId('visites-part')
  await expect(part).toHaveText(/^Visite renseignée sur \d+ des \d+ fiches vérifiées\. Pour les autres, ce filtre n’a pas encore l’information et les cache ; leur fiche peut en parler\.$/)
  await expect(page.getByTestId('visites-actif')).toHaveCount(0)
  await page.getByTestId('se-visite').check()

  await expect.poll(() => page.locator('button.ligne').count()).toBeLessThan(total)
  await expect(page.locator('button.ligne[data-nom="Hoodo"]')).toHaveCount(1)
  await expect(page.getByTestId('plus-de-filtres-resume')).toContainText('1 filtre actif : seulement les brasseries qui se visitent')
  await expect(page.getByTestId('visites-actif')).toHaveText((await part.textContent()) ?? '')

  await page.locator('button.ligne[data-nom="Hoodo"]').click()
  const bloc = page.getByTestId('fiche-visite')
  await expect(bloc).toContainText('La brasserie se visite, sur réservation.')
  await expect(bloc).toContainText('« Vous pouvez désormais visiter la brasserie')
  await expect(bloc.getByRole('link')).toHaveAttribute('href', 'https://hoodo.fr/qui-sommes-nous/')
  await page.locator('button.ligne[data-nom="Hoodo"]').click()

  await page.getByTestId('tout-afficher').click()
  await expect.poll(() => page.locator('button.ligne').count()).toBe(total)
  await expect(page.getByTestId('se-visite')).not.toBeChecked()
})

test('S415 : rien à portée, la plus proche qui se visite est nommée, et le filtre s’oublie au rechargement', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
  const rayon = page.getByTestId('rayon')
  await rayon.fill((await rayon.getAttribute('min')) ?? '')
  await ouvrirFiltres(page)
  await page.getByTestId('se-visite').check()
  await expect(page.getByTestId('plus-proche')).toContainText('La plus proche : Domaine du Manchot (Lachassagne)')
  await expect(page.getByTestId('visites-actif')).toContainText('leur fiche peut en parler')
  await page.reload()
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('visites-actif')).toHaveCount(0)
})
