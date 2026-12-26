import { type Locator } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/**
 * S463 (#472, choix de Cédric du 26/12) : fermée, une ligne ne peint que deux
 * lignes de sa citation ; ouverte, tout. La raison d'un « À confirmer » ne se
 * coupe jamais (§0), l'impression non plus.
 */
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

/** Ce qui est peint de la citation : son nombre de lignes, et ce qui dépasse. */
const lire = (ligne: Locator) =>
  ligne.locator('.ligne-note').evaluate((note) => {
    const style = getComputedStyle(note)
    const hauteurDeLigne = parseFloat(style.lineHeight)
    return {
      lignes: Math.round(note.getBoundingClientRect().height / hauteurDeLigne),
      coupee: note.scrollHeight > note.clientHeight + 1,
    }
  })

/** La première ligne fermée, de ces catégories, dont la citation est longue. */
async function ligneLongue(lignes: Locator): Promise<Locator> {
  const n = await lignes.count()
  for (let i = 0; i < n; i += 1) {
    if (((await lignes.nth(i).locator('.ligne-note').textContent()) ?? '').length > 160) return lignes.nth(i)
  }
  throw new Error('aucune citation longue dans cette liste')
}

test('CA1, CA2, CA4 : fermée, deux lignes de citation ; ouverte, tout ; le nom accessible garde tout', async ({ page }) => {
  const ligne = await ligneLongue(page.locator('button.ligne:not(.cat-0)'))
  await expect.poll(() => lire(ligne)).toMatchObject({ lignes: 2, coupee: true })
  // Le lecteur d'écran lit le texte entier : il est dans le DOM, pas retiré.
  const entier = ((await ligne.locator('.ligne-note').textContent()) ?? '').replace(/\s+/g, ' ').trim()
  expect(entier.length).toBeGreaterThan(160)
  expect(((await ligne.textContent()) ?? '').replace(/\s+/g, ' ')).toContain(entier)
  await ligne.click()
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await expect.poll(async () => (await lire(ligne)).coupee).toBe(false)
  expect((await lire(ligne)).lignes).toBeGreaterThan(2)
})

test('CA3 : la raison d’un « À confirmer » n’est jamais coupée', async ({ page }) => {
  // La couche OpenStreetMap et un rayon large : des « À confirmer » en nombre.
  await page.getByTestId('rayon').fill('100')
  const lignes = page.locator('button.ligne.cat-0')
  await expect(lignes.first()).toBeVisible()
  const lus = await lignes.evaluateAll((toutes) =>
    toutes.map((l) => {
      const note = l.querySelector('.ligne-note') as HTMLElement
      return {
        coupee: note.scrollHeight > note.clientHeight + 1,
        lignes: Math.round(note.getBoundingClientRect().height / parseFloat(getComputedStyle(note).lineHeight)),
      }
    }),
  )
  expect(lus.length).toBeGreaterThan(0)
  expect(lus.filter((l) => l.coupee)).toEqual([])
  // Sans une raison de plus de deux lignes, le test ne prouverait rien.
  expect(Math.max(...lus.map((l) => l.lignes))).toBeGreaterThan(2)
})

test('CA5 : à l’impression, la citation est entière', async ({ page }) => {
  const ligne = await ligneLongue(page.locator('button.ligne:not(.cat-0)'))
  await expect.poll(async () => (await lire(ligne)).coupee).toBe(true)
  await page.emulateMedia({ media: 'print' })
  await expect.poll(async () => (await lire(ligne)).coupee).toBe(false)
})
