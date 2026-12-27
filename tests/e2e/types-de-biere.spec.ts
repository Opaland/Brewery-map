import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/** S609 (#50) : les triples étaient dans « Autre », introuvables par le filtre. */
test('choisir « Triple » montre des brasseries, et le choix revient au rechargement', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await ouvrirFiltres(page)
  await page.getByTestId('type').selectOption('triple')
  // À toute distance : un département ou un rayon étroit n'en montrerait peut-être aucune.
  await page.getByTestId('rayon').fill('100')
  const lignes = page.getByTestId('liste').getByRole('listitem')
  await expect(lignes.first()).toBeVisible()
  await lignes.first().getByRole('button').first().click()
  await expect(page.getByTestId('fiche-bieres')).toContainText(/tripe?le?/i)
  await page.reload()
  await ouvrirFiltres(page)
  await expect(page.getByTestId('type')).toHaveValue('triple')
})
