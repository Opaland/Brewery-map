import AxeBuilder from '@axe-core/playwright'
import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles, versLaCarte, versLaListe, versLeCarnet } from './reseau'

/** Contraste élevé et couleurs forcées (S505, #276, persona Inès). */
async function sous7(page: Page) {
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish()
  })
  const r = await new AxeBuilder({ page }).withRules(['color-contrast-enhanced']).exclude('.maplibregl-map').analyze()
  // La règle doit avoir mesuré quelque chose : sinon elle passe à vide.
  expect(r.passes.flatMap((p) => p.nodes).length).toBeGreaterThan(10)
  return r.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')} : ${n.any[0]?.message ?? ''}`))
}

async function balayer(page: Page) {
  expect(await sous7(page)).toEqual([])
  await ouvrirFiltres(page)
  expect(await sous7(page)).toEqual([])
  await page.getByTestId('recherche').fill('caribrew')
  await page.locator('button.ligne[data-nom="Caribrew"]').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  expect(await sous7(page)).toEqual([])
  // La carte et le carnet sont deux autres écrans (S495) : la barre, la légende, une entrée.
  await page.getByRole('button', { name: /^Ajouter à mes favoris/ }).click()
  await versLaCarte(page)
  expect(await sous7(page)).toEqual([])
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-entree').first()).toBeVisible()
  expect(await sous7(page)).toEqual([])
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`« plus de contraste », ${colorScheme === 'light' ? 'clair' : 'sombre'} : tout texte à 7:1`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, contrast: 'more' })
    await sansTuiles(page)
    await page.goto('/')
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await balayer(page)
  })

  test(`couleurs forcées, ${colorScheme === 'light' ? 'clair' : 'sombre'} : pastilles et marqueurs gardent leur couleur`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari n’a pas de mode « couleurs forcées » : la palette émulée y est à moitié appliquée (S625)')
    await page.emulateMedia({ colorScheme, forcedColors: 'active' })
    await sansTuiles(page)
    await page.goto('/')
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await ouvrirFiltres(page)
    const fonds = (selecteur: string) =>
      page.locator(selecteur).evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor))
    const page0 = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    // Les quatre pastilles pleines des filtres : quatre couleurs, aucune du fond.
    const pastilles = await fonds('.categories .case:not(.cat-0) > .pastille')
    expect(new Set(pastilles).size).toBe(4)
    expect(pastilles).not.toContain(page0)
    const cerne = await page.locator('.categories .cat-1 .pastille').first().evaluate((e) => getComputedStyle(e).outlineColor)
    // La couleur système, pas celle du texte : WebKit répond à `forced-colors`
    // sans remplacer les couleurs de la page.
    const encreSysteme = await page.evaluate(() => {
      const sonde = document.createElement('span')
      sonde.style.color = 'CanvasText'
      document.body.append(sonde)
      const couleur = getComputedStyle(sonde).color
      sonde.remove()
      return couleur
    })
    expect(cerne).toBe(encreSysteme)
    await versLaCarte(page)
    await expect.poll(() => page.locator('.marqueur:not(.marqueur-groupe)').count()).toBeGreaterThan(1)
    const marqueurs = await fonds('.marqueur:not(.marqueur-groupe)')
    expect(marqueurs).not.toContain(page0)
    expect(new Set(marqueurs).size).toBeGreaterThan(1)
    // Relevé par Inès : un raccourci actif se distingue, et le zoom ne s'efface pas.
    const peint = (nom: string) =>
      page.getByRole('button', { name: nom, exact: true }).evaluate((e) => {
        const c = getComputedStyle(e)
        return `${c.backgroundColor} ${c.color}`
      })
    // Les raccourcis sont sur l'écran de la liste (S495).
    await versLaListe(page)
    await page.getByRole('button', { name: 'Boire sur place', exact: true }).click()
    await expect.poll(() => peint('Boire sur place')).not.toBe(await peint('Acheter'))
    expect(await page.locator('.maplibregl-ctrl-zoom-in .maplibregl-ctrl-icon').evaluate((e) => getComputedStyle(e).filter)).toBe('none')
  })
}

test('couleurs forcées claires, « sombre » choisi ici : le zoom n’est pas inversé', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active' })
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('theme-sombre').check()
  await versLaCarte(page)
  expect(await page.locator('.maplibregl-ctrl-zoom-in .maplibregl-ctrl-icon').evaluate((e) => getComputedStyle(e).filter)).toBe('none')
})

test('« sombre » choisi ici, « plus de contraste » demandé au système : 7:1 aussi', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', contrast: 'more' })
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('theme-sombre').check()
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset['theme'])).toBe('sombre')
  await balayer(page)
})
