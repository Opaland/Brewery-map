import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/**
 * S468 (#467, choix de Cédric du 26/12 : « Accueil seul »). Avec « Boire sur
 * place », « Ouvertes ce week-end » juge l'accueil seul. La Rochoise : accueil
 * du lundi au vendredi, boutique le samedi.
 */
test('« Boire sur place » : une boutique ouverte le samedi ne suffit plus, et l’écran dit « accueil »', async ({ page }) => {
  await sansTuiles(page)
  // Lundi 19/10, midi à Paris : le week-end à venir est celui du 24-25/10.
  await page.clock.setFixedTime(new Date('2026-10-19T10:00:00Z'))
  await page.goto('/')
  await ouvrirFiltres(page)
  const aide = page.getByTestId('week-end-aide')
  const nombre = async () => Number(/^Seules (\d+) /.exec((await aide.textContent()) ?? '')?.[1])
  await expect(aide).toHaveText(/^Seules \d+ brasseries sur \d+ disent leurs horaires du week-end\.$/)
  const recherche = page.getByTestId('recherche')
  await recherche.fill('La Rochoise')
  await page.getByTestId('week-end').check()
  // Toutes les cases : la boutique du samedi la garde, comme avant.
  await expect(page.locator('button.ligne', { hasText: 'Brasserie La Rochoise' })).toHaveCount(1)
  const avant = await nombre()

  await page.getByTestId('raccourci-surPlace').click()
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('n’annonce d’accueil ouvert ce week-end dans ses horaires publiés')
  // Le nombre de l'aide suit la règle : moins de fiches disent leur accueil.
  await expect(aide).toHaveText(/^Seules \d+ brasseries sur \d+ disent leurs horaires d’accueil du week-end\.$/)
  expect(await nombre()).toBeLessThan(avant)

  // Une case d'achat en plus : la règle d'avant revient.
  await page.getByTestId('raccourci-surPlace').click()
  await expect(page.locator('button.ligne', { hasText: 'Brasserie La Rochoise' })).toHaveCount(1)
  await expect(aide).toHaveText(/disent leurs horaires du week-end\.$/)
})
