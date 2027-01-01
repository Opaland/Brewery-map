import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fichiersDeLots, lireTexte } from '../../outils/lots'
import { appliquerLot, diffLisible, lireLot, type Lot, type Retrait } from '../../src/core/curation'
import { accordSchema } from '../../src/core/garde-donnees'
import { completerNomsConnus, nomsPerdus, retraitsAcceptes, suivrePages, suivreRetraits, tenirLesNoms } from '../../src/core/noms-de-data'
import { favorisSuivis, nomsActuels } from '../../src/core/noms-devenus'
import { trierParRegle } from '../../src/core/regle'
import type { Brasserie } from '../../src/core/schema'
import { LIGNES_REELLES } from './lignes-reelles'

/** S811 (#192) : une fiche de data/ renommée ou réunie à une autre garde son carnet. */
const J = '2026-12-30'
const FICHES = (LIGNES_REELLES as unknown as Brasserie[]).map((b, i) => ({ ...b, id: `69-commune-fiche-${String(i + 1)}` }))
const [A, B] = FICHES
const retrait = (n: string, devient?: string): Retrait => ({ n, raison: 'le site dit le nouveau nom', sources: ['https://exemple.fr/'], verifieLe: J, ...(devient === undefined ? {} : { devient }) })
const nouvelle = (n: string) => {
  const fiche = Object.fromEntries(Object.entries(A).filter(([k]) => k !== 'id' && k !== 'verifieLe')) as Omit<Brasserie, 'verifieLe'>
  return { fiche: { ...fiche, n }, verifieLe: J, sources: [A.src], extrait: 'x' }
}
const renommer: Lot = { lot: 'dep-69', propositions: [], ajouts: [nouvelle('Nouveau Nom')], retraits: [retrait(A.n, 'Nouveau Nom')] }
const appliquer = (fiches: readonly Brasserie[], lot: Lot, numeros: number[]) => {
  const r = appliquerLot(fiches, lot, new Set(numeros))
  if (!r.ok) throw new Error(r.erreurs.join(' ; '))
  return { fiches: r.brasseries, retraits: retraitsAcceptes(lot, new Set(numeros)) }
}
const erreurs = (lot: Lot, numeros: number[]) => {
  const r = appliquerLot(FICHES, lot, new Set(numeros))
  return r.ok ? [] : r.erreurs
}

describe('un lot renomme ou réunit une fiche (CA1, CA2)', () => {
  it('renommée : la fiche nouvelle garde l’`id`, l’ancien nom y mène, et ceux qui menaient à elle aussi', () => {
    expect(lireLot(renommer, J).ok).toBe(true)
    const { fiches, retraits } = appliquer(FICHES, renommer, [1, 2])
    expect(fiches.at(-1)).toMatchObject({ id: A.id, n: 'Nouveau Nom' })
    const table = suivreRetraits({ 'Nom OSM': A.id }, retraits, FICHES, fiches)
    expect(table).toEqual({ [A.n]: A.id, 'Nom OSM': A.id })
    const actuels = new Map(Object.entries(nomsActuels(table, fiches, [])))
    expect(favorisSuivis([A.n, 'Nom OSM'], actuels)).toEqual(['Nouveau Nom'])
  })

  it('réunie à une fiche du fichier : tout mène à celle-ci', () => {
    const lot: Lot = { lot: 'x', propositions: [], retraits: [retrait(A.n, B.n)] }
    const { fiches, retraits } = appliquer(FICHES, lot, [1])
    expect(suivreRetraits({ 'Nom OSM': A.id, Autre: 'node/1' }, retraits, FICHES, fiches)).toEqual({ [A.n]: B.id, Autre: 'node/1', 'Nom OSM': B.id })
  })

  it('renommée deux fois, puis revenue à son premier nom', () => {
    const un = appliquer(FICHES, renommer, [1, 2])
    const t1 = suivreRetraits({}, un.retraits, FICHES, un.fiches)
    const deux = appliquer(un.fiches, { ...renommer, ajouts: [nouvelle('Troisième')], retraits: [retrait('Nouveau Nom', 'Troisième')] }, [1, 2])
    const t2 = suivreRetraits(t1, deux.retraits, un.fiches, deux.fiches)
    expect(nomsActuels(t2, deux.fiches, [])).toEqual({ [A.n]: 'Troisième', 'Nouveau Nom': 'Troisième' })
    const retour = appliquer(deux.fiches, { ...renommer, ajouts: [nouvelle(A.n)], retraits: [retrait('Troisième', A.n)] }, [1, 2])
    const t3 = suivreRetraits(t2, retour.retraits, deux.fiches, retour.fiches)
    expect(nomsActuels(t3, retour.fiches, [])).toEqual({ 'Nouveau Nom': A.n, Troisième: A.n })
    expect(t3).not.toHaveProperty([A.n])
  })

  it('retirée sans suite : ce qui menait à elle ne mène plus nulle part', () => {
    const { fiches, retraits } = appliquer(FICHES, { lot: 'x', propositions: [], retraits: [retrait(A.n)] }, [1])
    expect(suivreRetraits({ 'Nom OSM': A.id, Autre: B.id }, retraits, FICHES, fiches)).toEqual({ Autre: B.id })
  })

  it('deux fiches réunies sous un nouveau nom : l’`id` de la première, et les deux noms suivent', () => {
    const lot: Lot = { ...renommer, retraits: [retrait(A.n, 'Nouveau Nom'), retrait(B.n, 'Nouveau Nom')] }
    const { fiches, retraits } = appliquer(FICHES, lot, [1, 2, 3])
    expect(suivreRetraits({}, retraits, FICHES, fiches)).toEqual({ [A.n]: A.id, [B.n]: A.id })
  })

  it('refuse la moitié d’un renommage, et une suite qui n’existe pas', () => {
    expect(erreurs(renommer, [1])).toEqual([`proposition 1 (Nouveau Nom) : remplace « ${A.n} » ; accepter aussi le retrait n° 2`])
    expect(erreurs(renommer, [2])).toEqual([`proposition 2 : « ${A.n} » deviendrait « Nouveau Nom », qui n’est pas une fiche`])
    const chaine: Lot = { lot: 'x', propositions: [], retraits: [retrait(A.n, B.n), retrait(B.n)] }
    expect(erreurs(chaine, [1, 2])).toHaveLength(1)
  })
})

