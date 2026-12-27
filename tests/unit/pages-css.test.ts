import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { ORDRE_CATEGORIES } from '../../src/core/categories'

/**
 * S411 : `public/pages.css` reprend des couleurs de `src/index.css`. Deux
 * listes qui disent la même règle (§4ter) : ce test les tient d'accord, dans
 * les deux thèmes.
 */
function jetons(css: string): { clair: Map<string, string>; sombre: Map<string, string> } {
  const racine = css.indexOf(':root {')
  const sombreDebut = css.indexOf('@media (prefers-color-scheme: dark)', racine)
  const lire = (texte: string) => new Map([...texte.matchAll(/(?<nom>--[a-z0-9-]+):\s*(?<valeur>[^;]+);/g)].map((m) => [m.groups?.['nom'] ?? '', (m.groups?.['valeur'] ?? '').trim()]))
  const blocSombre = css.slice(sombreDebut, css.indexOf('\n}\n', sombreDebut))
  return { clair: lire(css.slice(racine, sombreDebut)), sombre: lire(blocSombre) }
}

it('les couleurs des pages statiques sont celles de l’application, en clair et en sombre', () => {
  const pages = jetons(readFileSync('public/pages.css', 'utf8'))
  const appli = jetons(readFileSync('src/index.css', 'utf8'))
  expect(pages.clair.size).toBeGreaterThan(5)
  expect(pages.sombre.size).toBe(pages.clair.size)
  for (const theme of ['clair', 'sombre'] as const) {
    for (const [nom, valeur] of pages[theme]) expect(appli[theme].get(nom), `${nom} (${theme})`).toBe(valeur)
  }
})

it('S454 : la bande de l’en-tête des pages statiques a le cuivre de l’en-tête de l’application', () => {
  const pages = readFileSync('public/pages.css', 'utf8')
  const fin = /--entete-fin:\s*(#[0-9a-f]{6});/.exec(readFileSync('src/index.css', 'utf8'))?.[1]
  expect(fin).toBeDefined()
  const regle = /^header \{[^}]*\}/m.exec(pages)?.[0] ?? ''
  expect(regle).toContain(`background: ${String(fin)};`)
  expect([...regle.matchAll(/#[0-9a-f]{3,8}/g)].every((m) => m[0] === fin)).toBe(true)
})

it('S505 : « plus de contraste » y change les mêmes jetons, aux mêmes valeurs, en-tête compris', () => {
  const appli = readFileSync('src/index.css', 'utf8')
  const pages = readFileSync('public/pages.css', 'utf8')
  const lire = (css: string, tete: string) => {
    const i = css.indexOf(tete)
    expect(i, tete).toBeGreaterThan(-1)
    return new Map([...css.slice(i, css.indexOf('}', i)).matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]))
  }
  for (const tete of ['@media (prefers-contrast: more) {\n  :root {', '@media (prefers-contrast: more) and (prefers-color-scheme: dark) {\n  :root {']) {
    const [a, p] = [lire(appli, tete), lire(pages, tete)]
    // Un jeton que les pages emploient et que l'application change y change aussi.
    const attendus = [...a].filter(([nom]) => pages.includes(`${nom}: `))
    expect(attendus.length).toBeGreaterThan(2)
    expect([...p].sort()).toEqual(attendus.sort())
  }
  const bande = /@media \(prefers-contrast: more\) \{ header \{([^}]*)\}/.exec(pages)?.[1] ?? ''
  const fin = lire(appli, '@media (prefers-contrast: more) {\n  :root {').get('--entete-fin')
  expect([...bande.matchAll(/#[0-9a-f]{6}/g)].map((m) => m[0])).toEqual([fin, fin])
})


const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contraste = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

it('S485 : les cinq couleurs de catégorie y sont, et font 3:1 contre la page et contre une fiche (WCAG 1.4.11)', () => {
  const pages = jetons(readFileSync('public/pages.css', 'utf8'))
  for (const theme of ['clair', 'sombre'] as const) {
    for (const cat of ORDRE_CATEGORIES) {
      const couleur = pages[theme].get(`--cat-${String(cat)}`)
      expect(couleur, `--cat-${String(cat)} (${theme})`).toMatch(/^#[0-9a-f]{6}$/)
      for (const fond of ['--papier', '--blanc-carte']) {
        expect(contraste(String(couleur), String(pages[theme].get(fond))), `--cat-${String(cat)} sur ${fond} (${theme})`).toBeGreaterThanOrEqual(3)
      }
    }
  }
})

it('S485 : une règle de pastille par catégorie, ni plus ni moins ; pleine, ou en anneau pour « À confirmer » (§4ter)', () => {
  const pages = readFileSync('public/pages.css', 'utf8')
  const regles = new Map([...pages.matchAll(/^\.pastille\.cat-(\d) \{ ([^}]*) \}$/gm)].map((r) => [Number(r[1]), r[2]]))
  expect([...regles.keys()].sort()).toEqual([...ORDRE_CATEGORIES].sort())
  // Le fond, pas une autre propriété : `color: var(--cat-4)` laissait cinq règles et une pastille invisible (revue adverse).
  for (const cat of ORDRE_CATEGORIES) {
    expect(regles.get(cat), String(cat)).toBe(cat === 0 ? 'background: transparent; border: 2px solid var(--cat-0);' : `background: var(--cat-${String(cat)});`)
  }
  expect(pages).toMatch(/^\.pastille \{[^}]*print-color-adjust: exact;[^}]*\}$/m)
})
