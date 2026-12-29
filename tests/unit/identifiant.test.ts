import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sansIdentifiant } from '../../build/decouper-donnees'
import premierEcran from '../../data/breweries.json?premier-ecran'
import suite from '../../data/breweries.json?suite'
import { appliquerLot, lireLot, revuesDesFichiers, revuesDuLot, type Lot } from '../../src/core/curation'
import { identifiantDeFiche, MOTIF_IDENTIFIANT } from '../../src/core/identifiant'
import { fichesSansIdentifiant, validerBrasseries, type Brasserie } from '../../src/core/schema'
import { LIGNES_REELLES } from './lignes-reelles'

/** S492 (#192) : un `id` figé dans chaque fiche, écrit une fois. */
const SANS = LIGNES_REELLES as unknown as Brasserie[]
const AVEC = SANS.map((b, i) => ({ id: `69-commune-fiche-${String(i + 1)}`, ...b }))
const UNE = SANS[0]
const J = '2026-12-26'
const donner = (n: string, id: string) => ({ n, changements: { id }, verifieLe: J, sources: ['https://exemple.fr/decision'], extrait: 'Oui, id figé' })

describe('l’identifiant d’une fiche qui entre (CA1)', () => {
  it('département, commune, nom, en minuscules sans accent', () => {
    expect(identifiantDeFiche({ d: '69', c: 'Soucieu-en-Jarrest', n: 'Caribrew' }, new Set())).toBe('69-soucieu-en-jarrest-caribrew')
    expect(identifiantDeFiche({ d: '2A', c: 'Ajaccio', n: 'Brasserie de l’Été & Cœur' }, new Set())).toBe('2a-ajaccio-brasserie-de-l-ete-et-coeur')
  })

  it('un identifiant déjà pris reçoit le premier suffixe libre, sans toucher aux autres', () => {
    const pris = new Set(['69-lyon-la-mousse', '69-lyon-la-mousse-2'])
    expect(identifiantDeFiche({ d: '69', c: 'Lyon', n: 'La Mousse' }, pris)).toBe('69-lyon-la-mousse-3')
  })

  it('ce qu’il rend a la forme que le schéma attend', () => {
    for (const f of [{ d: '01', c: 'Bourg', n: '3 Brasseurs (Bourg)' }, { d: '2B', c: 'L’Île-Rousse', n: '???' }]) {
      expect(identifiantDeFiche(f, new Set())).toMatch(MOTIF_IDENTIFIANT)
    }
  })
})

describe('le schéma (CA1)', () => {
  it('refuse un identifiant mal formé, et deux fois le même', () => {
    expect(validerBrasseries([{ ...UNE, id: 'Caribrew' }]).ok).toBe(false)
    expect(validerBrasseries([{ ...UNE, id: '69-caribrew' }]).ok).toBe(true)
    const doublon = validerBrasseries([{ ...UNE, id: '69-x' }, { ...(SANS[1]), id: '69-x' }])
    expect(doublon.ok ? [] : doublon.erreurs).toEqual(['1.id : identifiant déjà utilisé ligne 0'])
  })

  it('les fiches sans identifiant se nomment', () => {
    expect(fichesSansIdentifiant([{ id: '69-x', n: 'A' }, { n: 'B' }])).toEqual(['B'])
  })

  it('data/ : chaque fiche a le sien', () => {
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
    expect(fichesSansIdentifiant(fiches)).toEqual([])
  })
})

describe('donner un identifiant par un lot (CA3)', () => {
  it('une fiche sans identifiant le reçoit, sans changer de date ni d’autre champ', () => {
    const r = appliquerLot(SANS, { lot: 'ids', propositions: [donner(UNE.n, '69-soucieu-en-jarrest-caribrew')] }, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join(' ; '))
    expect(r.brasseries[0]).toEqual({ ...UNE, id: '69-soucieu-en-jarrest-caribrew' })
    expect(r.brasseries[0]?.verifieLe).toBeUndefined()
  })

  it('figé : une fiche qui a déjà le sien refuse tout autre', () => {
    const r = appliquerLot(AVEC, { lot: 'ids', propositions: [donner(UNE.n, '69-autre')] }, new Set([1]))
    expect(r.ok ? [] : r.erreurs).toEqual([`proposition 1 : « ${UNE.n} » a déjà son identifiant (69-commune-fiche-1), qui ne change jamais`])
  })

  it('un identifiant se propose seul', () => {
    const mele = { ...donner(UNE.n, '69-x'), changements: { id: '69-x', note: 'Une autre note.' } }
    const lu = lireLot({ lot: 'ids', propositions: [mele] }, J)
    expect(lu.ok ? [] : lu.erreurs.join(' ')).toContain('un identifiant se propose seul')
  })
})

