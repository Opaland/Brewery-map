import { describe, expect, it } from 'vitest'
import { CATEGORIES, RACCOURCIS_CATEGORIES, raccourciActif, seulementSurPlace } from '../../src/core/categories'

/**
 * S400 (#347, D8) : deux raccourcis tirés des noms des catégories, sans rien
 * inventer.
 */
describe('raccourcis de catégories (S400)', () => {
  it('« Boire sur place » : les catégories dont le nom dit « consommer sur place »', () => {
    expect([...RACCOURCIS_CATEGORIES.surPlace].sort()).toEqual([1, 4])
    for (const c of RACCOURCIS_CATEGORIES.surPlace) expect(CATEGORIES[c]).toMatch(/consommer sur place/i)
  })

  it('« Acheter » : les catégories dont le nom commence par « Acheter »', () => {
    expect([...RACCOURCIS_CATEGORIES.acheter].sort()).toEqual([1, 2])
    for (const c of RACCOURCIS_CATEGORIES.acheter) expect(CATEGORIES[c]).toMatch(/^Acheter/)
  })

  it('un raccourci est actif quand les cases cochées sont exactement les siennes, dans n’importe quel ordre', () => {
    expect(raccourciActif('surPlace', [4, 1])).toBe(true)
    expect(raccourciActif('surPlace', [1])).toBe(false)
    expect(raccourciActif('surPlace', [1, 4, 2])).toBe(false)
    expect(raccourciActif('acheter', [2, 1])).toBe(true)
  })
})

describe('S468 (#467) : ne cherche-t-on qu’à boire sur place ?', () => {
  it('oui quand toutes les cases cochées sont de celles où l’on boit', () => {
    expect(seulementSurPlace([1, 4])).toBe(true)
    expect(seulementSurPlace([4])).toBe(true)
    expect(seulementSurPlace([1])).toBe(true)
  })
  it('non avec une case de plus, ou aucune', () => {
    expect(seulementSurPlace([1, 4, 2])).toBe(false)
    expect(seulementSurPlace([0, 1, 2, 3, 4])).toBe(false)
    expect(seulementSurPlace([2])).toBe(false)
    expect(seulementSurPlace([])).toBe(false)
  })
})

