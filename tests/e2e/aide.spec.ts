import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './position'
import { attendreSuite, ouvrirDepart, ouvrirFiltres, ouvrirGardes, sansTuiles, versLeCarnet } from './reseau'

/** S640 (#345) : une aide en un seul endroit, ouverte depuis l'en-tête ou depuis la question qu'on se pose. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await attendreSuite(page)
})

/** L'entrée dépliée et focalisée, son titre peint : ni hors de la fenêtre, ni sous l'en-tête collé (§1bis). */
const entree = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement
    const d = a?.parentElement
    const r = a?.getBoundingClientRect()
    const peint = (y: number) => r !== undefined && a?.contains(document.elementFromPoint(r.left + 30, y)) === true
    return d instanceof HTMLDetailsElement && d.open && r !== undefined && peint(r.top + 3) && peint(r.bottom - 3)
      ? d.dataset.sujet
      : undefined
  })

for (const largeur of [320, 360, 390, 412, 900, 948, 1280]) {
  test(`CA1 : à ${String(largeur)} px, « Aide » ouvre six entrées repliées ; l’en-tête ne grandit pas`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 740 })
    const bouton = page.getByTestId('ouvrir-aide')
    const r = await bouton.boundingBox()
    expect(r?.height).toBeGreaterThanOrEqual(44)
    // Une rangée dès 360 px. Plus étroit, « Installer » passe dessous, comme avant l'aide (96 px).
    const hauteur = await page.locator('.entete').evaluate((e) => e.getBoundingClientRect().height)
    expect(hauteur).toBeLessThanOrEqual(largeur < 360 ? 96 : largeur < 900 ? 60 : 80)
    await bouton.click()
    const aide = page.getByRole('dialog', { name: 'Aide' })
    await expect(aide.locator('details')).toHaveCount(6)
    await expect(aide.locator('details[open]')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
  })
}

test('CA2 : chaque question ouvre son entrée, dépliée, le focus dessus', async ({ page }) => {
  await ouvrirDepart(page)
  await page.getByTestId('voir-vie-privee').click()
  await expect.poll(() => entree(page)).toBe('vie-privee')
  await page.getByTestId('fermer-aide').click()
  await ouvrirFiltres(page)
  await page.getByTestId('voir-categories').click()
  await expect.poll(() => entree(page)).toBe('categories')
  await expect(page.getByTestId('aide-categories').locator('dt')).toHaveCount(5)
  await page.getByTestId('fermer-aide').click()
  await page.locator('button.ligne').first().click()
  await page.getByTestId('voir-confiance').click()
  await expect.poll(() => entree(page)).toBe('confiance')
  await page.getByTestId('fermer-aide').click()
  await page.getByTestId('voir-corriger').click()
  await expect.poll(() => entree(page)).toBe('corriger')
  await page.getByTestId('fermer-aide').click()
  await page.locator('button.ligne').first().click()
  await ouvrirGardes(page)
  await page.getByTestId('carnet-vie-privee').click()
  await expect.poll(() => entree(page)).toBe('vie-privee')
})

test('CA2 : à 320 px et 200 % de texte, l’entrée demandée se lit sous l’en-tête, sans déborder', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await page.getByTestId('voir-corriger').click()
  await expect.poll(() => entree(page)).toBe('corriger')
  const deborde = () => page.getByTestId('aide').evaluate((d) => d.scrollWidth - d.clientWidth)
  await expect.poll(deborde).toBeLessThanOrEqual(0)
  // Une police de secours plus large (la CI du 27/12) : « Fermer » passe dessous plutôt que dehors.
  await page.addStyleTag({ content: '* { font-family: "DejaVu Sans", monospace !important; }' })
  await expect.poll(deborde).toBeLessThanOrEqual(0)
  // Firefox, sur la CI, prend une police plus large encore : un mot de titre dépassait de 17 px (S628).
  await page.addStyleTag({ content: '* { letter-spacing: 0.12em !important; }' })
  await expect.poll(deborde).toBeLessThanOrEqual(0)
})

const FERMETURES: Record<string, (page: Page) => Promise<void>> = {
  'Échap': (page) => page.keyboard.press('Escape'),
  '« Fermer »': (page) => page.getByTestId('fermer-aide').click(),
  'un toucher à côté': (page) => page.mouse.click(2, 2),
}
for (const [nom, fermer] of Object.entries(FERMETURES)) {
  test(`CA3 : ${nom} referme l’aide seule, et le focus revient à la question`, async ({ page }) => {
    await page.locator('button.ligne').first().click()
    const question = page.getByTestId('voir-confiance')
    await question.scrollIntoViewIfNeeded()
    const avant = await page.evaluate(() => window.scrollY)
    await question.click()
    await expect(page.getByTestId('aide')).toBeVisible()
    await fermer(page)
    await expect(page.getByTestId('aide')).toHaveCount(0)
    await expect(question).toBeFocused()
    await expect(page.getByTestId('fiche')).toBeVisible()
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - avant)).toBeLessThan(2)
  })
}

test('« retour » referme l’aide seule : la fiche reste, puis se referme à son tour', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await page.getByTestId('voir-confiance').click()
  await expect(page.getByTestId('aide')).toBeVisible()
  await page.goBack()
  await expect(page.getByTestId('aide')).toHaveCount(0)
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(page.getByTestId('voir-confiance')).toBeFocused()
  await page.goBack()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
})

