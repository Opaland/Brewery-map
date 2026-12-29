import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/** S764 : « blonde Lyon » ne donnait que « Aucune brasserie ne correspond. », ou Lyon sans le style. */
const chercher = (page: Page, texte: string) => page.getByTestId('recherche').fill(texte)
const proposees = (page: Page) => page.locator('[role="status"].proposition-depart').getByTestId('communes-proposees')

for (const depart of ['aucun', undefined] as const) {
  test.describe(depart === undefined ? 'départ choisi' : 'sans départ choisi', () => {
    if (depart !== undefined) test.use({ depart })

    test('« blonde Lyon » pose le type et le départ en un geste', async ({ page }) => {
      await sansTuiles(page)
      const demandes: string[] = []
      page.on('request', (r) => demandes.push(r.url()))
      await page.goto('/')
      for (const texte of ['Lyon blonde', 'bière blonde près de Lyon', 'blonde Lyon']) {
        await chercher(page, texte)
        await expect(proposees(page).getByRole('button'), texte).toHaveText(['Blonde · Partir de Lyon (69)'])
      }
      await proposees(page).getByRole('button').click()
      await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Point de départ : Lyon (69)')
      await expect(page.getByTestId('recherche')).toHaveValue('')
      await expect(page.locator('button.ligne').first()).toBeVisible()
      await ouvrirFiltres(page)
      await expect(page.getByTestId('type')).toHaveValue('blonde')
      expect(demandes.filter((u) => /lyon|blonde/i.test(u))).toEqual([])
    })
  })
}

test('« ipa Ardèche » pose le type et le département, « stout Ardèche » ensuite change le type', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await chercher(page, 'ipa Ardèche')
  await expect(page.getByTestId('voir-departement')).toHaveText('IPA · Voir le département 07 · Ardèche')
  await page.getByTestId('voir-departement').click()
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await ouvrirFiltres(page)
  await expect(page.getByTestId('type')).toHaveValue('ipa')
  await expect(page.getByTestId('departement')).toHaveValue('07')
  // Le département déjà choisi : seul le type change.
  await chercher(page, 'blonde 07')
  await expect(page.getByTestId('departement-retape')).toHaveCount(0)
  await page.getByTestId('voir-departement').click()
  await expect(page.getByTestId('type')).toHaveValue('blonde')
})

test('le style n’est annoncé que si le geste en montre', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await chercher(page, 'sans alcool près de Lyon')
  await expect(proposees(page).getByRole('button')).toHaveText(/^Sans alcool · Partir de Lyon/)
  await proposees(page).getByRole('button').click()
  // Aucune à 30 km : la distance s'est élargie jusqu'à la première.
  await expect(page.locator('button.ligne').first()).toBeVisible()
  // Aucune sans alcool dans le Cantal : le département seul.
  await chercher(page, 'sans alcool Cantal')
  await expect(page.getByTestId('voir-departement')).toHaveText('Voir le département 15 · Cantal')
  // Le type posé avant ne vide pas la liste derrière un bouton qui n'en dit rien.
  await page.getByTestId('voir-departement').click()
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('type')).toHaveValue('')
})

test('« ipa Vienne » propose la ville et le département', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await chercher(page, 'ipa Vienne')
  await expect(proposees(page).getByRole('button')).toHaveText(['IPA · Partir de Vienne (38)'])
  await expect(page.getByTestId('voir-departement')).toHaveText('IPA · Voir le département 86 · Vienne')
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('« wheat beer near Lyon »', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await chercher(page, 'wheat beer near Lyon')
    await expect(proposees(page).getByRole('button')).toHaveText(['Wheat beer · Start from Lyon (69)'])
    await chercher(page, 'ipa in Ardèche')
    await expect(page.getByTestId('voir-departement')).toContainText('IPA · ')
  })
})
