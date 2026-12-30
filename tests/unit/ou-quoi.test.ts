import { describe, expect, it } from 'vitest'
import { indexerCommunes, type CommuneFrance } from '../../src/core/communes'
import { chercherPourLeChamp, proposer } from '../../src/core/ou-quoi'

/** S765 (#344) : les trois groupes du champ « Où ? Quoi ? ». */
const COMMUNES: CommuneFrance[] = [
  ['Lyon', '69', 45.758, 4.835],
  ['Vienne', '38', 45.52, 4.87],
  ['Gerstheim', '67', 48.38, 7.71],
  ['Lyons-la-Forêt', '27', 49.398, 1.476],
  ['Aix-en-Provence', '13', 43.53, 5.45],
  ['Aix', '19', 45.6, 2.4],
]
const index = indexerCommunes(COMMUNES)
const DEPS = ['32', '42', '44', '45', '49', '69', '86']
const brasserie = (n: string, c = 'Angers', d = '49') => ({ n, c, d })

const pour = (texte: string, brasseries: ReturnType<typeof brasserie>[] = [], departementChoisi?: string) =>
  proposer({
    texte,
    communes: chercherPourLeChamp({ texte, proches: index, toutes: null, sansDepart: true }).communes,
    departements: DEPS,
    brasseries,
    ...(departementChoisi === undefined ? {} : { departementChoisi }),
  })

describe('proposer : les départements (CA1)', () => {
  it('« Gers » et « 32 » mettent le Gers en tête, devant Gerstheim et une brasserie d’Angers', () => {
    for (const texte of ['Gers', 'gers', '32']) {
      const groupes = pour(texte, [brasserie('Brasserie d’Angers')])
      expect(groupes[0]?.genre, texte).toBe('departement')
      expect(groupes[0]?.options[0], texte).toMatchObject({ code: '32', exact: true })
    }
  })

  it('un début de nom propose les départements qui commencent ainsi, trois au plus, l’exact d’abord', () => {
    expect(pour('loire')[0]?.options.map((o) => o.genre === 'departement' && o.code)).toEqual(['42', '44', '45'])
    expect(pour('lo').some((g) => g.genre === 'departement')).toBe(false)
  })

  it('le département déjà choisi n’est pas reproposé', () => {
    expect(pour('32', [], '32')).toEqual([])
  })
})

describe('proposer : l’ordre des groupes et les brasseries (CA2, CA3)', () => {
  it('commune exacte d’abord, puis département exact', () => {
    expect(pour('Vienne').map((g) => g.genre)).toEqual(['commune', 'departement'])
    expect(pour('lyon')[0]?.options[0]).toMatchObject({ exact: true })
  })

  it('un nom de brasserie la propose ; son nom exact passe devant ; une commune seule ne suffit pas', () => {
    const liste = [brasserie('La Grande Ninkasi'), brasserie('Ninkasi Ampère'), brasserie('Ninkasi'), brasserie('Autre', 'Ninkasi')]
    const groupes = pour('ninkasi', liste)
    expect(groupes).toHaveLength(1)
    expect(groupes[0]?.options.map((o) => o.genre === 'brasserie' && o.nom)).toEqual(['Ninkasi', 'Ninkasi Ampère', 'La Grande Ninkasi'])
  })

  it('quatre brasseries au plus', () => {
    const liste = Array.from({ length: 9 }, (_, i) => brasserie(`Ninkasi ${String(i)}`))
    expect(pour('ninkasi', liste)[0]?.options).toHaveLength(4)
  })

  it('rien avant deux caractères', () => {
    expect(pour('g', [brasserie('G')])).toEqual([])
  })
})

