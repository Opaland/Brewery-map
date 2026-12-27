import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ORDRE_CATEGORIES } from '../../src/core/categories'
import { PICTOS } from '../../src/core/pictos'

/** S564 (#364) : la catégorie d'un marqueur se lit sans la couleur. */
const CSS = readFileSync('src/index.css', 'utf8')
const surCarte = /\.carte, \.legende-carte, \.aide-categories \{([^}]*)\}/.exec(CSS)?.[1] ?? ''

function luminance(hex: string): number {
  const [r = 0, v = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * v + 0.0722 * b
}

describe('les pictogrammes de la carte', () => {
  it('chaque catégorie a le sien, et « Fermée », différents des autres', () => {
    expect(Object.keys(PICTOS)).toHaveLength(ORDRE_CATEGORIES.length + 1)
    expect(new Set(Object.values(PICTOS).map((p) => `${p.plein ?? ''}|${p.trait}`)).size).toBe(ORDRE_CATEGORIES.length + 1)
  })

  it('blancs, ils tiennent 4,5:1 sur chaque couleur de la carte', () => {
    expect(/--marqueur-bord: (#\w+)/.exec(CSS)?.[1]).toBe('#fff')
    expect(/\.picto \{[^}]*stroke: var\(--marqueur-bord\)/.test(CSS)).toBe(true)
    expect(/\.picto-plein \{ fill: var\(--marqueur-bord\)/.test(CSS)).toBe(true)
    for (const cat of ORDRE_CATEGORIES) {
      const fond = new RegExp(`--cat-${String(cat)}: (#[0-9a-f]{6})`).exec(surCarte)?.[1]
      if (fond === undefined) throw new Error(`pas de couleur pour ${String(cat)}`)
      expect(1.05 / (luminance(fond) + 0.05), `cat-${String(cat)}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
