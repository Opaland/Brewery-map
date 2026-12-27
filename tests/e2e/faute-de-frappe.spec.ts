import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/** Une liste non vide avec un départ choisi, puis une ville sans brasserie. */
test('le nom d’une commune sans brasserie n’est pas « corrigé », même avec un départ', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
  // La faute d'abord : le fichier des communes est lu, et la proposition paraît.
  await page.getByTestId('recherche').fill('ninkazi')
  await expect(page.getByTestId('texte-proche')).toBeVisible()
  for (const ville of ['Calais', 'Blois', 'Aurillac']) {
    await page.getByTestId('recherche').fill(ville)
    await expect(page.getByTestId('texte-proche'), ville).toHaveCount(0)
  }
})

test('rien ne se propose si les filtres vident aussi la liste corrigée', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('ninkazi')
  await expect(page.getByTestId('texte-proche')).toBeVisible()
  await ouvrirFiltres(page)
  await page.getByTestId('favoris-seulement').check()
  await expect(page.getByTestId('texte-proche')).toHaveCount(0)
})

/** S605 (#465) : « malstrom » ne trouvait rien, sans une aide. */
test('une faute de frappe propose le nom, un geste le cherche', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
  const demandes: string[] = []
  page.on('request', (r) => demandes.push(r.url()))
  const champ = page.getByTestId('recherche')
  await champ.fill('ninkazi')
  const bouton = page.getByTestId('texte-proche')
  await expect(bouton).toHaveText('Chercher « ninkasi »')
  // Rien ne s'applique tout seul.
  await expect(champ).toHaveValue('ninkazi')
  await expect(page.getByTestId('liste').getByRole('listitem')).toHaveCount(0)
  await bouton.click()
  await expect(champ).toHaveValue('ninkasi')
  // Le focus va au compte, qui dit le résultat (`focusApresGeste`, S319).
  await expect(page.getByTestId('compte')).toBeFocused()
  await expect(page.getByTestId('liste').getByRole('listitem').first()).toContainText('Ninkasi')
  await expect(bouton).toHaveCount(0)
  expect(demandes.filter((u) => u.includes('nink'))).toEqual([])
})
