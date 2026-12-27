import { expect, test } from './position'
import { sansTuiles, versLaCarte } from './reseau'

/** S604 (#364) : la catégorie d'un marqueur se lit sans la couleur. */
for (const colorScheme of ['light', 'dark'] as const) {
  test(`marqueurs et légende portent le signe de leur catégorie (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await sansTuiles(page)
    await page.goto('/')
    await versLaCarte(page)
    const seuls = page.locator('.marqueur:not(.marqueur-groupe)')
    await expect.poll(() => seuls.count()).toBeGreaterThan(1)

    const lus = await page.evaluate(() => {
      const luminance = (c: string) => {
        const [r = 0, g = 0, b = 0] = (c.match(/[\d.]+/g) ?? []).map((v) => {
          const x = Number(v) / 255
          return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const lire = (e: Element) => {
        const svg = e.querySelector('svg')
        const a = luminance(getComputedStyle(e).backgroundColor)
        const b = svg === null ? a : luminance(getComputedStyle(svg).color)
        return {
          classe: /cat-(\w+)/.exec((e.closest('li') ?? e).className)?.[1],
          trace: svg?.querySelector('path')?.getAttribute('d') ?? null,
          cache: svg?.getAttribute('aria-hidden'),
          largeur: svg?.getBoundingClientRect().width ?? 0,
          contraste: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
        }
      }
      return {
        marqueurs: [...document.querySelectorAll('.marqueur:not(.marqueur-groupe)')].map(lire),
        legende: [...document.querySelectorAll('.legende-carte [class^="cat-"] .pastille')].map(lire),
        groupes: document.querySelectorAll('.marqueur-groupe svg').length,
      }
    })
    expect(lus.groupes).toBe(0)
    expect(lus.legende).toHaveLength(5)
    const parClasse = new Map(lus.legende.map((l) => [l.classe, l.trace]))
    expect(new Set(parClasse.values()).size).toBe(5)
    for (const m of [...lus.marqueurs, ...lus.legende]) {
      expect(m.trace).not.toBeNull()
      if (m.classe !== 'fermee') expect(m.trace, m.classe).toBe(parClasse.get(m.classe))
      expect(m.cache).toBe('true')
      expect(m.largeur).toBeGreaterThanOrEqual(12)
      expect(m.contraste, m.classe).toBeGreaterThanOrEqual(3)
    }
  })
}
