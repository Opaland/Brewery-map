import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

// La proposition ne vient que sans départ choisi (S488).
test.use({ depart: 'aucun' })

/**
 * S295, Marie : « Lyon » tapé dans la recherche de brasseries gardait
 * Brignais comme départ. La page propose d'en partir ; le choix exact se
 * fait dans la liste des communes, rien n'est deviné.
 */
test('une commune tapée dans la recherche se propose comme point de départ', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('lyon')
  const aide = page.getByTestId('compter-depuis')
  await expect(aide).toContainText('Aucun point de départ n’est choisi : les brasseries sont rangées par nom, sans distance.')
  await aide.getByRole('button', { name: 'Compter depuis « lyon »' }).click()
  const champ = page.getByTestId('commune-depart')
  await expect(champ).toBeFocused()
  await expect(champ).toHaveValue('lyon')
  await expect(page.getByRole('option').first()).toBeVisible()
  await champ.press('Enter')
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Point de départ : Lyon')
  // Le départ choisi, la proposition se retire.
  await expect(aide).toHaveCount(0)
  // Le champ, remonté pour le nouveau départ, ne reprend pas le focus : la
  // demande est ancienne (revue adverse S295).
  await expect(page.getByTestId('commune-depart')).not.toBeFocused()
})

test('un nom de brasserie tapé ne propose rien', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('ninkasi')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('compter-depuis')).toHaveCount(0)
})

test('« bar » tapé ne propose pas de partir d’une commune (S720, #478)', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('bar')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Compter depuis « bar »' })).toHaveCount(0)
})

/**
 * S437 (#463) : la proposition ne regardait que les communes des fiches
 * vérifiées. « Quimper » rendait une brasserie de Quimperlé à 677 km, et
 * « Vannes » une liste vide, sans rien proposer.
 */
test('une ville connue par la seule couche OpenStreetMap se propose comme départ', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('Quimper')
  await expect(page.getByTestId('compter-depuis').getByRole('button', { name: 'Compter depuis « Quimper »' })).toBeVisible()
})

test('une ville sans aucune brasserie se propose comme départ, et mène à la commune', async ({ page }) => {
  await sansTuiles(page)
  const demandes: string[] = []
  page.on('request', (r) => demandes.push(r.url()))
  await page.goto('/')
  await page.getByTestId('recherche').fill('Vannes')
  await expect(page.getByTestId('compte')).toContainText('Aucune brasserie ne correspond')
  const aide = page.getByTestId('compter-depuis')
  await aide.getByRole('button', { name: 'Compter depuis « Vannes »' }).click()
  const champ = page.getByTestId('commune-depart')
  await expect(champ).toHaveValue('Vannes')
  await expect(page.getByRole('option').first()).toContainText('Vannes (56)')
  await champ.press('Enter')
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Point de départ : Vannes')
  await expect(aide).toHaveCount(0)
  // La ville prise pour départ quitte la recherche : la liste est celle
  // d'autour de Vannes, pas une liste vide (revue adverse S437).
  await expect(page.getByTestId('recherche')).toHaveValue('')
  await expect(page.getByTestId('compte')).toContainText('de Vannes')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  // Ce qui est tapé ne part pas : aucune adresse demandée ne le porte (§0).
  expect(demandes.filter((u) => /vannes/i.test(u))).toEqual([])
})

/** Le fichier des communes lu, et vu à l'œuvre : « Vannes » propose. Les témoins partent de là. */
async function communesLues(page: Page) {
  await page.getByTestId('recherche').fill('Vannes')
  await expect(page.getByTestId('compter-depuis')).toBeVisible()
}

test('un texte qui n’est ni une brasserie ni une commune ne propose rien, un mot du métier non plus', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await communesLues(page)
  for (const mot of ['zzzzqq', 'lager', 'Vannes 29']) {
    await page.getByTestId('recherche').fill(mot)
    await expect(page.getByTestId('compte')).toContainText('Aucune brasserie ne correspond')
    await expect(page.getByTestId('compter-depuis')).toHaveCount(0)
  }
})

test('la proposition s’annonce : elle arrive dans une région d’état déjà là', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  const vide = page.locator('section.filtres [role="status"].proposition-depart')
  await expect(vide).toHaveCount(1)
  await expect(vide).toBeEmpty()
  // Vide, elle ne décale rien (le contrôle visuel de la liste l'a vu).
  const hauteurs = await page.evaluate(() => {
    const bloc = document.querySelector('.recherche-et-proposition')!
    return [bloc.getBoundingClientRect().height, bloc.querySelector('label')!.getBoundingClientRect().height]
  })
  expect(hauteurs[0]).toBe(hauteurs[1])
  await communesLues(page)
  await expect(vide.getByTestId('compter-depuis')).toBeVisible()
})

test('un nom de brasserie trouvé ne fait pas lire les communes de France', async ({ page }) => {
  await sansTuiles(page)
  const demandes: string[] = []
  page.on('request', (r) => demandes.push(r.url()))
  await page.goto('/')
  await page.getByTestId('recherche').fill('ninkasi')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('compter-depuis')).toHaveCount(0)
  // Laisser le temps à une demande fautive de partir (elle part dans la
  // même tâche que le rendu ; vu rouge sans la condition « liste vide »).
  await page.waitForTimeout(500)
  expect(demandes.filter((u) => u.endsWith('communes-france.json'))).toEqual([])
})

test('un départ déjà choisi : une ville sans brasserie ne propose rien', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  // Le fichier est déjà lu : sans la garde du départ, le bloc paraîtrait aussitôt.
  await communesLues(page)
  await page.getByTestId('recherche').fill('')
  const champ = page.getByTestId('commune-depart')
  await champ.fill('Lyon')
  await expect(page.getByRole('option').first()).toBeVisible()
  await champ.press('Enter')
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Point de départ : Lyon')
  await page.getByTestId('recherche').fill('Mulhouse')
  await expect(page.getByTestId('compte')).toContainText('Aucune brasserie ne correspond')
  await expect(page.getByTestId('compter-depuis')).toHaveCount(0)
})
