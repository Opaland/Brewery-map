import { expect, test } from './position'
import { fermerLaListe, sansTuiles } from './reseau'

// Les propositions de ville ne viennent que sans départ choisi (S488).
test.use({ depart: 'aucun' })

/** S727 (#478), Marie : « Laval » rendait Saint-Germain-Laval (42), sans proposer la ville. */
test('une ville cachée par le nom d’une autre fiche se propose à la touche Entrée', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  const champ = page.getByTestId('recherche')
  await champ.fill('Laval')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  // La liste du champ propose Laval, sans la présélectionner : Entrée ne part
  // pas, elle propose (S727).
  await expect(page.getByRole('option', { name: 'Laval (53)', exact: true })).toBeVisible()
  await expect(champ).not.toHaveAttribute('aria-activedescendant')
  await expect(page.getByTestId('communes-proposees')).toHaveCount(0)
  await champ.press('Enter')
  await page.getByTestId('communes-proposees').getByRole('button', { name: 'Partir de Laval (53)' }).click()
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Point de départ : Laval (53)')
  await expect(champ).toHaveValue('')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

test('un nom de brasserie validé ne propose aucune ville', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  const champ = page.getByTestId('recherche')
  const lue = page.waitForResponse((r) => r.url().includes('communes-france'))
  await champ.fill('ninkasi')
  await champ.press('Enter')
  await lue
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('communes-proposees')).toHaveCount(0)
})

/** S727 (#478) : « Aix » présélectionnait Aix (19), et Entrée y faisait partir. */
test('« Aix » ne présélectionne pas la Corrèze avant Aix-en-Provence', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  const champ = page.getByTestId('recherche')
  await champ.fill('Aix')
  await expect(page.getByRole('option').first()).toContainText('Aix-en-Provence (13)')
  await expect(page.getByTestId('commune-statut')).toContainText('Plusieurs communes commencent par « Aix » : choisissez dans la liste.')
  await expect(page.getByRole('listbox').getByRole('option', { selected: true })).toHaveCount(0)
  await champ.press('Enter')
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Par où commencer ?')
})

test('une seule commune composée : le statut dit de la choisir dans la liste', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('Brie-Comte')
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1)
  await expect(page.getByTestId('commune-statut')).toContainText('choisissez dans la liste')
})

/** S727 (#478) : des mots qui ne sont pas des villes, proposés par les communes des brasseries. */
for (const mot of ['sour', 'mont', 'saint', 'ville', 'bar']) {
  test(`« ${mot} » tapé ne propose pas de partir d’une commune`, async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    const lue = page.waitForResponse((r) => r.url().includes('communes-france'))
    await page.getByTestId('recherche').fill(mot)
    await lue
    await expect(page.locator('button.ligne').first()).toBeVisible()
    // Liste du champ fermée par Entrée : ce qui est proposé dessous se voit (revue adverse S727).
    await page.getByTestId('recherche').press('Enter')
    await expect(page.getByTestId('recherche')).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('button', { name: `Compter depuis « ${mot} »` })).toHaveCount(0)
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await expect(page.getByTestId('communes-proposees')).toHaveCount(0)
  })
}

test('« Les Rousses » reste une ville', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('Les Rousses')
  await fermerLaListe(page)
  await expect(page.getByTestId('compter-depuis')).toBeVisible()
})

/** S727 (#549) : « Choisir un point de départ » doublait « Par où commencer ? », juste au-dessus. */
test('un lien partagé sans départ propose d’effacer la recherche', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/#fiche=Ninkasi%20La%20Fabrique')
  await expect(page.getByTestId('effacer-recherche')).toHaveText('Effacer la recherche')
})
