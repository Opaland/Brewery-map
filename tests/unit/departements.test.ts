import { describe, expect, it } from 'vitest'
import { departementTape, libelleDepartement } from '../../src/core/departements'

describe('libellé d’un département (S27)', () => {
  it('code et nom, Corse comprise ; le code seul s’il est inconnu', () => {
    expect(libelleDepartement('73')).toBe('73 · Savoie')
    expect(libelleDepartement('2A')).toBe('2A · Corse-du-Sud')
    expect(libelleDepartement('99')).toBe('99')
  })
})

describe('un département tapé dans la recherche (S462, #478)', () => {
  const connus = ['07', '2A', '56', '69', '22']
  it('reconnaît le nom, sans casse, ni accents, ni tirets', () => {
    expect(departementTape('Ardèche', connus)).toBe('07')
    expect(departementTape('  ardeche ', connus)).toBe('07')
    expect(departementTape('MORBIHAN', connus)).toBe('56')
    expect(departementTape('cotes d armor', connus)).toBe('22')
    expect(departementTape("Côtes-d'Armor", connus)).toBe('22')
    expect(departementTape('corse du sud', connus)).toBe('2A')
  })
  it('reconnaît le code, Corse comprise', () => {
    expect(departementTape('69', connus)).toBe('69')
    expect(departementTape('07', connus)).toBe('07')
    expect(departementTape('2a', connus)).toBe('2A')
  })
  it('ne devine rien : nom partiel, code sans zéro, département sans brasserie, texte vide', () => {
    expect(departementTape('Ardè', connus)).toBeUndefined()
    expect(departementTape('7', connus)).toBeUndefined()
    expect(departementTape('Savoie', connus)).toBeUndefined()
    expect(departementTape('73', connus)).toBeUndefined()
    expect(departementTape('', connus)).toBeUndefined()
    expect(departementTape('Ninkasi', connus)).toBeUndefined()
  })
})