describe('une fiche nouvelle (CA4)', () => {
  const nouvelle = { ...Object.fromEntries(Object.entries(UNE).filter(([k]) => k !== 'verifieLe')), n: 'La Nouvelle', c: 'Saint-Étienne', d: '42' } as Omit<Brasserie, 'verifieLe'>
  const ajout = { fiche: nouvelle, verifieLe: J, sources: [UNE.src], extrait: 'x' }
  const lot: Lot = { lot: 'dep-42', propositions: [], ajouts: [ajout, { ...ajout, fiche: { ...nouvelle, n: 'La nouvelle !' } }] }

  it('reçoit son identifiant en entrant, dès que le fichier en porte ; le second du même nom, un suffixe', () => {
    const r = appliquerLot(AVEC, lot, new Set([1, 2]))
    if (!r.ok) throw new Error(r.erreurs.join(' ; '))
    expect(r.brasseries.slice(-2).map((b) => b.id)).toEqual(['42-saint-etienne-la-nouvelle', '42-saint-etienne-la-nouvelle-2'])
    // Aucune fiche déjà là ne bouge.
    expect(r.brasseries.slice(0, AVEC.length)).toEqual(AVEC)
  })

  it('n’en reçoit pas tant que le fichier n’en porte pas : le rejeu de la garde depuis le 15/10 reste le même', () => {
    const r = appliquerLot(SANS, lot, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join(' ; '))
    expect(r.brasseries.at(-1)?.id).toBeUndefined()
  })

  // Revue adverse S492.
  it('l’identifiant d’une fiche retirée par le même lot n’est pas redonné', () => {
    const homonyme = { ...ajout, fiche: { ...nouvelle, n: 'Fiche 1', c: 'Commune', d: '69' } }
    const retrait = { n: UNE.n, raison: 'aucune trace', sources: ['https://exemple.fr/r'], verifieLe: J }
    const r = appliquerLot(AVEC, { lot: 'x', propositions: [], ajouts: [homonyme], retraits: [retrait] }, new Set([1, 2]))
    if (!r.ok) throw new Error(r.erreurs.join(' ; '))
    expect(r.brasseries.at(-1)?.id).toBe('69-commune-fiche-1-2')
  })

  it('un nom sans lettre ni chiffre est refusé, nommé', () => {
    const r = appliquerLot(AVEC, { lot: 'x', propositions: [], ajouts: [{ ...ajout, fiche: { ...nouvelle, n: '???' } }] }, new Set([1]))
    expect(r.ok ? [] : r.erreurs).toEqual(['proposition 1 (???) : ce nom ne donne aucun identifiant'])
  })

  it('un lot n’écrit pas lui-même l’identifiant d’une fiche nouvelle', () => {
    const lu = lireLot({ lot: 'dep-42', propositions: [], ajouts: [{ ...ajout, fiche: { ...nouvelle, id: '42-choisi' } }] }, J)
    expect(lu.ok ? [] : lu.erreurs.join(' ')).toContain('ne porte pas d’identifiant')
  })
})

describe('un lot d’identifiants ne revoit aucune fiche (CA7)', () => {
  const lot: Lot = { lot: 'ids', propositions: [donner(UNE.n, '69-x')] }

  it('ses fiches ne comptent pas parmi les revues, avec ou sans champ « revues »', () => {
    expect(revuesDuLot(lot)).toEqual([])
    expect(lireLot({ ...lot, revues: [] }, J).ok).toBe(true)
    const r = revuesDesFichiers([{ nom: 'ids.json', contenu: lot }], new Set(SANS.map((b) => b.n)))
    expect(r.ok ? [...r.revues] : r.erreurs).toEqual([])
  })

  it('une autre proposition doit toujours figurer dans « revues »', () => {
    const autre = { n: UNE.n, changements: { note: 'Relue.' }, verifieLe: J, sources: ['https://exemple.fr/n'], extrait: 'Relue.' }
    expect(lireLot({ lot: 'x', propositions: [autre], revues: [] }, J).ok).toBe(false)
  })
})

describe('le premier écran ne porte pas l’identifiant (CA8)', () => {
  it('le découpage le retire de chaque fiche, sauf de celles où il ne se retrouve pas (S796), et rien d’autre', () => {
    expect(sansIdentifiant({ id: '69-x-a', c: 'X', n: 'A', d: '69' })).toEqual({ c: 'X', n: 'A', d: '69' })
    expect(sansIdentifiant({ id: '69-y-a', c: 'X', n: 'A', d: '69' })).toEqual({ id: '69-y-a', c: 'X', n: 'A', d: '69' })
    const parts = [...(premierEcran as Record<string, unknown>[]), ...(suite as Record<string, unknown>[])]
    expect(parts.length).toBeGreaterThan(900)
    // Une poignée : celles qui ont déménagé. Le premier écran ne grossit pas.
    expect(parts.filter((f) => 'id' in f).length).toBeLessThan(20)
    const fichier = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Record<string, unknown>[]
    expect(Object.keys(parts[0] ?? {})).toEqual(Object.keys(fichier.find((f) => f.n === parts[0]?.n) ?? {}).filter((k) => k !== 'id'))
  })
})
