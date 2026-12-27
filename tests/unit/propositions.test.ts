import { describe, expect, it } from 'vitest'
import { indexerCommunes } from '../../src/core/communes'
import { communesAProposer, lieuTape } from '../../src/core/propositions'

describe('des communes à proposer quand rien n’est trouvé (S622)', () => {
  const index = indexerCommunes([
    ['Lyon', '69', 45.7, 4.8],
    ['Aix-en-Provence', '13', 43.5, 5.4],
    ['Clermont-Ferrand', '63', 45.8, 3.1],
    ['Annecy', '74', 45.9, 6.1],
    ['Villefranche-sur-Saône', '69', 46, 4.7],
    ['Aix-les-Bains', '73', 45.7, 5.9],
    ['Le Mans', '72', 48, 0.2],
    ['Quimper', '29', 48, -4.1],
    ['Vienne', '38', 45.5, 4.9],
    ['Saint-Étienne', '42', 45.4, 4.4],
    ["L'Isle-Adam", '95', 49.1, 2.2],
    ['La Garde', '83', 43.1, 6],
    ['Bar-sur-Aube', '10', 48.2, 4.7],
    ['Saint-Rome', '31', 43.4, 1.7],
    ['Saint-Rome', '12', 44, 3],
    ['Aube', '61', 48.7, 0.5],
    ['Laon', '02', 49.5, 3.6],
    ['Caro', '56', 47.9, -2.3],
    ['Louans', '37', 47.2, 0.7],
    ['Ligné', '44', 47.4, -1.4],
    ['Placé', '53', 48.2, -0.8],
    ['Alès', '30', 44.1, 4.1],
    ['Portes', '30', 44.2, 4],
    ['Ambres', '81', 43.7, 1.8],
    ['La Fère', '02', 49.7, 3.4],
    ['Pied-de-Borne', '48', 44.5, 4],
    ['Le Port', '974', -20.9, 55.3],
    ['Noël-Cerneux', '25', 47.1, 6.7],
    ['Bouteville', '16', 45.6, -0.1],
    ['Vienne-en-Val', '45', 47.8, 2.1],
    ['Clermont', '60', 49.4, 2.4],
    ['Aix', '19', 45.6, 2.4],
  ])
  const noms = (texte: string) => communesAProposer(index, texte, lieuTape(texte)).map((c) => `${c[0]} ${c[1]}`)
  it('le lieu d’une tournure, tel quel ou à une faute près', () => {
    expect(noms('près de Lyon')).toEqual(['Lyon 69'])
    expect(noms('près du Mans')).toEqual(['Le Mans 72'])
    expect(noms('vers St Etienne')).toEqual(['Saint-Étienne 42'])
    expect(noms('près de l’Isle Adam')).toEqual(["L'Isle-Adam 95"])
    expect(noms('à Quimpr')).toEqual(['Quimper 29'])
    expect(noms('Vienne et alentours')).toEqual(['Vienne 38'])
    expect(noms('bar sympa Lyon')).toEqual(['Lyon 69'])
    expect(noms('près de Loin')).toEqual([])
  })
  it('un nom composé qu’on abrège : la grande ville d’abord, pas l’homonyme seul (Marie)', () => {
    expect(noms('près d’Aix')).toEqual(['Aix-en-Provence 13', 'Aix-les-Bains 73', 'Aix 19'])
    expect(noms('les brasseries près de Clermont')).toEqual(['Clermont-Ferrand 63', 'Clermont 60'])
    expect(noms('brasserie à côté de Villefranche')).toEqual(['Villefranche-sur-Saône 69'])
    expect(noms('près de Clermont 60')).toEqual(['Clermont 60'])
    expect(noms('près de Saint')).toEqual([])
    // Sans préposition, l'homonyme exact seulement.
    expect(noms('bar Vienne')).toEqual(['Vienne 38'])
  })
  it('les mots devant « près de » ne comptent pas (Marie)', () => {
    for (const t of ['je voudrais une brasserie près de Lyon', 'j’aimerais une brasserie près de Lyon', 'un bar à bières près de Lyon', 'dégustation près de Lyon', 'visite brasserie Lyon', 'bière blonde près de Lyon', 'bar à bières à proximité de Lyon', 'brasserie ouverte près de Lyon']) expect(noms(t), t).toEqual(['Lyon 69'])
    expect(noms('un bar à bières')).toEqual([])
  })
  it('les homonymes tous, le département tapé départage', () => {
    expect(noms('à Saint-Rome')).toEqual(['Saint-Rome 31', 'Saint-Rome 12'])
    expect(noms('à Saint-Rome 12')).toEqual(['Saint-Rome 12'])
  })
  it('sans tournure : la faute seule, jamais un nom juste ni un mot court', () => {
    expect(noms('Quimpr')).toEqual(['Quimper 29'])
    expect(noms('Quimper')).toEqual([])
    expect(noms('Saint')).toEqual([])
    expect(noms('Lyin')).toEqual([])
    expect(noms('Quimerr')).toEqual([])
  })
  // Relecture adverse : chacun proposait une ville sans rapport.
  it.each(['sur place', 'en ligne', 'brasserie ambrée', 'dans les Alpes', 'près de la gare', 'porter', 'bouteille', 'bar sur aube', 'bière à la ferme', 'à pied', 'près du port', 'à Noël', 'Brasserie Carao', 'Brasserie Louan'])(
    '« %s » ne propose aucune ville',
    (texte) => {
      expect(noms(texte)).toEqual([])
    },
  )
})