test('« retour », l’aide ouverte sur une fiche vue du carnet : la vue reste', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await versLeCarnet(page)
  await page.getByTestId('carnet-voir').click()
  for (const fermer of [() => page.goBack(), () => page.keyboard.press('Escape')]) {
    await page.getByTestId('voir-confiance').click()
    await expect(page.getByTestId('aide')).toBeVisible()
    await fermer()
    await expect(page.getByTestId('aide')).toHaveCount(0)
    await expect(page.getByTestId('revenir-carnet')).toBeVisible()
  }
  await page.getByTestId('revenir-carnet').click()
  await expect(page.getByTestId('ecran-carnet')).toHaveAttribute('aria-current', 'page')
})

test('fermée par son bouton, l’aide ne laisse rien derrière elle dans l’historique', async ({ page }) => {
  const avant = await page.evaluate(() => JSON.stringify(window.history.state))
  await page.getByTestId('ouvrir-aide').click()
  await expect.poll(() => page.evaluate(() => JSON.stringify(window.history.state))).not.toBe(avant)
  await page.getByTestId('fermer-aide').click()
  await expect.poll(() => page.evaluate(() => JSON.stringify(window.history.state))).toBe(avant)
})

test('sélectionner du texte jusqu’en dehors ne ferme pas l’aide, dans un sens ni dans l’autre', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await ouvrirDepart(page)
  await page.getByTestId('voir-vie-privee').click()
  const p = await page.getByTestId('confidentialite').locator('p').first().boundingBox()
  if (p === null) throw new Error('paragraphe absent')
  for (const [a, b] of [[p.x + 40, 40], [40, p.x + 40]] as const) {
    await page.mouse.move(a, p.y + 8)
    await page.mouse.down()
    await page.mouse.move(b, p.y + 8, { steps: 5 })
    await page.mouse.up()
    await expect(page.getByTestId('aide')).toBeVisible()
  }
})

test('derrière l’aide, la page ne défile pas', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright ne simule pas la molette sous WebKit mobile (S628)')
  await page.getByTestId('ouvrir-aide').click()
  await expect(page.getByTestId('aide')).toBeVisible()
  const avant = await page.evaluate(() => window.scrollY)
  await page.mouse.move(4, 700)
  await page.mouse.wheel(0, 600)
  // Une molette n'a pas d'évènement de fin : le temps qu'elle défilerait.
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.scrollY)).toBe(avant)
})

test('CA3 : rouvrir la même entrée après l’avoir fermée marche encore', async ({ page }) => {
  for (let i = 0; i < 2; i++) {
    await ouvrirDepart(page)
    await page.getByTestId('voir-vie-privee').click()
    await expect(page.getByTestId('confidentialite')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('aide')).toHaveCount(0)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test(`l’aide entière, dépliée, sans défaut d’accessibilité (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.getByTestId('ouvrir-aide').click()
    await page.getByTestId('aide').locator('details').evaluateAll((l) => {
      for (const d of l) (d as HTMLDetailsElement).open = true
    })
    const { violations } = await new AxeBuilder({ page }).include('[data-testid="aide"]').analyze()
    expect(violations.map((v) => v.id)).toEqual([])
  })
}

test.describe('S644 (#538) : l’aide lente à arriver', () => {
  // Le service worker répondrait à la place du réseau.
  test.use({ serviceWorkers: 'block' })
  test('CA1, CA2 : le panneau s’ouvre tout de suite, et ne prend plus le focus d’un champ', async ({ page }) => {
    let livrer: () => void = () => undefined
    const attente = new Promise<void>((r) => { livrer = r })
    await page.route(/\/assets\/Aide-[^/]+\.js$/, async (route) => {
      await attente
      await route.continue()
    })
    const bouton = page.getByTestId('ouvrir-aide')
    await bouton.click()
    await expect(page.getByTestId('aide')).toContainText('Ouverture de l’aide…')
    await page.getByTestId('fermer-aide').click()
    await expect(bouton).toBeFocused()
    // Rouverte sur une entrée précise, le contenu arrive panneau ouvert.
    await ouvrirDepart(page)
    await page.getByTestId('voir-vie-privee').click()
    await expect(page.getByTestId('aide')).toContainText('Ouverture de l’aide…')
    livrer()
    await expect.poll(() => entree(page)).toBe('vie-privee')
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('voir-vie-privee')).toBeFocused()
  })
  test('CA1 : refermée avant l’arrivée du contenu, elle ne se rouvre pas et laisse la frappe', async ({ page }) => {
    let livrer: () => void = () => undefined
    const attente = new Promise<void>((r) => { livrer = r })
    await page.route(/\/assets\/Aide-[^/]+\.js$/, async (route) => {
      await attente
      await route.continue()
    })
    await page.getByTestId('ouvrir-aide').click()
    await page.getByTestId('fermer-aide').click()
    const recherche = page.getByTestId('recherche')
    await recherche.pressSequentially('nin')
    const arrive = page.waitForResponse(/\/assets\/Aide-/)
    livrer()
    await (await arrive).finished()
    await recherche.pressSequentially('kasi')
    await expect(recherche).toHaveValue('ninkasi')
    await expect(recherche).toBeFocused()
    await expect(page.getByTestId('aide')).toHaveCount(0)
  })
})
