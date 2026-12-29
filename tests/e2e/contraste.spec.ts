import AxeBuilder from '@axe-core/playwright'
import { type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { enActivite } from '../../src/core/activite'
import { numerosAppelables } from '../../src/core/fiche'
import type { Brasserie } from '../../src/core/schema'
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
  await page.getByRole('button', { name: /^Favori : ajouter/ }).click()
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

/** Les couleurs peintes en quelques points, lues sur une capture : pas les styles calculés. */
async function peintes(page: Page, points: { x: number; y: number }[]) {
  const image = (await page.screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(
    async ([source, pts]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${source}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')
      if (ctx === null) throw new Error('canvas absent')
      ctx.drawImage(img, 0, 0)
      return pts.map((p) => Array.from(ctx.getImageData(Math.round(p.x), Math.round(p.y), 1, 1).data.slice(0, 3)))
    },
    [image, points] as const,
  )
}

function rapport(a: number[] = [], b: number[] = []) {
  const luminance = (rgb: number[]) => {
    const [r = 0, g = 0, bleu = 0] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bleu
  }
  const [x = 0, y = 0] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/* S775 (#367, reste de S400) : le raccourci actif gardait l'encre du thème
   choisi dans l'application ; sur un fond forcé opposé, il s'effaçait. */
for (const colorScheme of ['light', 'dark'] as const) {
  for (const theme of ['clair', 'sombre'] as const) {
    test(`S775 (CA1) : couleurs forcées (${colorScheme}), « ${theme} » choisi ici, le raccourci actif se détache`, async ({ page, browserName }) => {
      test.skip(browserName === 'webkit', 'Safari n’a pas de mode « couleurs forcées » (S625)')
      await page.emulateMedia({ colorScheme, forcedColors: 'active' })
      await sansTuiles(page)
      await page.goto('/')
      await page.getByTestId(`theme-${theme}`).check()
      const actif = page.getByTestId('raccourci-surPlace')
      await actif.click()
      await expect(actif).toHaveAttribute('aria-pressed', 'true')
      // Sans la transition du bouton : une lecture prise pendant elle ne dit rien (§1bis).
      await page.addStyleTag({ content: '.raccourci-categorie { transition: none !important }' })
      for (const survol of [true, false]) {
        if (survol) await actif.hover()
        else await page.mouse.move(0, 0)
        const lu = async () => {
          const b = await actif.boundingBox()
          if (b === null) throw new Error('raccourci sans boîte')
          // Dans la marge gauche du bouton, puis juste à sa gauche, entre deux boutons.
          const [fond, dehors] = await peintes(page, [
            { x: b.x + 6, y: b.y + b.height / 2 },
            { x: b.x - 4, y: b.y + b.height / 2 },
          ])
          const texte = await actif.evaluate((e) => (getComputedStyle(e).color.match(/\d+/g) ?? []).slice(0, 3).map(Number))
          return { page: rapport(fond, dehors) >= 3, texte: rapport(texte, fond) >= 4.5 }
        }
        await expect.poll(lu, { message: survol ? 'survolé' : 'sans survol' }).toEqual({ page: true, texte: true })
      }
      // Au clavier : le contour du focus, à 2 px du bouton et large de 3, contre la page au même point.
      const contour = async () => {
        const b = await actif.boundingBox()
        if (b === null) throw new Error('raccourci sans boîte')
        const [ici] = await peintes(page, [{ x: b.x + b.width / 2, y: b.y - 4 }])
        return ici
      }
      await actif.evaluate((e) => { e.blur() })
      const sans = await contour()
      await actif.focus()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Shift+Tab')
      await expect(actif).toBeFocused()
      await expect.poll(async () => rapport(await contour(), sans), { message: 'contour du focus' }).toBeGreaterThanOrEqual(3)
    })
  }
}

/* S775 (#367, reste de S398) : « Appeler » ne se prend pas pour un lien de texte. */
test('S775 (CA2) : couleurs forcées, « Appeler » a un bord, un lien de texte un soulignement', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari n’a pas de mode « couleurs forcées » (S625)')
  await page.emulateMedia({ colorScheme: 'dark', forcedColors: 'active' })
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('gredam')
  await page.locator('button.ligne[data-nom*="GreDam"]').click()
  const allure = (lien: Locator) =>
    lien.evaluate((e) => {
      const s = getComputedStyle(e)
      const fond = getComputedStyle(document.body).backgroundColor
      const bord = s.borderTopStyle !== 'none' && parseFloat(s.borderTopWidth) >= 1 && s.borderTopColor !== fond
      return { bord, souligne: s.textDecorationLine.includes('underline') }
    })
  const fiche = page.getByTestId('fiche')
  expect(await allure(fiche.getByRole('link', { name: /^Appeler le / }).first())).toEqual({ bord: true, souligne: false })
  expect(await allure(fiche.getByRole('link', { name: /^acceslibre/ }).first())).toEqual({ bord: false, souligne: true })
  // Le bouton cuivre (`Contact.tsx`) : un numéro cité par la source, sans téléphone vérifié.
  const citee = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]).find(
    (b) => enActivite(b) && b.contact?.tel === undefined && numerosAppelables(b.note).length > 0,
  )
  if (citee === undefined) throw new Error('aucune fiche ne montre plus un numéro cité')
  await page.getByTestId('recherche').fill(citee.n)
  await page.locator(`button.ligne[data-nom="${citee.n}"]`).click()
  const cuivre = page.getByTestId('fiche').locator('.bouton-appeler')
  await expect(cuivre.first()).toContainText('non revérifié')
  expect(await allure(cuivre.first())).toEqual({ bord: true, souligne: false })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`S775 (CA4) : couleurs forcées (${colorScheme}), seul l’écran montré a son filet dans la barre du bas`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari n’a pas de mode « couleurs forcées » (S625)')
    // La barre du bas n'existe que sous 900 px de large.
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme, forcedColors: 'active' })
    await sansTuiles(page)
    await page.goto('/')
    const boutons = page.locator('.barre-ecrans button')
    await expect(boutons).toHaveCount(3)
    const filets = async () => {
      const points = await boutons.evaluateAll((l) =>
        l.flatMap((b) => {
          const r = b.getBoundingClientRect()
          // Au milieu du filet de 3 px, puis juste dessous, au-dessus de l'icône.
          return [{ x: r.x + r.width / 4, y: r.y + 1 }, { x: r.x + r.width / 4, y: r.y + 6 }]
        }),
      )
      const c = await peintes(page, points)
      return [0, 1, 2].map((i) => rapport(c[2 * i], c[2 * i + 1]) >= 3)
    }
    await expect.poll(filets).toEqual([true, false, false])
    await versLaCarte(page)
    await expect.poll(filets).toEqual([false, true, false])
  })
}
