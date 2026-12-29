import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/** S765 (#344) : un seul champ « Où ? Quoi ? ». */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

const champ = (page: Page) => page.getByRole('combobox', { name: 'Où ? Quoi ?' })
// Les `option` des menus `select` de la page n'en sont pas.
const options = (page: Page) => page.getByRole('listbox', { name: /Propositions|Suggestions/ }).getByRole('option')

for (const depart of ['aucun', undefined] as const) {
  test.describe(depart === undefined ? 'départ choisi' : 'sans départ choisi', () => {
    if (depart !== undefined) test.use({ depart })

    test('CA1 : « Gers » et « 32 » proposent le département du Gers en tête', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
      for (const texte of ['32', 'Gers']) {
        await champ(page).fill(texte)
        await expect(options(page).first(), texte).toHaveText('32 · Gers')
      }
      await options(page).first().click()
      await expect(champ(page)).toHaveValue('')
      await expect(page.getByTestId('compte')).toContainText('dans le département 32 · Gers')
      await expect(page.locator('button.ligne').first()).toContainText('(32)')
    })

    test('CA4 : un seul champ de recherche, « Autour de moi » à côté quand on choisit son départ', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('main input[type="search"]')).toHaveCount(1)
      await expect(page.locator('main [role="combobox"]:not(select)')).toHaveCount(1)
      if (depart === undefined) await page.getByTestId('changer-depart').click()
      const bouton = page.getByTestId('autour-de-moi')
      await expect(bouton).toBeVisible()
      // À côté : sur la même rangée que le champ.
      await expect
        .poll(async () => {
          const [c, b] = await Promise.all([champ(page).boundingBox(), bouton.boundingBox()])
          return c !== null && b !== null && b.x >= c.x + c.width && b.y < c.y + c.height && c.y < b.y + b.height
        })
        .toBe(true)
    })
  })
}

test('CA2 : un nom de brasserie la propose, et la choisir ouvre sa fiche', async ({ page }) => {
  await page.goto('/')
  await champ(page).fill('caribrew')
  const option = page.getByRole('group', { name: 'Brasseries' }).getByRole('option').first()
  await expect(option).toContainText('Caribrew')
  await option.click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(options(page)).toHaveCount(0)
})

test('CA3, CA5 : les groupes, les flèches, Entrée, Échap ; axe sans défaut', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
  await champ(page).fill('Vienne')
  await expect(options(page).first()).toHaveText('Vienne (38)')
  await expect(page.getByRole('group', { name: 'Départements' }).getByRole('option')).toHaveText('86 · Vienne')
  await expect(champ(page)).toHaveAttribute('aria-expanded', 'true')
  const axe = await new AxeBuilder({ page }).include('.ou-quoi').analyze()
  expect(axe.violations).toEqual([])
  await champ(page).press('Escape')
  await expect(options(page)).toHaveCount(0)
  await expect(champ(page)).toHaveValue('Vienne')
  await champ(page).press('ArrowDown')
  await expect(options(page).first()).toBeVisible()
  // Départ choisi et nom exact : Entrée part, comme l'ancien champ de la commune.
  await champ(page).press('Enter')
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Point de départ : Vienne (38)')
  await expect(champ(page)).toHaveValue('')
  await expect(page.getByTestId('changer-depart')).toBeFocused()
})

test('CA8 : rien de tapé ne part ; le nom exact d’une brasserie ne fait pas lire toute la France', async ({ page }) => {
  const demandes: string[] = []
  page.on('request', (r) => demandes.push(r.url()))
  await page.goto('/')
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
  await champ(page).pressSequentially('caribrew', { delay: 30 })
  await expect(options(page).first()).toBeVisible()
  await champ(page).press('Enter')
  // Laisser le temps à une demande fautive de partir : une absence ne s’attend pas.
  await page.waitForTimeout(500)
  expect(demandes.filter((u) => u.endsWith('communes-france.json'))).toEqual([])
  expect(demandes.filter((u) => /caribrew/i.test(u))).toEqual([])
  expect(demandes.filter((u) => new URL(u).search !== '')).toEqual([])
})

test.describe('sur téléphone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true })
  test('la barre du compte ne cache pas les dernières propositions', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
    await champ(page).fill('Lyon')
    await expect(page.getByRole('group', { name: 'Brasseries' })).toBeVisible()
    // Peint, et non seulement « visible » (§1bis) : ce qui est sous le doigt est de la liste.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const liste = document.querySelector('.ou-quoi-liste')!
          const c = liste.getBoundingClientRect()
          const nav = document.querySelector('.barre-ecrans')?.getBoundingClientRect().top ?? innerHeight
          const y = Math.min(c.bottom, nav) - 6
          return liste.contains(document.elementFromPoint(c.left + c.width / 2, y))
        }),
      )
      .toBe(true)
  })
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('CA6 : le champ, ses groupes et son statut', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
    const c = page.getByRole('combobox', { name: 'Where? What?' })
    await c.fill('Gers')
    await expect(page.getByRole('group', { name: 'Departments' }).getByRole('option')).toHaveText('32 · Gers')
    await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeVisible()
    await expect(page.getByTestId('commune-statut')).toContainText('1 department.')
  })
})
