import { describe, expect, it } from 'vitest'
import { distanceDeFrappe, texteProche } from '../../src/core/proches'

const FICHES = [
  { n: 'Brasserie Maëlstrom', c: 'Trégunc' },
  { n: 'Ninkasi Gerland', c: 'Lyon 7e' },
  { n: "Le Brass'in", c: 'Saint-Étienne' },
  { n: 'La Bambelle', c: 'Saint-Gravé' },
]

describe('S605 (#465) : une faute de frappe propose le mot voulu', () => {
  it('CA1 : compte les fautes, deux lettres inversées comptant pour une', () => {
    expect(distanceDeFrappe('malstrom', 'maelstrom')).toBe(1)
    expect(distanceDeFrappe('nikansi', 'ninkasi')).toBe(2)
    expect(distanceDeFrappe('ninksai', 'ninkasi')).toBe(1)
    expect(distanceDeFrappe('ninkasi', 'ninkasi')).toBe(0)
  })

  it('CA1 : propose le nom entier quand une seule brasserie répond, sinon les mots corrigés', () => {
    expect(texteProche(FICHES, 'malstrom')).toBe('Brasserie Maëlstrom')
    expect(texteProche(FICHES, 'ninkazi')).toBe('Ninkasi Gerland')
    expect(texteProche(FICHES, 'Brasserie malstrom')).toBe('Brasserie Maëlstrom')
    expect(texteProche(FICHES, 'saint etiene')).toBe('saint etienne')
    expect(texteProche([...FICHES, { n: 'Ninkasi Opéra', c: 'Lyon 1er' }], 'ninkazi')).toBe('ninkasi')
  })

  it('CA1 : « st » vaut « saint », comme dans la recherche', () => {
    expect(texteProche(FICHES, 'st etiene')).toBe('st etienne')
  })

  it('CA2 : rien pour un mot court, trop loin, déjà trouvé, ou une correction sans brasserie', () => {
    for (const t of ['', 'lion', 'zzzzzzzz', 'ninkasi', 'gerland malstrom']) expect(texteProche(FICHES, t), t).toBeUndefined()
  })
})
