import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/**
 * S622 (#478, reste de S488) : « près de Lyon » et « Quimpr » ne donnaient
 * que « Aucune brasserie ne correspond. ».
 */
const RIEN = 'Aucune brasserie ne correspond'

async function chercher(page: Page, texte: string) {
  await page.getByTestId('recherche').fill(texte)
}
const proposees = (page: Page) => page.locator('[role="status"].proposition-depart').getByTestId('communes-proposees')

/** Le geste mène à une liste non vide, autour de la ville choisie (Marie : elle restait vide). */
async function partir(page: Page, ville: string) {
  await proposees(page).getByRole('button', { name: `Partir de ${ville}`, exact: true }).click()
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText(`Point de départ : ${ville}`)
  await expect(page.getByTestId('recherche')).toHaveValue('')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(proposees(page)).toHaveCount(0)
}

test.describe('sans départ choisi', () => {
  test.use({ depart: 'aucun' })

  for (const [texte, ville] of [
    ['près de Lyon', 'Lyon (69)'],
    ['une brasserie sympa près de Vannes', 'Vannes (56)'],
    ['Quimpr', 'Quimper (29)'],
    ['près de Grenobel', 'Grenoble (38)'],
  ] as const) {
    test(`« ${texte} » propose de partir de ${ville}`, async ({ page }) => {
      await sansTuiles(page)
      const demandes: string[] = []
      page.on('request', (r) => demandes.push(r.url()))
      await page.goto('/')
      await chercher(page, texte)
      await expect(proposees(page)).toBeVisible()
      // Rien n'est cherché à la place de la personne.
      await expect(page.getByTestId('compte')).toContainText(RIEN)
      await partir(page, ville)
      expect(demandes.filter((u) => /lyon|vannes|quimp|grenob/i.test(u))).toEqual([])
    })
  }

  test('une ville juste n’est pas dite fautive ; « autour de moi » n’est pas un lieu', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    // Le témoin d'abord : le fichier est lu, la proposition marche.
    await chercher(page, 'Vanes')
    await expect(proposees(page)).toBeVisible()
    for (const mot of ['Vannes', 'zzzzqq', 'Morbihan', 'autour de moi']) {
      await chercher(page, mot)
      // Un département se propose : le compte y mène, au lieu de dire qu'il n'y a rien (S773).
      await expect(page.getByTestId('compte')).toContainText(mot === 'Morbihan' ? 'Choisissez un département' : RIEN)
      await expect(proposees(page), mot).toHaveCount(0)
    }
  })

  test('« dans le Morbihan » propose le département, « près de Vienne » la ville', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await chercher(page, 'brasserie dans l’Ardèche')
    await expect(page.getByTestId('voir-departement')).toContainText('07 · Ardèche')
    await chercher(page, 'près de Vienne')
    await expect(proposees(page).getByRole('button', { name: 'Partir de Vienne (38)' })).toBeVisible()
    await expect(page.getByTestId('voir-departement')).toHaveCount(0)
  })
})

test('départ choisi : « près de Lille » propose d’en partir, « proche Lyon » n’est pas une faute', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await chercher(page, 'proche Lyon')
  await expect(proposees(page).getByRole('button', { name: 'Partir de Lyon (69)' })).toBeVisible()
  await expect(page.getByTestId('texte-proche')).toHaveCount(0)
  await chercher(page, 'près de Lille')
  await partir(page, 'Lille (59)')
})

/** Relecture adverse : un nom juste, caché par un filtre, proposait « Partir de Gorges ». */
test('un filtre vide la liste : ni ville pour un nom juste, ni départ qui ne montrerait rien', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await chercher(page, 'près de Lyon')
  await expect(proposees(page)).toBeVisible()
  await ouvrirFiltres(page)
  await page.getByTestId('favoris-seulement').check()
  await expect(proposees(page)).toHaveCount(0)
  await chercher(page, 'Brasserie Georges')
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(proposees(page)).toHaveCount(0)
})

test('un nom juste, hors du département choisi, n’est pas une ville mal écrite', async ({ page }) => {
  await sansTuiles(page)
  // Misso existe ailleurs que dans le Morbihan ; Misson est une commune des Landes.
  await page.goto('/?dep=56')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await chercher(page, 'Misso')
  await expect(page.locator('button.ligne')).toHaveCount(0)
  // Les propositions sont là : une vraie faute en donne une.
  await chercher(page, 'Quimpr')
  await expect(proposees(page)).toBeVisible()
  await chercher(page, 'Misso')
  await expect(proposees(page)).toHaveCount(0)
})

test('« Brasserie Carao » reste une brasserie mal écrite, et une liste pleine ne propose pas de département', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await chercher(page, 'Brasserie Carao')
  await expect(page.getByTestId('texte-proche')).toContainText(/carabo/i)
  await expect(proposees(page)).toHaveCount(0)
  // Les propositions sont chargées : le même texte donne la même chose qu'avant elles.
  await chercher(page, 'Brasserie Loire')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('voir-departement')).toHaveCount(0)
})

/** Marie : « près d'Aix » n'offrait que l'Aix de Corrèze, et « Partir de Annecy » est mal écrit. */
test('« près d’Aix » offre Aix-en-Provence d’abord, « à Anecy » offre « Partir d’Annecy »', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await chercher(page, 'je voudrais une brasserie près d’Aix')
  await expect(proposees(page).getByRole('button').first()).toHaveText('Partir d’Aix-en-Provence (13)')
  await chercher(page, 'à Anecy')
  await expect(proposees(page).getByRole('button').first()).toHaveText('Partir d’Annecy (74)')
  await proposees(page).getByRole('button').first().click()
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

/** Relecture adverse : le bouton menait à « Aucune brasserie à moins de 30 km de Mamoudzou ». */
test('le geste élargit la distance si rien n’est assez près, et ne se propose pas au-delà du curseur', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await chercher(page, 'près de Lyon')
  await expect(proposees(page)).toBeVisible()
  await proposees(page).getByRole('button').first().click()
  await ouvrirFiltres(page)
  await page.getByRole('slider').fill('5')
  await chercher(page, 'près de Montluçon')
  await proposees(page).getByRole('button', { name: 'Partir de Montluçon (03)' }).click()
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByRole('slider')).not.toHaveValue('5')
  await chercher(page, 'à Mamoudzou')
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(proposees(page)).toHaveCount(0)
})