describe('ce que Cédric lit, et la règle du 18/10 (CA7)', () => {
  it('le diff dit où vont les favoris et les liens', () => {
    expect(diffLisible(FICHES, renommer)).toContain('favoris, visites, notes et liens partagés : suivent « Nouveau Nom »')
    expect(diffLisible(FICHES, { ...renommer, retraits: [retrait(A.n)] })).toContain('ne mènent plus à aucune fiche')
  })

  it('la fiche nouvelle d’un renommage se montre avec son retrait', () => {
    const r = trierParRegle([{ nom: 'dep-69', lot: renommer }])
    expect(r.acceptees).toEqual({})
    expect(r.aMontrer.map((m) => m.numero)).toEqual([1, 2])
  })
})

describe('un nom déjà suivi le reste (CA4)', () => {
  const l = (nom: string, osm: string) => ({ nom, osm })
  const tenir = (avant: Record<string, string>, disparues: { nom: string; osm: string }[], connus: string[] = [], calculee = {}) =>
    tenirLesNoms({ avant, calculee, disparues, connus: new Set(connus), cibles: new Set([A.id, B.id]), portes: new Set([B.n]) })

  it('la fiche a déménagé trop loin du point : le nom suivi reste', () => {
    expect(tenir({ Avant: A.id }, [l('Avant', 'node/1')])).toEqual({ Avant: A.id })
  })

  it('un ancien nom de data/ reste, même si un point a porté le même', () => {
    expect(tenir({ Avant: A.id }, [], ['Avant'])).toEqual({ Avant: A.id })
    expect(tenir({ Avant: A.id }, [l('Avant', 'node/1'), l('Avant', 'node/2')], ['Avant'], { Avant: B.id })).toEqual({ Avant: A.id })
  })

  it('s’en va si deux points l’ont porté, si sa cible n’existe plus, ou si on le porte', () => {
    expect(tenir({ Avant: A.id }, [l('Avant', 'node/1'), l('Avant', 'node/2')])).toEqual({})
    expect(tenir({ Avant: '69-partie', [B.n]: A.id }, [l('Avant', 'node/1'), l(B.n, 'node/3')])).toEqual({})
  })
})

