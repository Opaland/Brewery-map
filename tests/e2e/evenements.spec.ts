import { readFileSync } from 'node:fs'
import { expect, test } from './position'

/**
 * S417 (#386) : « Ce mois-ci ». L'horloge est posée sur les dates du fichier :
 * les événements passés sortent de `data/`, les tests restent vrais.
 */
const EVENEMENTS = JSON.parse(readFileSync('data/evenements.json', 'utf8')) as { id: string; titre: string; du: string }[]
const premier = [...EVENEMENTS].sort((a, b) => a.du.localeCompare(b.du)).at(0)

test('CA4 : sans événement à montrer, la rubrique n’existe pas', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2099-06-15T12:00:00'))
  const chargee = page.waitForResponse(/\/assets\/CeMoisCi-[^/]+\.js$/)
  await page.goto('./')
  await chargee
  await expect(page.getByText(/Quoi de neuf/).first()).toBeVisible()
  await expect(page.getByTestId('ce-mois-ci')).toHaveCount(0)
})

test('CA5, CA6, CA8 : au clavier, l’agenda reçoit un .ics sans requête', async ({ page }) => {
  test.skip(premier === undefined, 'aucun événement dans data/')
  await page.clock.setFixedTime(new Date(`${premier?.du ?? ''}T12:00:00`))
  await page.goto('./')
  const rubrique = page.getByTestId('ce-mois-ci')
  const titre = rubrique.locator('summary')
  await expect(titre).toHaveText(/ce mois-ci \(\d+\)$/)
  await titre.focus()
  await page.keyboard.press('Enter')
  const bouton = rubrique.getByRole('button', { name: new RegExp(`Ajouter à mon agenda.*${(premier?.titre ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) })
  await expect(bouton).toBeVisible()
  await bouton.focus()
  await page.waitForLoadState('networkidle')
  const requetes: string[] = []
  page.on('request', (r) => {
    if (!r.url().startsWith('blob:')) requetes.push(r.url())
  })
  const telechargement = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  const fichier = await telechargement
  expect(fichier.suggestedFilename()).toBe(`${premier?.id ?? ''}.ics`)
  const ics = readFileSync(await fichier.path(), 'utf8')
  expect(ics).toContain(`DTSTART;VALUE=DATE:${(premier?.du ?? '').replace(/-/g, '')}`)
  expect(ics).not.toMatch(/GEO:/)
  await expect(rubrique.getByRole('status').filter({ hasText: 'téléchargements' })).toHaveCount(1)
  // Les tuiles de la carte peuvent encore arriver : ce qui compte est qu'aucune requête ne parle de l'événement.
  expect(requetes.filter((u) => !u.startsWith('https://tile.openstreetmap.org/'))).toEqual([])
})

test.describe('en anglais', () => {
  test.use({ langue: 'en' })
  test('CA7 : la rubrique se dit en anglais, les mots des sources restent en français', async ({ page }) => {
    test.skip(premier === undefined, 'aucun événement dans data/')
    await page.clock.setFixedTime(new Date(`${premier?.du ?? ''}T12:00:00`))
    await page.goto('./')
    const titre = page.getByTestId('ce-mois-ci').locator('summary')
    await expect(titre).toHaveText(/this month \(\d+\)$/)
    await titre.click()
    await expect(page.getByTestId('ce-mois-ci').getByText(premier?.titre ?? '', { exact: true }).first()).toHaveAttribute('lang', 'fr')
  })
})
