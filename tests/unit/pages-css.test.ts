import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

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