describe('un nom disparu sans suite se voit (CA5)', () => {
  it('ni porté, ni suivi, ni retiré par un accord', () => {
    const connus = ['Portée', 'Suivie', 'Retirée', 'Perdue', 'Renommée puis retirée']
    const retraits = [retrait('Retirée'), retrait('Renommée puis retirée', 'Retirée')]
    expect(nomsPerdus(connus, new Set(['Portée']), { Suivie: 'x' }, retraits)).toEqual(['Perdue'])
  })

  it('un retrait qui dit une suite ne suffit pas sans la table, et un aller-retour ne boucle pas', () => {
    expect(nomsPerdus(['X', 'Y'], new Set(['X']), {}, [retrait('X', 'Y'), retrait('Y', 'X')])).toEqual(['Y'])
  })

  it('la liste ne perd jamais un nom', () => {
    expect(completerNomsConnus(['Z', 'É'], [{ n: 'A' }, { n: 'Z' }])).toEqual(['A', 'Z', 'É'])
  })

  it('data/ : aucun nom connu n’est perdu, et chaque fiche est dans la liste', () => {
    const lire = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as unknown
    const fiches = lire('data/breweries.json') as { n: string }[]
    const { noms } = lire('curation/noms-connus.json') as { noms: string[] }
    const table = lire('src/donnees-osm/noms-devenus.json') as Record<string, string>
    const points = (lire('src/donnees-osm/brasseries-osm.json') as { brasseries: [string][] }).brasseries.map(([n]) => n)
    const lots = new Map(fichiersDeLots().flatMap((f) => {
      const l = lireLot(JSON.parse(lireTexte(f)), '9999-12-31')
      return l.ok ? [[l.lot.lot, l.lot] as const] : []
    }))
    const retraits = readdirSync('curation/accords').sort().flatMap((f) => {
      const accord = accordSchema.parse(lire(`curation/accords/${f}`))
      const lot = lots.get(accord.lot)
      return lot === undefined ? [] : retraitsAcceptes(lot, new Set(accord.acceptees))
    })
    const portes = new Set([...fiches.map((b) => b.n), ...points])
    // Une fiche absente de la liste : elle est entrée sans « curation.ts appliquer » ;
    // dans un clone complet, « npx tsx outils/noms-devenus.ts » l'y met.
    // Un nom perdu : son retrait doit dire ce que la fiche devient. Voir curation/LISEZMOI.md.
    expect(fiches.map((b) => b.n).filter((n) => !noms.includes(n))).toEqual([])
    expect(nomsPerdus(noms, portes, table, retraits)).toEqual([])
    // Le témoin : sans les accords, les retraits du 19/10 se voient.
    expect(nomsPerdus(noms, portes, table, [])).toContain('Brasserie Polack')
  })
})

/** S816 CA1 (#654) : la page d'une fiche réunie à une autre mène à la nouvelle. */
describe('les pages des fiches réunies (S816 CA1)', () => {
  const C = FICHES[2]

  it('réunie à une autre : son ancien `id` mène à celle qui la réunit, ceux qui menaient à elle aussi', () => {
    const { fiches, retraits } = appliquer(FICHES, { lot: 'x', propositions: [], retraits: [retrait(A.n, B.n)] }, [1])
    expect(suivrePages({ 'plus-ancienne': A.id }, retraits, FICHES, fiches)).toEqual({ 'plus-ancienne': B.id, [A.id]: B.id })
  })

  it('renommée : l’`id` ne change pas, rien à rediriger', () => {
    const { fiches, retraits } = appliquer(FICHES, renommer, [1, 2])
    expect(suivrePages({}, retraits, FICHES, fiches)).toEqual({})
  })

  it('deux fiches en une nouvelle : la seconde mène à l’`id` gardé', () => {
    const lot: Lot = { ...renommer, retraits: [retrait(A.n, 'Nouveau Nom'), retrait(B.n, 'Nouveau Nom')] }
    const { fiches, retraits } = appliquer(FICHES, lot, [1, 2, 3])
    expect(suivrePages({}, retraits, FICHES, fiches)).toEqual({ [B.id]: A.id })
  })

  it('retirée sans suite : ce qui menait à elle s’en va ; un `id` repris par une fiche n’est plus redirigé', () => {
    const { fiches, retraits } = appliquer(FICHES, { lot: 'x', propositions: [], retraits: [retrait(A.n)] }, [1])
    expect(suivrePages({ vieille: A.id, [C.id]: B.id }, retraits, FICHES, fiches)).toEqual({})
  })
})
