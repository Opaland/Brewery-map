import type { Page } from '@playwright/test'
import { lireGarde } from './garde'
import { expect, test } from './position'
import { sansTuiles, versLeCarnet } from './reseau'

/** S794 (#612) : les étapes de la tournée se cochent parmi les favoris. */
async function cinqFavoris(page: Page): Promise<string[]> {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  for (const rang of [0, 1, 2, 3, 4]) {
    await page.locator('button.ligne').nth(rang).click()
    await page.getByTestId('bouton-favori').click()
    await page.locator('button.ligne').nth(rang).click()
  }
  await versLeCarnet(page)
  await page.getByTestId('tournee-choix').locator('summary').click()
  const lignes = await page.getByTestId('tournee-choix').locator('label').allTextContents()
  // La commune suit le nom : deux coins ne se mélangent pas (Samir).
  for (const l of lignes) expect(l).toMatch(/ · ./)
  return lignes.map((l) => l.split(' · ')[0] ?? '')
}
const cases = (page: Page) => page.getByTestId('tournee-choix').getByRole('checkbox')
const cochees = (page: Page) => cases(page).evaluateAll((c) => c.map((x) => (x as HTMLInputElement).checked))
/** Les quatre cochées d'avance vont de proche en proche : pas toujours les quatre premières cases. */
const laissee = async (page: Page) => {
  const c = await cochees(page)
  expect(c.filter(Boolean)).toHaveLength(4)
  return c.indexOf(false)
}
const etapesDuLien = async (page: Page) => {
  const url = new URL((await page.getByTestId('tournee-lien').getAttribute('href')) ?? '')
  return (url.searchParams.get('waypoints') ?? '').split('|').length + 1
}

test('CA1, CA2, CA3 : quatre cochées d’avance, on en change, les favoris restent', async ({ page }) => {
  const noms = await cinqFavoris(page)
  expect(noms).toHaveLength(5)
  const libre = await laissee(page)
  const otee = libre === 0 ? 1 : 0
  await expect(cases(page).nth(libre)).toBeDisabled()
  await expect(page.getByTestId('tournee-plein')).toBeVisible()

  await cases(page).nth(otee).uncheck()
  await expect(page.getByTestId('tournee-plein')).toHaveCount(0)
  expect(await etapesDuLien(page)).toBe(3)
  await cases(page).nth(libre).check()
  expect(await cochees(page)).toEqual([0, 1, 2, 3, 4].map((i) => i !== otee))
  const phrase = page.getByTestId('tournee').locator('p').first()
  await expect(phrase).toContainText(noms[libre] ?? '?')
  await expect(phrase).not.toContainText(noms[otee] ?? '?')
  await expect(phrase).not.toContainText('plus proches sur')
  expect(await etapesDuLien(page)).toBe(4)
  await expect(page.getByTestId('tournee-vie-privee')).toContainText('la première étape, sauf dans le texte, est la plus proche de lui')
  await expect.poll(async () => ((await lireGarde(page)) as { favoris: string[] }).favoris.length).toBe(5)
})

test('CA4 : une seule étape cochée, le choix reste ouvert et garde le focus', async ({ page }) => {
  await cinqFavoris(page)
  const libre = await laissee(page)
  const autres = [0, 1, 2, 3, 4].filter((i) => i !== libre)
  const gardee = autres.pop() ?? -1
  for (const i of autres) await cases(page).nth(i).uncheck()
  await expect(page.getByTestId('tournee-trop-court')).toBeVisible()
  await expect(page.getByTestId('tournee-lien')).toHaveCount(0)
  await expect(cases(page).nth(autres.at(-1) ?? -1)).toBeFocused()
  await cases(page).nth(libre).check()
  await expect(page.getByTestId('tournee-lien')).toBeVisible()
  expect(await cochees(page)).toEqual([0, 1, 2, 3, 4].map((i) => i === libre || i === gardee))
})

test('CA5 : le choix tient au rechargement, et « Reprendre les plus proches » l’oublie', async ({ page }) => {
  const noms = await cinqFavoris(page)
  const depart = await cochees(page)
  const [un = -1, deux = -1] = depart.flatMap((c, i) => (c ? [i] : []))
  for (const i of [un, deux]) await cases(page).nth(i).uncheck()
  await expect.poll(async () => ((await lireGarde(page)) as { etapes?: string[] }).etapes?.length).toBe(2)
  await page.reload()
  await versLeCarnet(page)
  await expect(page.getByTestId('tournee').locator('p').first()).not.toContainText(noms[un] ?? '?')
  await page.getByTestId('tournee-choix').locator('summary').click()
  expect(await cochees(page)).toEqual(depart.map((c, i) => c && i !== un && i !== deux))
  await page.getByTestId('tournee-proches').click()
  expect(await cochees(page)).toEqual(depart)
  await expect(page.getByTestId('tournee-choix').locator('summary')).toBeFocused()
  await expect.poll(async () => 'etapes' in ((await lireGarde(page)) as object)).toBe(false)
})
