import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { etatDeLaLigne } from '../../src/core/horaires'
import type { Brasserie } from '../../src/core/schema'
import { expect, test } from './position'
import { attendreSuite, sansTuiles, versLaCarte, versLeCarnet } from './reseau'

/** S726 (#531, #525) : les restes du carnet et de la barre du bas. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  // Samedi 17/10, 15 h à Paris.
  await page.clock.setFixedTime(new Date('2026-10-17T13:00:00Z'))
})

const ouvrir = async (page: Page) => {
  await page.goto('/')
  await attendreSuite(page)
}

/** La première ligne, gardée en favori ; rend son nom. */
async function unFavori(page: Page): Promise<string> {
  const ligne = page.locator('button.ligne').first()
  const nom = (await ligne.getAttribute('data-nom')) ?? ''
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  return nom
}

const INSTANT = new Date('2026-10-17T13:00:00Z')
const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
/** Une brasserie en activité dont la grille ne dit rien de cet instant. */
const MUETTE = FICHES.find((b) => b.horaires !== undefined && b.fermee === undefined && etatDeLaLigne(b, INSTANT) === undefined)?.n ?? ''

test('CA1 : une grille muette sur le moment renvoie à la fiche, sur la ligne comme dans le carnet', async ({ page }) => {
  expect(MUETTE).not.toBe('')
  await ouvrir(page)
  await page.getByTestId('recherche').fill(MUETTE)
  const ligne = page.locator(`button.ligne[data-nom="${MUETTE}"]`)
  await expect(ligne.getByTestId('ligne-horaires-en-fiche')).toHaveText('Horaires à lire dans la fiche')
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-etat')).toHaveText('Horaires à lire dans la fiche')
})

test.describe('avec « Autour de moi »', () => {
  for (const [precision, dite] of [[4000, true], [20, false]] as const) {
    test(`CA2 : une position à ${String(precision)} m près, ${dite ? 'le carnet le rappelle' : 'le carnet n’ajoute rien'}`, async ({ page, context }) => {
      await context.grantPermissions(['geolocation'])
      await context.setGeolocation({ latitude: 45.6745, longitude: 4.7545, accuracy: precision })
      await ouvrir(page)
      await page.getByTestId('changer-depart').click()
      await page.getByTestId('autour-de-moi').click()
      await expect(page.getByTestId('depart')).toContainText('votre position')
      await unFavori(page)
      await versLeCarnet(page)
      const rappel = page.getByTestId('carnet-precision')
      if (dite) await expect(rappel).toHaveText(/à environ 4 km près/)
      else await expect(rappel).toHaveCount(0)
    })
  }
})

test('CA3 : « avance » après un retour au carnet rouvre la fiche seule, avec « Revenir au carnet »', async ({ page }) => {
  await ouvrir(page)
  const nom = await unFavori(page)
  await versLeCarnet(page)
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('revenir-carnet')).toBeVisible()
  await page.goBack()
  await expect(page.getByTestId('mon-carnet')).toBeVisible()
  await page.goForward()
  await expect(page.getByTestId('revenir-carnet')).toBeVisible()
  await expect(page.locator('button.ligne')).toHaveCount(1)
  await expect(page.locator(`button.ligne[data-nom="${nom}"]`)).toHaveAttribute('aria-expanded', 'true')
  await page.getByTestId('revenir-carnet').click()
  await expect(page.getByTestId('mon-carnet')).toBeVisible()
})

test('CA3 : après « Carte » puis « avance », « Revenir au carnet » revient au carnet', async ({ page }) => {
  await ouvrir(page)
  await unFavori(page)
  await versLeCarnet(page)
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('revenir-carnet')).toBeVisible()
  await page.getByTestId('ecran-carte').click()
  await page.goForward()
  await page.getByTestId('revenir-carnet').click()
  await expect(page.getByTestId('mon-carnet')).toBeVisible()
})

test('CA4 : le second toucher d’un double toucher sur « Voir toute la liste » n’ouvre rien', async ({ page }) => {
  await ouvrir(page)
  await unFavori(page)
  await versLeCarnet(page)
  await page.getByTestId('carnet-voir').click()
  // Les deux gestes sans délai de test entre eux : le second arrive sur la liste rendue.
  await page.evaluate(
    () =>
      new Promise<void>((fini) => {
        addEventListener(
          'popstate',
          () => {
            setTimeout(() => {
              document.querySelectorAll<HTMLButtonElement>('button.ligne')[2].click()
              fini()
            }, 100)
          },
          { once: true },
        )
        document.querySelector<HTMLButtonElement>('[data-testid=rendre-la-liste]')?.click()
      }),
  )
  await expect(page.getByTestId('rendre-la-liste')).toHaveCount(0)
  await expect(page.locator('button.ligne[aria-expanded=true]')).toHaveCount(0)
  // Passé ce délai (500 ms), la ligne s'ouvre comme d'habitude.
  await page.waitForTimeout(700)
  await page.locator('button.ligne').nth(2).click()
  await expect(page.locator('button.ligne').nth(2)).toHaveAttribute('aria-expanded', 'true')
})

test('CA5 : sur « Mon carnet », les avis sur les favoris hors de la liste ne passent pas avant le titre', async ({ page }) => {
  await ouvrir(page)
  // Une favorite à des centaines de kilomètres de Brignais : hors de la liste autour du départ.
  await page.getByTestId('recherche').fill(MUETTE)
  await page.locator(`button.ligne[data-nom="${MUETTE}"]`).click()
  await page.getByTestId('bouton-favori').click()
  await page.getByTestId('recherche').fill('')
  await expect(page.getByTestId('favoris-caches')).toBeVisible()
  await versLeCarnet(page)
  await expect(page.getByTestId('mon-carnet')).toBeVisible()
  await expect(page.getByTestId('favoris-caches')).toBeHidden()
  await versLaCarte(page)
  await expect(page.getByTestId('favoris-caches')).toBeVisible()
})
