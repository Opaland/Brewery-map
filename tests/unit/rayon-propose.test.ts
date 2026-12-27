import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { ORDRE_CATEGORIES } from '../../src/core/categories'
import { prochainJour } from '../../src/core/horaires'
import { rayonPourInclure } from '../../src/core/preferences'
import { plusProche, rechercher } from '../../src/core/recherche'
import type { Brasserie } from '../../src/core/schema'

/** S394 (#337) : l'état vide propose d'élargir jusqu'à la plus proche. */
describe('la distance proposée pour atteindre la plus proche (S394)', () => {
  it('arrondit au pas du curseur, vers le haut', () => {
    expect(rayonPourInclure(12.3)).toBe(15)
    expect(rayonPourInclure(15)).toBe(15)
    expect(rayonPourInclure(41)).toBe(45)
  })

  it('ne propose rien au-delà du maximum du curseur', () => {
    expect(rayonPourInclure(100)).toBe(100)
    expect(rayonPourInclure(100.4)).toBeUndefined()
    expect(rayonPourInclure(250)).toBeUndefined()
  })

  it('ne descend pas sous le minimum', () => {
    expect(rayonPourInclure(0.4)).toBe(5)
  })
})

/**
 * Revue adverse S394 : le bouton ne vaut que si la liste, élargie à la
 * distance proposée, rend bien la plus proche, avec les mêmes filtres.
 */
describe('élargir rend la plus proche, filtres compris (S394)', () => {
  const brasseries = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const origines = [
    { lat: 46.34, lon: 2.6 }, // Montluçon
    { lat: 48.11, lon: -1.68 }, // Rennes
    { lat: 43.3, lon: 5.37 }, // Marseille
    { lat: 49.44, lon: 1.1 }, // Rouen
  ]
  const variantes = [
    { categories: [...ORDRE_CATEGORIES] },
    { categories: [1, 4] as const },
    { categories: [...ORDRE_CATEGORIES], exclure: new Set([brasseries[0]?.n ?? '']) },
    { categories: [...ORDRE_CATEGORIES], moment: { quand: 'sam', jour: prochainJour(new Date('2026-10-14T10:00:00Z'), 'sam') } as const },
  ]
  for (const origine of origines)
    for (const [i, filtres] of variantes.entries())
      it(`depuis ${String(origine.lat)}, ${String(origine.lon)}, variante ${String(i)}`, () => {
        const p = plusProche(brasseries, origine, filtres)
        if (p === undefined) return
        const r = rayonPourInclure(p.distanceKm)
        if (r === undefined) return
        const noms = rechercher(brasseries, { ...filtres, origine, rayonKm: r, texte: '' }).map((x) => x.brasserie.n)
        expect(noms).toContain(p.brasserie.n)
      })
})
