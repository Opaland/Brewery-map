import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '../../src/core/categories'
import { PICTOGRAMMES } from '../../src/pictogrammes'

describe('S604 : un signe par catégorie', () => {
  it('CA1 : chaque catégorie et « fermée » ont un tracé, tous différents', () => {
    expect(Object.keys(PICTOGRAMMES).sort()).toEqual([...Object.keys(CATEGORIES), 'fermee'].sort())
    const traces = Object.values(PICTOGRAMMES)
    expect(new Set(traces).size).toBe(traces.length)
  })
})
