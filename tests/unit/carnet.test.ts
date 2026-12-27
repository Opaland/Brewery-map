import { describe, expect, it } from 'vitest'
import { entreesDuCarnet, resumeDuCarnet } from '../../src/core/carnet'
import type { Brasserie } from '../../src/core/schema'

const fiche = (n: string, c: string, d: string, lat: number, lon: number) => ({ n, c, d, cat: 1, lat, lon }) as Brasserie
const elixir = fiche('Élixir', 'Lyon', '69', 45.76, 4.83)
const abbaye = fiche('abbaye', 'Nantes', '44', 47.22, -1.55)
const zythum = fiche('Zythum', 'Lille', '59', 50.63, 3.06)
const fiches = [elixir, abbaye, zythum]
const LILLE = { lat: 50.63, lon: 3.06 }

describe('entreesDuCarnet (S495)', () => {
  it('réunit favoris, visites et notes, chaque brasserie une fois, avec ce qu’elle porte', () => {
    const entrees = entreesDuCarnet(
      ['Zythum', 'Élixir'],
      [{ nom: 'Élixir', date: '2026-12-20' }],
      [
        { nom: 'Élixir', texte: 'La blonde, en terrasse.' },
        { nom: 'abbaye', texte: 'Fermé le lundi.' },
      ],
      fiches,
    )
    expect(entrees).toEqual([
      { fiche: abbaye, favori: false, note: 'Fermé le lundi.' },
      { fiche: elixir, favori: true, visite: '2026-12-20', note: 'La blonde, en terrasse.' },
      { fiche: zythum, favori: true },
    ])
  })

  it('laisse de côté un nom qui n’est plus dans les données : il est dit à part', () => {
    expect(entreesDuCarnet(['Disparue'], [{ nom: 'Partie', date: '2026-01-01' }], [], fiches)).toEqual([])
  })

  it('un carnet vide rend une liste vide', () => {
    expect(entreesDuCarnet([], [], [], fiches)).toEqual([])
  })
})

describe('l’ordre du carnet (S562, #523)', () => {
  const tous = ['Zythum', 'Élixir', 'abbaye']

  it('sans départ choisi : par nom, sans la casse ni les accents, et aucune distance', () => {
    const entrees = entreesDuCarnet(tous, [], [], fiches)
    expect(entrees.map((e) => e.fiche.n)).toEqual(['abbaye', 'Élixir', 'Zythum'])
    expect(entrees.every((e) => e.km === undefined)).toBe(true)
  })

  it('avec un départ : la plus proche en premier, chacune avec sa distance', () => {
    const entrees = entreesDuCarnet(tous, [], [], fiches, LILLE)
    expect(entrees.map((e) => e.fiche.n)).toEqual(['Zythum', 'abbaye', 'Élixir'])
    expect(entrees.map((e) => Math.round(e.km ?? -1))).toEqual([0, 507, 557])
  })

  it('à distance égale, par nom', () => {
    const jumelle = { ...zythum, n: 'Aube' }
    expect(entreesDuCarnet(['Zythum', 'Aube'], [], [], [zythum, jumelle], LILLE).map((e) => e.fiche.n)).toEqual(['Aube', 'Zythum'])
  })
})

describe('le résumé du carnet (S562, #523)', () => {
  const visites = [{ nom: 'Élixir', date: '2026-12-20' }]
  const notes = [{ nom: 'Élixir', texte: 'La blonde.' }]

  it('compte brasseries, favorites, visitées et notes, puis dit l’ordre', () => {
    const entrees = entreesDuCarnet(['Zythum', 'Élixir'], visites, notes, fiches)
    expect(resumeDuCarnet(entrees)).toBe('2 brasseries · 2 favorites · 1 visitée · 1 avec une note · par ordre alphabétique')
    expect(resumeDuCarnet(entrees, 'Lille (59)')).toBe('2 brasseries · 2 favorites · 1 visitée · 1 avec une note · la plus proche d’abord, depuis Lille (59)')
  })

  it('tait ce qui vaut zéro, et l’ordre d’une seule brasserie ; le départ des distances reste dit', () => {
    const une = entreesDuCarnet(['Zythum'], [], [], fiches)
    expect(resumeDuCarnet(une)).toBe('1 brasserie · 1 favorite')
    expect(resumeDuCarnet(une, 'Lille (59)')).toBe('1 brasserie · 1 favorite · distance depuis Lille (59)')
  })
})
