import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles, versLaCarte } from './reseau'

/**
 * S782 (#525, choix de Cédric du 29/12) : un moment choisi, les brasseries
 * annoncées ouvertes gardent leur couleur sur la carte, les autres pâlissent.
 */

// Lundi 19/10/2026, midi à Paris : samedi est le 24 octobre.
const LUNDI_MIDI = new Date('2026-10-19T10:00:00Z')

async function chercher(page: Page, texte: string): Promise<void> {
  await sansTuiles(page)
  await page.clock.setFixedTime(LUNDI_MIDI)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  if (texte !== '') {
    await page.getByTestId('recherche').fill(texte)
    await expect(page.locator('button.ligne')).toHaveCount(1)
  }
  await versLaCarte(page)
}

const marqueurs = (page: Page) => page.locator('.maplibregl-marker.marqueur')

test('CA1, CA3, CA4, CA5 : annoncée ouverte le samedi, elle garde sa couleur et le dit', async ({ page }) => {
  // Caribrew : accueil le samedi, 15 h – 22 h 30 (`data/`).
  await chercher(page, 'caribrew')
  const m = marqueurs(page)
  await expect(m).toHaveCount(1)
  await expect(m).not.toHaveAttribute('aria-label', /annoncée ouverte/)
  await page.getByTestId('moment-carte').selectOption('sam')
  await expect(m).toHaveAttribute('aria-label', /^Caribrew.*, annoncée ouverte à ce moment$/)
  await expect(m).not.toHaveClass(/marqueur-pale/)
  await expect(page.getByTestId('legende-pale')).toHaveCount(0)
})

test('CA1, CA3, CA5 : aux horaires inconnus, elle pâlit, et la légende le dit ; « Peu importe » lui rend sa couleur', async ({ page }) => {
  // La Bière des Loups : aucun horaire publié.
  await chercher(page, 'la bière des loups')
  const m = marqueurs(page)
  await expect(m).toHaveCount(1)
  await expect(m).not.toHaveClass(/marqueur-pale/)
  const pleine = await m.evaluate((e) => getComputedStyle(e).backgroundColor)
  expect(pleine).not.toBe('rgb(255, 255, 255)')
  await page.getByTestId('moment-carte').selectOption('sam')
  await expect(m).toHaveClass(/marqueur-pale/)
  await expect.poll(() => m.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)')
  await expect(m).not.toHaveAttribute('aria-label', /annoncée ouverte/)
  await expect(page.getByTestId('legende-pale')).toHaveText('En pâle : horaires inconnus ou à confirmer')
  await page.getByTestId('moment-carte').selectOption('tout')
  await expect(m).not.toHaveClass(/marqueur-pale/)
  await expect(page.getByTestId('legende-pale')).toHaveCount(0)
})

test('CA2 : les marqueurs et les groupes comptent autant d’ouvertes que la phrase du compte', async ({ page }) => {
  await chercher(page, '')
  await page.getByTestId('moment-carte').selectOption('sam')
  await expect(page.getByTestId('compte-moment')).toContainText('samedi')
  // La carte montre tout le rayon : la somme des marqueurs est celle du compte.
  const dites = Number(/dont (\d+)/.exec(await page.getByTestId('compte').innerText())?.[1])
  expect(dites).toBeGreaterThan(0)
  const compter = () =>
    marqueurs(page).evaluateAll((els) => {
      let ouvertes = 0
      const faux: string[] = []
      for (const e of els) {
        const nom = e.getAttribute('aria-label') ?? ''
        const ici = Number(/annoncées ouvertes à ce moment : (\d+)/.exec(nom)?.[1] ?? (nom.includes(', annoncée ouverte à ce moment') ? 1 : 0))
        ouvertes += ici
        if (e.classList.contains('marqueur-pale') === ici > 0) faux.push(nom)
        // Un groupe avec des ouvertes écrit « ouvertes / total ».
        const n = /^(\d+) brasseries ici/.exec(nom)?.[1]
        if (n !== undefined && e.textContent !== (ici > 0 ? `${String(ici)}/${n}` : n)) faux.push(`${nom} : ${e.textContent}`)
      }
      return { ouvertes, faux }
    })
  await expect.poll(compter).toEqual({ ouvertes: dites, faux: [] })
})

test('CA6 : l’anneau d’un groupe pâle qui contient la choisie garde son blanc (revue adverse)', async ({ page }) => {
  await chercher(page, '')
  await expect(page.locator('.maplibregl-marker.marqueur').first()).toBeVisible()
  const anneau = await page.evaluate(() => {
    const e = document.createElement('button')
    e.className = 'marqueur marqueur-pale marqueur-groupe contient-choisie'
    document.querySelector('.maplibregl-marker.marqueur')?.parentElement?.append(e)
    const s = getComputedStyle(e).boxShadow
    e.remove()
    return s
  })
  expect(anneau).toMatch(/^rgb\(255, 255, 255\)/)
})

test('CA6 : un marqueur pâle garde un dessin lisible, catégories et groupes', async ({ page }) => {
  await chercher(page, '')
  await page.getByTestId('moment-carte').selectOption('sam')
  await expect(page.locator('.maplibregl-marker.marqueur-pale').first()).toBeVisible()
  const rapports = await page.evaluate(() => {
    const lum = (c: string) => {
      const [r = 0, v = 0, b = 0] = (c.match(/[\d.]+/g) ?? []).map(Number).map((x) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * v + 0.0722 * b
    }
    const hote = document.querySelector('.maplibregl-marker.marqueur')?.parentElement
    return ['cat-0', 'cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-fermee', 'marqueur-groupe'].map((c) => {
      const e = document.createElement('button')
      e.className = `marqueur marqueur-pale ${c}`
      hote?.append(e)
      const s = getComputedStyle(e)
      const r = [s.color, s.borderTopColor].map((x) => 1.05 / (lum(x) + 0.05))
      const blanc = s.backgroundColor === 'rgb(255, 255, 255)'
      e.remove()
      return { c, blanc, assez: r.every((x) => x >= 4.5) }
    })
  })
  expect(rapports.filter((r) => !r.blanc || !r.assez)).toEqual([])
})
