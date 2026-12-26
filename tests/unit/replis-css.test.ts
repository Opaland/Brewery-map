import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * S465 (#473) : la boîte d'un titre de repli et le bord d'un champ sont
 * écrits une fois. L'audit du 26/12 comptait cinq replis ; ce test refuse
 * qu'une règle de `summary` reprenne la boîte à son compte. Ce qui est peint
 * est tenu par `tests/e2e/replis.spec.ts`.
 */
const css = readFileSync('src/index.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function regles(): { selecteur: string; corps: string }[] {
  return [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => ({
    selecteur: m[1].trim().replace(/\s+/g, ' '),
    corps: m[2],
  }))
}

/** Ce qui fait la boîte : écrit ailleurs que dans la règle commune, deux replis divergent. */
const BOITE = /(^|[;\s])(display|(min-)?height|padding(-top|-bottom|-block|-inline)?|line-height|font|cursor)\s*:/

describe('S465 : un seul repli', () => {
  it('une seule règle écrit la boîte d’un titre de repli', () => {
    const quiPose = regles()
      .filter((r) => /summary/.test(r.selecteur) && !r.selecteur.includes('::') && BOITE.test(r.corps))
      .map((r) => r.selecteur)
    expect(quiPose).toEqual(['summary'])
  })
})

describe('S465 : un seul bord de champ', () => {
  it('une seule règle pose un bord au jeton --bord-champ, pour la recherche, les listes et la note', () => {
    const quiBorde = regles()
      .filter((r) => /border\s*:[^;]*var\(--bord-champ\)/.test(r.corps))
      .map((r) => r.selecteur)
    expect(quiBorde).toEqual([".champ input[type='search'], .champ select, .fiche-note textarea"])
  })

  it('aucune autre règle ne redonne un bord à la note', () => {
    const autres = regles()
      .filter((r) => /textarea/.test(r.selecteur) && !/:focus/.test(r.selecteur) && /border(-width|-top|-style)?\s*:/.test(r.corps))
      .map((r) => r.selecteur)
    expect(autres).toEqual([".champ input[type='search'], .champ select, .fiche-note textarea"])
  })

  it('la hauteur de ligne d’un titre de repli suit le texte, jamais des pixels seuls (200 % de texte)', () => {
    const boite = regles().find((r) => r.selecteur === 'summary')
    const hauteurs = [...(boite?.corps ?? '').matchAll(/line-height\s*:\s*([^;]+);/g)].map((m) => m[1].trim())
    expect(hauteurs).toEqual(['max(20px, 1.25em)'])
  })
})
