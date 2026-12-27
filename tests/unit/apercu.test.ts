import { describe, expect, it } from 'vitest'
import { compterApercu } from '../../src/core/apercu'
import type { Brasserie } from '../../src/core/schema'

const b = (n: string, d: string, cat: 0 | 1 | 2 | 3 | 4, fermee = false) =>
  ({ n, d, cat, ...(fermee ? { fermee: { le: '2025-01-01' } } : {}) }) as unknown as Brasserie

describe('S643, CA2 : ce que dit l’accueil', () => {
  it('compte les fiches en activité, la couche OpenStreetMap comprise et dite', () => {
    const a = compterApercu([b('A', '69', 1), b('B', '69', 0), b('C', '59', 2), b('Fermée', '75', 1, true)], [b('O', '29', 0)])
    expect(a).toEqual({ total: 4, departements: 3, parCategorie: { 0: 2, 1: 1, 2: 1, 3: 0, 4: 0 }, osm: 1 })
  })
})
