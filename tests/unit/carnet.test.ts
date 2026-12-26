import { describe, expect, it } from 'vitest'
import { entreesDuCarnet } from '../../src/core/carnet'
import type { Brasserie } from '../../src/core/schema'

const fiche = (n: string, c: string, d: string) => ({ n, c, d }) as Brasserie
const fiches = [fiche('Élixir', 'Lyon', '69'), fiche('abbaye', 'Nantes', '44'), fiche('Zythum', 'Lille', '59')]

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
      { nom: 'abbaye', commune: 'Nantes', departement: '44', favori: false, note: 'Fermé le lundi.' },
      { nom: 'Élixir', commune: 'Lyon', departement: '69', favori: true, visite: '2026-12-20', note: 'La blonde, en terrasse.' },
      { nom: 'Zythum', commune: 'Lille', departement: '59', favori: true },
    ])
  })

  it('trie par nom sans la casse ni les accents : « Élixir » entre « abbaye » et « Zythum »', () => {
    expect(entreesDuCarnet(['Zythum', 'Élixir', 'abbaye'], [], [], fiches).map((e) => e.nom)).toEqual(['abbaye', 'Élixir', 'Zythum'])
  })

  it('laisse de côté un nom qui n’est plus dans les données : il est dit à part', () => {
    expect(entreesDuCarnet(['Disparue'], [{ nom: 'Partie', date: '2026-01-01' }], [], fiches)).toEqual([])
  })

  it('un carnet vide rend une liste vide', () => {
    expect(entreesDuCarnet([], [], [], fiches)).toEqual([])
  })
})
