import { type Locator, type Page } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/** S642 (#341) : un départ choisi tient sur une ligne ; « Changer » déplie le reste. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

const peintEnBas = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect()
    return e.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 6))
  })

for (const largeur of [360, 390, 1280]) {
  test(`CA1 : à ${String(largeur)} px, le départ choisi et « Changer » sur une rangée`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 740 })
    await page.goto('/')
    const bloc = page.getByTestId('depart')
    await expect(bloc.locator('.groupe-titre')).toHaveText('Point de départ : Brignais (69)')
    await expect(page.getByRole('button', { name: 'Changer le point de départ' })).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByTestId('depart-choix')).toBeHidden()
    const boite = await bloc.boundingBox()
    expect(boite?.height).toBeLessThanOrEqual(76)
    // Le nom et le bouton se partagent la rangée, sans se couvrir.
    const [nom, bouton] = await Promise.all([bloc.locator('.groupe-titre').boundingBox(), page.getByTestId('changer-depart').boundingBox()])
    if (nom === null || bouton === null) throw new Error('rangée absente')
    expect(nom.x + nom.width).toBeLessThanOrEqual(bouton.x)
    // Dans le cadre, pas posé sur son bord : Safari l'y mettait (S628).
    // Le cadre est la carte, qui porte aussi le champ « Où ? Quoi ? » (S765).
    expect(nom.y).toBeGreaterThan(((await page.locator('.depart').filter({ has: bloc }).boundingBox())?.y ?? Infinity) + 2)
    expect(Math.abs(nom.y + nom.height / 2 - bouton.y - bouton.height / 2)).toBeLessThanOrEqual(4)
    expect(bouton.height).toBeGreaterThanOrEqual(44)
  })
}

test('CA1 : à 320 px et 200 % de texte, « Changer » passe sous le nom sans le couvrir', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/')
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  const nom = page.getByTestId('depart').locator('.groupe-titre')
  const bas = async () => ((await nom.boundingBox())?.y ?? 0) + ((await nom.boundingBox())?.height ?? 0)
  await expect.poll(async () => ((await page.getByTestId('changer-depart').boundingBox())?.y ?? 0) - (await bas())).toBeGreaterThanOrEqual(0)
  // Aucun mot plus large que le nom ne déborde.
  expect(await nom.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
})

test('CA2 : à 360 × 740, la première brasserie est peinte en entier', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  const ligne = page.locator('button.ligne').first()
  await expect(ligne).toBeVisible()
  await expect.poll(() => peintEnBas(ligne)).toBe(true)
})

test('CA3 : « Changer » déplie la phrase, « Autour de moi », la commune et l’effacement ; il replie aussi', async ({ page }) => {
  await page.goto('/')
  const changer = page.getByTestId('changer-depart')
  await changer.click()
  await expect(changer).toHaveAttribute('aria-expanded', 'true')
  await expect(changer).toBeFocused()
  const hauts: number[] = []
  for (const id of ['depart-vie-privee', 'autour-de-moi', 'recherche', 'autre-depart']) {
    await expect(page.getByTestId(id)).toBeVisible()
    hauts.push((await page.getByTestId(id).boundingBox())?.y ?? -1)
  }
  // La phrase d'abord (Léa, S8), l'effacement en dernier.
  expect(hauts).toEqual([...hauts].sort((a, b) => a - b))
  await changer.click()
  await expect(page.getByTestId('depart-choix')).toBeHidden()
})

test('CA4 : une commune choisie replie le bloc, le focus sur « Changer »', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('changer-depart').click()
  await page.getByTestId('recherche').fill('Lyon')
  await page.getByRole('option', { name: 'Lyon (69)', exact: true }).click()
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Point de départ : Lyon (69)')
  await expect(page.getByTestId('depart-choix')).toBeHidden()
  await expect(page.getByTestId('changer-depart')).toBeFocused()
})

test.describe('avec la position', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 45.764, longitude: 4.8357, accuracy: 25_000 } })
  test('CA4, CA5 : « Autour de moi » replie le bloc ; l’imprécision se lit, le focus sur « Changer »', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('changer-depart').click()
    await page.getByTestId('autour-de-moi').click()
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toContainText('Lyon')
    await expect(page.getByTestId('depart-choix')).toBeHidden()
    await expect(page.getByTestId('localisation-precision')).toBeVisible()
    await expect(page.getByTestId('changer-depart')).toBeFocused()
  })
})

/** Un refus, le même pour tous : Firefox sans autorisation pose la question et n'en revient pas (S628). */
const refuser = (page: Page) =>
  page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_ok, ko) => {
      ko?.({ code: 1, message: 'refus', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 })
    }
  })

test('CA5 : localisation refusée, le bloc reste déplié avec son message', async ({ page }) => {
  await refuser(page)
  await page.goto('/')
  await page.getByTestId('changer-depart').click()
  await page.getByTestId('autour-de-moi').click()
  await expect(page.getByTestId('localisation-erreur')).toBeVisible()
  await expect(page.getByTestId('recherche')).toBeVisible()
  await expect(page.getByTestId('autour-de-moi')).toBeEnabled()
})

test.describe('première visite', () => {
  test.use({ depart: 'aucun' })
  test('CA4 : un départ pris hors du bloc le replie, même après un refus ou une ville proposée', async ({ page }) => {
    await refuser(page)
    await page.goto('/')
    await page.getByTestId('autour-de-moi').click()
    await expect(page.getByTestId('localisation-erreur')).toBeVisible()
    await page.getByTestId('partir-de-brignais').click()
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Point de départ : Brignais (69)')
    await expect(page.getByTestId('depart-choix')).toBeHidden()
  })
})
