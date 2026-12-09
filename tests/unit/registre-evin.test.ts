import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { erreursDeRegistre, MENTION_SANITAIRE, nomsDesFaits, porteLaMention, tournuresRefusees } from '../../src/core/registre-evin'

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
    ['prenez un verre en terrasse', 'incitation'],
    ['levez le coude', 'incitation'],
    ['Régalez-vous', 'incitation'],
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

describe('S409, revue adverse', () => {
  it.each([
    ['accent combinant', 'Belles fe\u0302tes'],
    ['espace de largeur nulle', 'Belles f\u200bêtes'],
    ['pleine chasse', 'Belles ＦＥＴＥＳ'],
    ['ligature', 'une dégustation oﬀerte'],
  ])('une écriture détournée ne fait pas passer une tournure (%s)', (_, texte) => {
    expect(tournuresRefusees(texte).length).toBeGreaterThan(0)
  })

  it('rend la tournure telle qu’écrite, même après un emoji ou un accent combinant', () => {
    expect(tournuresRefusees('🍺 Belles fe\u0302tes').map((t) => t.tournure)).toEqual(['fe\u0302tes'])
  })

  it('un mot de brassage ou un horaire n’est pas refusé', () => {
    expect(tournuresRefusees('Une cuite de 500 litres ; ouvert en soirée ; une brasserie célèbre.')).toEqual([])
  })

  it('un nom de brasserie ou de commune des faits n’est pas jugé, le même mot ailleurs l’est', () => {
    const faits = { fichesDuMois: [{ nom: 'La Bonne Humeur - Brasserie Artisanale de Paimpol', commune: 'Paimpol' }, { nom: 'Brasserie Régal Potes', commune: 'Lyon' }] }
    const texte = `À Paimpol, La Bonne Humeur - Brasserie Artisanale de Paimpol ; à Lyon, Brasserie Régal Potes.`
    expect(erreursDeRegistre(`${texte} ${MENTION_SANITAIRE}`, nomsDesFaits(faits))).toEqual([])
    expect(erreursDeRegistre(`${texte} Quelle bonne humeur ! ${MENTION_SANITAIRE}`, nomsDesFaits(faits))).toEqual(['tournure refusée (festif, Loi Évin) : « bonne humeur »'])
  })

  it('aucune commune de data/ n’est refusée (un nom de brasserie l’est parfois, d’où les exclus)', () => {
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { c: string }[]
    expect([...new Set(fiches.map((f) => f.c))].filter((c) => tournuresRefusees(c).length > 0)).toEqual([])
  })
})

describe('S409, code review du 09/12', () => {
  it('un nom court des faits ne masque que lui-même, pas les mots qui le contiennent', () => {
    const exclus = nomsDesFaits({ fichesDuMois: [{ nom: 'Y', commune: 'Eu' }] })
    expect(erreursDeRegistre(`À Eu, une bière délicieuse et un accueil joyeux. ${MENTION_SANITAIRE}`, exclus)).toEqual([
      'tournure refusée (incitation, Loi Évin) : « délicieuse »',
      'tournure refusée (festif, Loi Évin) : « joyeux »',
    ])
  })
  it.each([
    ['À la vôtre !', 'incitation'],
    ['À la tienne', 'incitation'],
    ['Fêtez la fin d’année', 'festif'],
    ['nous fêtons', 'festif'],
    ['une bière célébrée', 'festif'],
    ['on se régale', 'incitation'],
    ['N‘hésitez pas à passer', 'incitation'],
    ['jusqu′à plus soif', 'excès'],
  ])('refuse « %s » (%s)', (texte, raison) => {
    expect(tournuresRefusees(texte).map((t) => t.raison)).toContain(raison)
  })
})

describe('porteLaMention (S409)', () => {
  it('accepte la mention mot pour mot, apostrophes droites ou courbes', () => {
    expect(porteLaMention(`Un texte. ${MENTION_SANITAIRE}`)).toBe(true)
    expect(porteLaMention(`Un texte. ${MENTION_SANITAIRE.replaceAll('’', "'")}`)).toBe(true)
  })
  it('la veut à la fin du texte, apostrophes ʼ comprises (code review du 09/12)', () => {
    expect(porteLaMention(`${MENTION_SANITAIRE} Puis une phrase après.`)).toBe(false)
    expect(porteLaMention(`Un texte. ${MENTION_SANITAIRE.replaceAll('’', 'ʼ')}\n`)).toBe(true)
  })
  it('refuse un texte sans elle, ou avec une mention tronquée', () => {
    expect(porteLaMention('Un texte.')).toBe(false)
    expect(porteLaMention('L’abus d’alcool est dangereux pour la santé.')).toBe(false)
  })
})
