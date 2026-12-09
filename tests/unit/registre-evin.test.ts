import { describe, expect, it } from 'vitest'
import { MENTION_SANITAIRE, porteLaMention, tournuresRefusees } from '../../src/core/registre-evin'

/** S409 (#378) : la grille « Loi Évin » des textes écrits par l'IA, liste large (Cédric, 04/12). */
describe('tournuresRefusees (S409)', () => {
  it.each([
    ['levez un verre à toutes ces adresses', 'incitation'],
    ['Belles fêtes à toutes et à tous', 'festif'],
    ['Venez trinquer avec nous', 'incitation'],
    ['À votre santé !', 'incitation'],
    ['Santé !', 'incitation'],
    ['des pintes à volonté', 'excès'],
    ['une ambiance conviviale', 'festif'],
    ['Laissez-vous tenter par une IPA', 'incitation'],
    ['une bière à consommer sans modération', 'excès'],
    ['une dégustation offerte', 'promotion'],
    ['happy hour de 17 h à 19 h', 'promotion'],
    ['savourez une blonde', 'incitation'],
    ['l’apéro du vendredi', 'festif'],
    ['boire un coup entre amis', 'incitation'],
  ])('refuse « %s » (%s)', (texte, raison) => {
    const r = tournuresRefusees(texte)
    expect(r.length, texte).toBeGreaterThan(0)
    expect(r.map((t) => t.raison)).toContain(raison)
  })

  it('laisse passer un texte objectif, la mention et le nom de l’application', () => {
    const objectif =
      'Mousse de Poche compte 957 fiches. À Maule, on peut acheter des bières à la boutique ou boire sur place au brewpub ; la brasserie propose une dégustation. ' +
      MENTION_SANITAIRE
    expect(tournuresRefusees(objectif)).toEqual([])
  })

  it('rend chaque tournure une fois, telle qu’écrite', () => {
    expect(tournuresRefusees('Santé ! Et encore santé !').map((t) => t.tournure)).toEqual(['Santé !'])
  })
})

describe('porteLaMention (S409)', () => {
  it('accepte la mention mot pour mot, apostrophes droites ou courbes', () => {
    expect(porteLaMention(`Un texte. ${MENTION_SANITAIRE}`)).toBe(true)
    expect(porteLaMention(`Un texte. ${MENTION_SANITAIRE.replaceAll('’', "'")}`)).toBe(true)
  })
  it('refuse un texte sans elle, ou avec une mention tronquée', () => {
    expect(porteLaMention('Un texte.')).toBe(false)
    expect(porteLaMention('L’abus d’alcool est dangereux pour la santé.')).toBe(false)
  })
})
