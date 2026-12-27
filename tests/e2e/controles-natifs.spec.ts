import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirRepliFinal, sansTuiles, versLaCarte } from './reseau'

/**
 * S392 (#333, audit design et UX du 02/12, constats 14 et 18) : les
 * contrôles natifs prennent la palette, et les petites cibles grandissent.
 */

const ligne = (page: Page, nom: RegExp) =>
  page.getByTestId('liste').locator('button.ligne').filter({ has: page.locator('.ligne-nom', { hasText: nom }) })

async function ouvrirFiche(page: Page, recherche: string, nom: RegExp) {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill(recherche)
  await ligne(page, nom).click()
  await expect(page.getByTestId('fiche')).toBeVisible()
}

test('S392 (CA1) : le lien de source de la provenance mesure au moins 24 px de haut, au fil de la phrase', async ({ page }) => {
  await ouvrirFiche(page, 'gredam', /GreDam/)
  await ouvrirRepliFinal(page)
  const lien = page.getByTestId('fiche-source').getByRole('link').first()
  await expect(lien).toBeAttached()
  await expect.poll(() => lien.evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(24)
  // Toujours dans la phrase : pas un bloc qui casse la ligne.
  expect(await lien.evaluate((e) => getComputedStyle(e).display)).toMatch(/^inline/)
})

test('S392 (CA4) : le texte d’« Appeler » ne touche pas le bord du bouton', async ({ page }) => {
  await ouvrirFiche(page, 'gredam', /GreDam/)
  const appeler = page.getByRole('link', { name: /^Appeler le / }).first()
  const marges = await appeler.evaluate((e) => {
    const s = getComputedStyle(e)
    return [parseFloat(s.paddingLeft), parseFloat(s.paddingRight)]
  })
  expect(Math.min(...marges)).toBeGreaterThanOrEqual(8)
})

for (const theme of ['clair', 'sombre'] as const) {
  test(`S392 (CA2) : les radios d’« Apparence » sont à l’encre du thème, depuis S454 (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme === 'clair' ? 'dark' : 'light' })
    await sansTuiles(page)
    await page.goto('/')
    const radio = page.getByTestId(`theme-${theme}`)
    // Forcé à l'inverse du système : l'encre attendue est celle du thème choisi.
    // S454 : une sélection se dit à l'encre ; le bleu du navigateur reste exclu.
    await radio.check()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    const [accent, encre] = await radio.evaluate((e) => {
      const sonde = document.createElement('span')
      sonde.style.color = 'var(--encre)'
      document.body.append(sonde)
      const c = getComputedStyle(sonde).color
      sonde.remove()
      return [getComputedStyle(e).accentColor, c]
    })
    expect(accent).toBe(encre)
  })
}

test('S392 (CA3) : en thème sombre forcé, les boutons de zoom ne sont pas blancs', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('theme-sombre').check()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre')
  await versLaCarte(page)
  const zoom = page.getByRole('button', { name: 'Zoomer', exact: true })
  await expect(zoom).toBeVisible()
  const fond = await zoom.evaluate((e) => {
    // Le fond peint est celui du bouton, ou à défaut celui de son groupe.
    for (let n: Element | null = e; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor
      if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c
    }
    return 'transparent'
  })
  expect(fond).not.toBe('rgb(255, 255, 255)')
  // Les pictogrammes de MapLibre sont noirs : sur ce fond sombre, il faut les
  // inverser (revue adverse S392 : « fond non blanc » seul ne le gardait pas).
  const filtre = await zoom.locator('.maplibregl-ctrl-icon').evaluate((e) => getComputedStyle(e).filter)
  expect(filtre).toBe('invert(1)')
})

test('S392 (Inès) : le focus du zoom est le contour de l’application, pas l’ombre bleue de MapLibre', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await versLaCarte(page)
  const zoom = page.getByRole('button', { name: 'Zoomer', exact: true })
  await expect(zoom).toBeVisible()
  // Tab d'abord, puis le focus posé : le navigateur montre alors le focus
  // comme au clavier. « Maj » seule ne suffit pas à Safari après un toucher,
  // celui de la barre du bas (S625). Maj+Tab puis Tab ne revenait pas toujours au zoom
  // (des marqueurs arrivent entre-temps dans l'ordre de tabulation : porte
  // instable sur #356).
  await page.keyboard.press('Tab')
  await zoom.focus()
  await expect(zoom).toBeFocused()
  expect(await zoom.evaluate((e) => e.matches(':focus-visible'))).toBe(true)
  const style = await zoom.evaluate((e) => {
    const s = getComputedStyle(e)
    return { outline: s.outlineStyle, largeur: s.outlineWidth, ombre: s.boxShadow }
  })
  expect(style).toEqual({ outline: 'solid', largeur: '3px', ombre: 'none' })
})
