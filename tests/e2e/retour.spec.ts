import { expect, test } from './position'
import { sansTuiles } from './reseau'

/**
 * S435 (#462) : le geste « retour » referme la fiche au lieu de quitter
 * l'application. Chaque test arrive d'une page d'avant (`about:blank`) :
 * « quitter », c'est y revenir.
 */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('about:blank')
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

const estDansLApplication = (adresse: string) => adresse.startsWith('http://localhost')

test('« retour » referme la fiche, l’application reste, et le focus revient à la ligne', async ({ page }) => {
  const ligne = page.locator('button.ligne').first()
  await ligne.click()
  await expect(page.getByTestId('fiche')).toHaveCount(1)
  // L'adresse n'a pas changé : rien de la fiche n'y est écrit.
  expect(new URL(page.url()).hash).toBe('')
  await page.getByTestId('fiche').getByRole('link').first().focus()
  await page.goBack()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  expect(estDansLApplication(page.url())).toBe(true)
  await expect(ligne).toBeFocused()
  await expect(ligne).toBeInViewport()
  // « Suivant » la rouvre.
  await page.goForward()
  await expect(page.getByTestId('fiche')).toHaveCount(1)
})

test('d’une fiche à l’autre, un seul « retour » referme', async ({ page }) => {
  const lignes = page.locator('button.ligne')
  await lignes.nth(0).click()
  await expect(page.getByTestId('fiche')).toHaveCount(1)
  await lignes.nth(2).click()
  await expect(lignes.nth(2)).toHaveAttribute('aria-expanded', 'true')
  await page.goBack()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  expect(estDansLApplication(page.url())).toBe(true)
  // L'entrée de la première fiche n'est pas restée derrière.
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('refermée par l’écran, la fiche ne laisse pas d’entrée derrière elle', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await page.getByTestId('refermer-fiche').click()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.history.state as unknown)).toBeNull()
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('recharger fiche ouverte : personne ne recule, et la ligne rouvre la fiche au premier toucher', async ({ page }) => {
  const ligne = page.locator('button.ligne').first()
  await ligne.click()
  await expect(page.getByTestId('fiche')).toHaveCount(1)
  await page.reload()
  await expect(ligne).toBeVisible()
  expect(estDansLApplication(page.url())).toBe(true)
  // L'entrée ne garde pas un nom sans fiche : sinon le premier toucher
  // trouverait une entrée de fiche déjà là.
  await expect.poll(() => page.evaluate(() => window.history.state as unknown)).toBeNull()
  await ligne.click()
  await expect(page.getByTestId('fiche')).toHaveCount(1)
})

// Revue adverse S435 : le navigateur remettait le défilement du moment de
// la première ouverture, et la page sautait en haut.
for (const geste of ['le bouton « Refermer la fiche »', '« retour »'] as const) {
  test(`une fiche lue plus bas, refermée par ${geste} : la page ne saute pas`, async ({ page }) => {
    const lignes = page.locator('button.ligne')
    await lignes.nth(0).click()
    const loin = lignes.nth(12)
    await loin.scrollIntoViewIfNeeded()
    await loin.click()
    await expect(loin).toHaveAttribute('aria-expanded', 'true')
    await page.getByTestId('refermer-fiche').scrollIntoViewIfNeeded()
    await page.getByTestId('refermer-fiche').focus()
    const avant = await page.evaluate(() => window.scrollY)
    expect(avant).toBeGreaterThan(1000)
    if (geste === '« retour »') await page.goBack()
    else await page.getByTestId('refermer-fiche').click()
    await expect(page.getByTestId('fiche')).toHaveCount(0)
    await expect(loin).toBeFocused()
    await expect(loin).toBeInViewport()
    // Stable : la restauration du navigateur arrivait après le rendu.
    await page.waitForTimeout(300)
    await expect(loin).toBeInViewport()
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500)
  })
}

test('« retour » ne prend pas le focus quand il n’était pas dans la fiche', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await expect(page.getByTestId('fiche')).toHaveCount(1)
  await page.getByTestId('recherche').focus()
  await page.goBack()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await expect(page.getByTestId('recherche')).toBeFocused()
})

test('la fiche ouverte sort de la liste : elle se referme, et son entrée part avec elle', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await expect(page.getByTestId('fiche')).toHaveCount(1)
  await page.getByTestId('recherche').fill('zzzzqq')
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.history.state as unknown)).toBeNull()
  // La recherche effacée, la fiche ne revient pas toute seule.
  await page.getByTestId('recherche').fill('')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('un lien collé par-dessus une fiche ouverte : « retour » rend la fiche et vide la recherche du lien', async ({ page }) => {
  const lignes = page.locator('button.ligne')
  const a = (await lignes.nth(0).getAttribute('data-nom')) ?? ''
  const b = (await lignes.nth(3).getAttribute('data-nom')) ?? ''
  await lignes.nth(0).click()
  await expect(page.getByTestId('fiche')).toHaveCount(1)
  await page.evaluate((nom) => {
    window.location.hash = `fiche=${encodeURIComponent(nom)}`
  }, b)
  await expect(page.getByTestId('recherche')).toHaveValue(b)
  await page.goBack()
  await expect(page.getByTestId('recherche')).toHaveValue('')
  await expect(page.locator(`button.ligne[data-nom="${a}"]`)).toHaveAttribute('aria-expanded', 'true')
})

test('un lien partagé ne touche pas à l’historique', async ({ page }) => {
  const nom = (await page.locator('button.ligne').first().getAttribute('data-nom')) ?? ''
  expect(nom).not.toBe('')
  await page.goto('about:blank')
  await page.goto(`/#fiche=${encodeURIComponent(nom)}`)
  await expect(page.getByTestId('fiche')).toHaveCount(1)
  expect(await page.evaluate(() => window.history.state as unknown)).toBeNull()
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})