describe('« brasseries Lyon » (S802, #595)', () => {
  it('propose la commune et le département de ce nom, sans rien présélectionner', () => {
    for (const texte of ['brasseries Lyon', 'brasserie de Lyon', 'Lyon brasseries']) {
      expect(pour(texte).flatMap((g) => g.options), texte).toEqual([{ genre: 'commune', commune: COMMUNES[0], exact: false }])
    }
    expect(pour('brasseries Vienne').flatMap((g) => g.options)).toEqual([
      { genre: 'commune', commune: COMMUNES[1], exact: false },
      { genre: 'departement', code: '86', exact: false },
    ])
  })

  it('S809 (#642) : « brasseries Aix » propose toutes les communes que la liste montre, l’exacte d’abord', () => {
    const communes = (texte: string) => pour(texte).flatMap((g) => g.options).flatMap((o) => (o.genre === 'commune' ? [o.commune[0]] : []))
    expect(communes('brasseries Aix')).toEqual(['Aix', 'Aix-en-Provence'])
    // Un mot entier : « Lyon » n'ouvre pas Lyons-la-Forêt, ni « Ger » Gerstheim.
    expect(communes('brasseries Lyon')).toEqual(['Lyon'])
    expect(communes('brasserie Ger')).toEqual([])
  })

  it('un nom de brasserie en cours de frappe n’appelle pas les communes qui commencent ainsi ; un numéro reste au bouton', () => {
    expect(pour('brasserie gerst')).toEqual([])
    expect(pour('brasserie 42')).toEqual([])
    // Le nom exact d'une brasserie passe devant la commune.
    expect(pour('Brasserie de Lyon', [brasserie('Brasserie de Lyon')])[0]).toMatchObject({ genre: 'brasserie', options: [{ exact: true }] })
  })
})

describe('chercherPourLeChamp : les communes, comme l’ancien champ', () => {
  it('sans départ, « Aix » met Aix-en-Provence avant Aix (19) (S727)', () => {
    const r = chercherPourLeChamp({ texte: 'aix', proches: index, toutes: null, sansDepart: true })
    expect(r.communes.slice(0, 2).map((c) => c[0])).toEqual(['Aix-en-Provence', 'Aix'])
    expect(r.composee).toBe(true)
  })

  it('toute la France complète les proches, le nom exact d’abord', () => {
    const proches = indexerCommunes([COMMUNES[3]])
    const r = chercherPourLeChamp({ texte: 'lyon', proches, toutes: index, depuis: { lat: 49, lon: 1 }, sansDepart: false })
    expect(r.communes.map((c) => c[0])).toEqual(['Lyon', 'Lyons-la-Forêt'])
    expect(r.pres).toBe(1)
  })
})

describe('une région, un code postal (S773, #578)', () => {
  const BRETAGNE: CommuneFrance = ['Bretagne', '36', 46.98, 1.74]
  const deps = ['22', '29', '35', '56', '69']
  const groupes = (texte: string, departementChoisi?: string) =>
    proposer({ texte, communes: [BRETAGNE], departements: deps, brasseries: [], ...(departementChoisi === undefined ? {} : { departementChoisi }) })
  const codes = (g: ReturnType<typeof groupes>) => g.find((x) => x.genre === 'departement')?.options.map((o) => o.genre === 'departement' && o.code)

  it('« Bretagne » montre tous ses départements, avant le village, sans rien présélectionner', () => {
    const g = groupes('Bretagne')
    expect(g.map((x) => x.genre)).toEqual(['departement', 'commune'])
    expect(codes(g)).toEqual(['22', '29', '35', '56'])
    expect(g[0]?.options[0]?.exact).toBe(false)
    expect(codes(groupes('en Bretagne', '29'))).toEqual(['22', '35', '56'])
  })

  it('une brasserie au nom exact passe devant la région qu’il contient', () => {
    const liste = [{ n: 'Brasserie de Bretagne', c: 'Trégunc', d: '29' }]
    const g = proposer({ texte: 'Brasserie de Bretagne', communes: [], departements: deps, brasseries: liste })
    expect(g.map((x) => x.genre)).toEqual(['brasserie', 'departement'])
    // Son nom écrit en partie : la région d'abord.
    expect(proposer({ texte: 'Bretagne', communes: [], departements: deps, brasseries: liste }).map((x) => x.genre)).toEqual(['departement', 'brasserie'])
  })

  it('« Corse » ne montre pas deux fois la Corse-du-Sud', () => {
    const g = proposer({ texte: 'corse', communes: [], departements: ['2A', '2B'], brasseries: [] })
    expect(codes(g)).toEqual(['2A', '2B'])
  })

  it('« 69003 » propose le Rhône', () => {
    expect(proposer({ texte: '69003', communes: [], departements: deps, brasseries: [] })).toEqual([
      { genre: 'departement', options: [{ genre: 'departement', code: '69', exact: true }] },
    ])
  })
})
