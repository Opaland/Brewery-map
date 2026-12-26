import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/**
 * S451, « L'étiquette » (choix de Cédric du 26/12) : la sélection se dit à
 * l'encre, un filet remplace les ombres, l'en-tête est d'un cuivre uni.
 * Seuils nommés : WCAG 1.4.11 (3:1 pour ce qui dit un état) et 1.4.3
 * (4,5:1 pour un texte).
 */
function contraste(a: string, b: string): number {
  const lum = (c: string) => {
    const [r = 0, g = 0, bl = 0] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
      const x = Number(v) / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

async function ouvrir(page: Page, schema: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: schema, reducedMotion: 'reduce' })
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  // Les transitions faussent une lecture de couleur (§1bis).
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' })
}

for (const schema of ['light', 'dark'] as const) {
  const theme = schema === 'light' ? 'clair' : 'sombre'

  test(`CA3 : une case cochée se distingue d’une case décochée par son bord, 3:1 au moins (thème ${theme})`, async ({ page }) => {
    await ouvrir(page, schema)
    await ouvrirFiltres(page)
    const cochee = page.getByTestId('categorie-1')
    const autre = page.getByTestId('categorie-2')
    await expect(cochee).toBeChecked()
    await autre.uncheck()
    const bord = (id: string) =>
      page.getByTestId(id).evaluate((e) => getComputedStyle(e.closest('label') as HTMLElement).borderTopColor)
    await expect
      .poll(async () => contraste(await bord('categorie-1'), await bord('categorie-2')))
      .toBeGreaterThanOrEqual(3)
  })

  test(`CA4 : un raccourci actif est plein à l’encre, texte à 4,5:1 au moins (thème ${theme})`, async ({ page }) => {
    await ouvrir(page, schema)
    await ouvrirFiltres(page)
    const surPlace = page.getByTestId('raccourci-surPlace')
    await surPlace.click()
    await expect(surPlace).toHaveAttribute('aria-pressed', 'true')
    const lu = await surPlace.evaluate((b) => {
      const sonde = document.createElement('span')
      sonde.style.color = 'var(--encre)'
      b.appendChild(sonde)
      const encre = getComputedStyle(sonde).color
      sonde.remove()
      const s = getComputedStyle(b)
      return { fond: s.backgroundColor, encre, texte: s.color }
    })
    expect(lu.fond).toBe(lu.encre)
    expect(contraste(lu.texte, lu.fond)).toBeGreaterThanOrEqual(4.5)
  })

  test(`CA6 : un filet qui se voit, pas d’ombre, sur les lignes, les cadres, le repli, la fiche et la carte (thème ${theme})`, async ({ page }) => {
    await ouvrir(page, schema)
    await ouvrirFiltres(page)
    await page.locator('button.ligne').first().click()
    await expect(page.locator('.fiche')).toBeVisible()
    const lus = await page.evaluate(() => {
      const fondDe = (e: Element | null): string => {
        for (let n = e; n !== null; n = n.parentElement) {
          const f = getComputedStyle(n).backgroundColor
          if (!/^rgba\(.*, 0\)$/.test(f) && f !== 'transparent') return f
        }
        return 'rgb(255, 255, 255)'
      }
      return ['button.ligne[aria-expanded="false"]', 'button.ligne[aria-expanded="true"]', '.fiche', '.depart', '.plus-de-filtres', '.carte', '.entete'].map((s) => {
        const e = document.querySelector(s)
        if (e === null) return { s, ombre: 'absent', large: 0, trait: '', fond: '' }
        const c = getComputedStyle(e)
        // Le bord droit : le gauche d'une ligne porte la bande de sa catégorie.
        return { s, ombre: c.boxShadow, large: parseFloat(c.borderRightWidth), trait: c.borderRightColor, fond: fondDe(e.parentElement) }
      })
    })
    for (const lu of lus) {
      expect(lu.ombre, lu.s).toBe('none')
      // L'en-tête est un aplat, sans bord ; les autres ont un filet peint.
      // Seuil de présentation (§2) : 1,3:1 contre ce qui l'entoure, le filet
      // le plus pâle du système (1,6:1 en clair) passe, un bord transparent
      // ou de la couleur du fond, non.
      if (lu.s === '.entete') continue
      expect(lu.large, lu.s).toBeGreaterThanOrEqual(1)
      expect(lu.trait, lu.s).not.toMatch(/^rgba\(.*, 0\)$/)
      expect(contraste(lu.trait, lu.fond), `${lu.s} : ${lu.trait} sur ${lu.fond}`).toBeGreaterThanOrEqual(1.3)
    }
  })

  test(`CA7 : la pastille « À confirmer » est un anneau creux, les autres sont pleines (thème ${theme})`, async ({ page }) => {
    await ouvrir(page, schema)
    await ouvrirFiltres(page)
    // « rgba(…, 0) » : un rgb() dont le bleu vaut 0 (l'orange d'« À confirmer »
    // en clair) n'est pas transparent, et passait pour tel (vu par mutation).
    const lire = (n: number) =>
      page.getByTestId(`categorie-${String(n)}`).evaluate((e) => {
        const c = getComputedStyle((e.closest('label') as HTMLElement).querySelector('.pastille') as HTMLElement)
        return { creuse: /^rgba\(.*, 0\)$/.test(c.backgroundColor), trait: parseFloat(c.borderTopWidth), style: c.borderTopStyle }
      })
    expect(await lire(0)).toEqual({ creuse: true, trait: 2, style: 'solid' })
    for (const n of [1, 2, 3, 4]) expect((await lire(n)).creuse, `catégorie ${String(n)}`).toBe(false)
  })
}

for (const largeur of [390, 1280]) {
  test(`CA5 : l’en-tête est d’un cuivre uni, aux coins droits, sans ombre sur le logo (${String(largeur)} px)`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: 844 })
  await ouvrir(page, 'light')
  const lu = await page.locator('.entete').evaluate((e) => {
    const c = getComputedStyle(e)
    const sonde = document.createElement('span')
    sonde.style.color = 'var(--entete-fin)'
    e.appendChild(sonde)
    const cuivre = getComputedStyle(sonde).color
    sonde.remove()
    const logo = getComputedStyle(e.querySelector('.logo') as HTMLElement).boxShadow
    return { image: c.backgroundImage, fond: c.backgroundColor, cuivre, rayon: c.borderBottomLeftRadius, logo }
  })
  expect(lu.image).toBe('none')
  expect(lu.fond).toBe(lu.cuivre)
  expect(lu.rayon).toBe('0px')
  expect(lu.logo).toBe('none')
})
}
