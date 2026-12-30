import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { accordsDuDepot, nouveautesDuDepot } from '../../build/nouveautes'
import { changementsParMois, pagesDesNouveautes, type LotLu } from '../../src/core/changements'
import type { Brasserie } from '../../src/core/schema'
import { LIGNES_REELLES } from './lignes-reelles'

const fiche = (n: string, plus: Partial<Brasserie> = {}): Brasserie => ({ ...(LIGNES_REELLES[0] as unknown as Brasserie), n, id: n.toLowerCase(), fermee: undefined, ...plus })
const accord = (nom: string, lot: Partial<LotLu>, acceptees = [1]) => ({ nom, acceptees, lot: { propositions: [], ...lot } })
const ajout = (...noms: string[]): Partial<LotLu> => ({ ajouts: noms.map((n) => ({ fiche: { n, cat: 0 } })) })
const change = (n: string, changements: LotLu['propositions'][number]['changements']): Partial<LotLu> => ({ propositions: [{ n, changements }] })
const vu = (m: ReturnType<typeof changementsParMois>) => m.map((x) => [x.mois, x.changements.map((c) => `${c.fiche.n} ${c.nature}`)])
const FERMEE = { source: 'https://exemple.fr', verifieLe: '2026-12-27' } as Brasserie['fermee']

describe('S617 (#49) : les nouveautés du mois', () => {
  it('CA1 : arrivée, fermeture, déménagement et catégorie, chacun à son mois ; un numéro non accepté n’y est pas', () => {
    const m = changementsParMois(
      [
        accord('20261110-080000-a', ajout('A', 'Refusée')),
        accord('20261201-080000-b', change('B', { fermee: FERMEE })),
        accord('20261202-080000-c', change('C', { c: 'Tarare' })),
        accord('20261203-080000-d', change('A', { cat: 2 })),
        accord('20261204-080000-e', change('D', {})),
      ],
      [fiche('A'), fiche('B', { fermee: FERMEE }), fiche('C'), fiche('D'), fiche('Refusée')],
    )
    expect(vu(m)).toEqual([
      ['2026-12', ['B fermee', 'C demenagee', 'A categorie']],
      ['2026-11', ['A arrivee']],
    ])
  })

  it('CA2 : une fois par mois, la nouvelle la plus forte ; ni fiche retirée, ni catégorie redite, ni « À confirmer »', () => {
    const accords = [
      accord('20261201-080000-a', ajout('A')),
      accord('20261202-080000-b', change('A', { cat: 1, c: 'Tarare' })),
      accord('20261203-080000-c', change('A', { fermee: FERMEE })),
      accord('20261204-080000-d', ajout('Retirée')),
      accord('20270101-080000-e', change('A', { cat: 1 })),
      accord('20270102-080000-f', change('E', { cat: 0 })),
    ]
    expect(vu(changementsParMois(accords, [fiche('A', { fermee: FERMEE }), fiche('E')]))).toEqual([['2026-12', ['A fermee']]])
    // Rouverte depuis : la fermeture d'alors ne se dit plus.
    expect(changementsParMois([...accords.slice(2, 3)], [fiche('A')])).toEqual([])
  })

  it('CA3, CA4 : par région puis par commune ; le dernier mois à la racine du dossier, les autres à leur date', () => {
    const pages = pagesDesNouveautes([
      { mois: '2026-12', changements: [
        { nature: 'arrivee', fiche: fiche('Z', { c: 'Annecy', d: '74' }) },
        { nature: 'arrivee', fiche: fiche('<B>', { c: 'Rennes', d: '35' }) },
        { nature: 'fermee', fiche: fiche('A', { c: 'Lyon', d: '69', fermee: FERMEE }) },
      ] },
      { mois: '2026-11', changements: [{ nature: 'categorie', fiche: fiche('C') }] },
    ])
    expect(pages.map((p) => p.chemin)).toEqual(['nouveautes/index.html', 'nouveautes/2026-11/index.html'])
    const html = pages[0]?.contenu ?? ''
    expect([...html.matchAll(/<h2>([^<]*)/g)].map((x) => x[1])).toEqual(['Auvergne-Rhône-Alpes', 'Bretagne', 'Les autres mois'])
    expect(html.indexOf('Annecy (74)')).toBeLessThan(html.indexOf('Lyon (69)'))
    expect(html).toContain('2 brasseries arrivées sur la carte, 1 fermée.')
    expect(html).toContain('&lt;B&gt;')
    expect(html).toContain('href="../brasseries/z/"')
    expect(html).toContain('href="../nouveautes/2026-11/"')
    expect(pages[1]?.contenu).toContain('href="../../brasseries/c/"')
    expect(pages[1]?.contenu).toContain('href="../../nouveautes/"')
    expect(pages[1]?.contenu).toContain('<h1>Les nouveautés de novembre 2026</h1>')
    expect(pagesDesNouveautes([{ mois: '2026-10', changements: [{ nature: 'categorie', fiche: fiche('C') }] }])[0]?.contenu).toContain('<h1>Les nouveautés d’octobre 2026</h1>')
  })

  it('sur le dépôt : chaque fiche citée existe, et la commune ne change que pour un déménagement', () => {
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
    const pages = nouveautesDuDepot(fiches)
    expect(pages.length).toBeGreaterThanOrEqual(3)
    const ids = new Set(fiches.map((b) => b.id))
    for (const p of pages) for (const m of p.contenu.matchAll(/brasseries\/([^/"]+)\//g)) expect(ids.has(m[1])).toBe(true)
    // `changements.ts` l'affirme : une correction d'orthographe de commune rendrait la phrase fausse, elle se relit ici.
    const communes = accordsDuDepot().flatMap((a) => a.acceptees.flatMap((i) => (a.lot.propositions[i - 1]?.changements.c === undefined ? [] : [a.lot.propositions[i - 1]?.n])))
    expect(communes.sort()).toEqual(['Brasserie Animus', 'Brasserie Cabule', 'Brasserie Longue Vie', 'Brasserie Paille', 'Brasserie Sagesse', 'Brasserie Two Dudes', 'Brasserie Vellavia', 'Brasserie du Vercors (Biercors)', 'Hoodo', 'L\'Etincelle', 'La Gaudine (Brasserie de la Semène)', 'Les Croqueurs de Lune'])
  })
})
