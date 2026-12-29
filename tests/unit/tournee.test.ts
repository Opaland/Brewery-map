import { describe, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import { ETAPES_MAX, etapesAVerifier, etapesDeLaTournee, joursDeLaTournee, preparerTournee, lienTournee, ordonnerTournee } from '../../src/core/tournee'
import { LIGNES_REELLES } from './lignes-reelles'

const base = (LIGNES_REELLES as unknown as Brasserie[])[0]
const b = (n: string, lat: number, lon: number, addr = 'Ville'): Brasserie => ({ ...base, n, c: 'Ville', addr, lat, lon })

describe('ma tournée (S27, idée de la veille : les circuits whisky, la route du cidre)', () => {
  const depart = { lat: 45.0, lon: 4.0 }
  const loin = b('Loin', 45.3, 4.0)
  const pres = b('Près', 45.05, 4.0)
  const milieu = b('Milieu', 45.15, 4.0)

  it('ordonne de proche en proche depuis le départ', () => {
    expect(ordonnerTournee([loin, pres, milieu], depart).map((x) => x.n)).toEqual(['Près', 'Milieu', 'Loin'])
  })

  it('au plus quatre étapes : trois étapes intermédiaires, la limite des navigateurs de téléphone', () => {
    expect(ETAPES_MAX).toBe(4)
    const six = [1, 2, 3, 4, 5, 6].map((i) => b(`B${String(i)}`, 45 + i / 10, 4))
    expect(ordonnerTournee(six, depart)).toHaveLength(4)
  })

  it('le lien ne porte que les étapes : jamais le départ', () => {
    const url = new URL(lienTournee([pres, milieu, loin]))
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/')
    expect(url.searchParams.get('api')).toBe('1')
    expect(url.searchParams.get('origin')).toBeNull()
    expect(url.searchParams.get('destination')).toBe('45.3,4')
    expect(url.searchParams.get('waypoints')).toBe('45.05,4|45.15,4')
    expect(url.toString()).not.toContain('45,4')
  })

  it('S508 (CA4) : les étapes dont le point n’est pas à l’adresse sont à vérifier, les autres non', () => {
    const de = (n: string, coordPrecision: Brasserie['coordPrecision']) => ({ ...b(n, 45, 4), coordPrecision })
    const etapes = [de('Vérifiée', 'address'), de('Centre', 'centre'), de('Approchée', 'commune'), de('OSM', 'osm')]
    expect(etapesAVerifier(etapes).map((x) => x.n)).toEqual(['Centre', 'Approchée', 'OSM'])
  })

  it('une étape à adresse : l’adresse', () => {
    const avecAdresse = b('Adresse', 45.2, 4.1, '3 rue X, 69000 Lyon')
    expect(new URL(lienTournee([avecAdresse])).searchParams.get('destination')).toBe('3 rue X, 69000 Lyon')
  })
})

describe('S407 (#376) : les jours où toute la tournée est annoncée ouverte', () => {
  // Jeudi 15 octobre 2026, 10 h à Paris : les sept jours vont du jeudi 15 au mercredi 21.
  const instant = new Date('2026-10-15T08:00:00Z')
  const bloc = (nature: 'accueil' | 'vente', jours: Partial<Record<'lun' | 'mar' | 'mer' | 'jeu' | 'ven' | 'sam' | 'dim', [string, string][]>>, plus: object = {}) => ({
    nature,
    source: 'https://exemple.test/',
    verifieLe: '2026-10-01',
    ...jours,
    ...plus,
  })
  const etape = (n: string, horaires: unknown, plus: Partial<Brasserie> = {}): Brasserie => ({ ...base, n, d: '69', fermee: undefined, horaires, ...plus }) as Brasserie
  const ouvert: [string, string][] = [['10:00', '18:00']]

  it('un jour compte quand chaque étape y est annoncée ouverte, par l’accueil ou par la vente', () => {
    const a = etape('A', [bloc('accueil', { ven: ouvert, sam: ouvert, dim: [] })])
    const v = etape('V', [bloc('vente', { sam: ouvert, dim: ouvert, lun: ouvert })])
    const r = joursDeLaTournee([a, v], instant)
    expect(r).toEqual({ etat: 'jours', jours: [{ cle: 'sam', mmjj: '10-17', annee: 2026, reserve: false }] })
  })

  it('les sept jours à venir, aujourd’hui compris, dans l’ordre du calendrier', () => {
    const tous = { lun: ouvert, mar: ouvert, mer: ouvert, jeu: ouvert, ven: ouvert, sam: ouvert, dim: ouvert }
    const r = joursDeLaTournee([etape('A', [bloc('accueil', tous)]), etape('B', [bloc('accueil', tous)])], instant)
    expect(r.etat).toBe('jours')
    if (r.etat !== 'jours') return
    expect(r.jours.map((j) => `${j.cle} ${j.mmjj}`)).toEqual(['jeu 10-15', 'ven 10-16', 'sam 10-17', 'dim 10-18', 'lun 10-19', 'mar 10-20', 'mer 10-21'])
  })

  it('« sous réserve » est dit : une remarque, ou un jour férié', () => {
    const tous = { lun: ouvert, mar: ouvert, mer: ouvert, jeu: ouvert, ven: ouvert, sam: ouvert, dim: ouvert }
    const avecRemarque = joursDeLaTournee([etape('A', [bloc('accueil', { sam: ouvert }, { remarque: 'sur rendez-vous' })]), etape('B', [bloc('accueil', tous)])], instant)
    expect(avecRemarque).toEqual({ etat: 'jours', jours: [{ cle: 'sam', mmjj: '10-17', annee: 2026, reserve: true }] })
    // Le 11 novembre 2026 est un mercredi.
    const ferie = joursDeLaTournee([etape('A', [bloc('accueil', { mer: ouvert })]), etape('B', [bloc('accueil', tous)])], new Date('2026-11-09T08:00:00Z'))
    expect(ferie).toEqual({ etat: 'jours', jours: [{ cle: 'mer', mmjj: '11-11', annee: 2026, reserve: true }] })
  })

  it('revue adverse : une étape dont la fiche ne dit rien de ces jours-là (rendez-vous seul, saison, grille échue) est « non précisé », pas « aucun jour »', () => {
    const a = etape('A', [bloc('accueil', { sam: ouvert })])
    const rdv = etape('Sur rendez-vous', [bloc('accueil', {}, { remarque: 'Sur rendez-vous' })])
    const saison = etape('D’été', [bloc('accueil', { sam: ouvert }, { periode: { du: '04-01', au: '06-30' } })])
    const echue = etape('Échue', [bloc('accueil', { sam: ouvert }, { jusquau: '2026-10-01' })])
    expect(joursDeLaTournee([a, rdv, saison, echue], instant)).toEqual({ etat: 'non-precise', sansHoraires: ['Sur rendez-vous', 'D’été', 'Échue'] })
  })

  it('revue adverse : aujourd’hui ne compte plus quand une étape a fini sa journée', () => {
    const matin = etape('Matin', [bloc('accueil', { jeu: [['10:00', '12:00']], sam: ouvert })])
    const jour = etape('Jour', [bloc('accueil', { jeu: ouvert, sam: ouvert })])
    const cles = (quand: string) => {
      const r = joursDeLaTournee([matin, jour], new Date(quand))
      return r.etat === 'jours' ? r.jours.map((j) => j.cle) : r.etat
    }
    // Jeudi 15 octobre : 11 h à Paris, puis 12 h, puis 23 h.
    expect(cles('2026-10-15T09:00:00Z')).toEqual(['jeu', 'sam'])
    expect(cles('2026-10-15T10:00:00Z')).toEqual(['sam'])
    expect(cles('2026-10-15T21:00:00Z')).toEqual(['sam'])
    // Un créneau qui passe minuit vaut encore le soir.
    const nuit = etape('Nuit', [bloc('accueil', { jeu: [['18:00', '01:00']], sam: ouvert })])
    expect(joursDeLaTournee([nuit, nuit], new Date('2026-10-15T21:30:00Z'))).toMatchObject({ jours: [{ cle: 'jeu' }, { cle: 'sam' }] })
  })

  it('revue adverse : le férié est celui du département de l’étape (26 décembre en Alsace-Moselle, S429)', () => {
    const tous = { lun: ouvert, mar: ouvert, mer: ouvert, jeu: ouvert, ven: ouvert, sam: ouvert, dim: ouvert }
    // Samedi 26 décembre 2026, 9 h à Paris.
    const quand = new Date('2026-12-26T08:00:00Z')
    const premier = (d: string) => {
      const r = joursDeLaTournee([etape('A', [bloc('accueil', tous)], { d }), etape('B', [bloc('accueil', tous)], { d })], quand)
      return r.etat === 'jours' ? r.jours[0] : undefined
    }
    expect(premier('69')).toMatchObject({ mmjj: '12-26', reserve: false })
    expect(premier('67')).toMatchObject({ mmjj: '12-26', reserve: true })
  })

  it('une étape sans horaires publiés : non précisé, et elle est nommée', () => {
    const a = etape('A', [bloc('accueil', { sam: ouvert })])
    expect(joursDeLaTournee([a, etape('Muette', undefined), etape('Vide', [])], instant)).toEqual({ etat: 'non-precise', sansHoraires: ['Muette', 'Vide'] })
  })

  const SAMEDI = { cle: 'sam', mmjj: '10-17', annee: 2026 }

  it('aucun jour commun : la liste est vide, pas « non précisé », et le plus proche des jours à égalité est nommé (S788, #611)', () => {
    const a = etape('A', [bloc('accueil', { sam: ouvert })])
    const c = etape('C', [bloc('accueil', { mar: ouvert, sam: [] })])
    expect(joursDeLaTournee([a, c], instant)).toEqual({ etat: 'jours', jours: [], auMieux: { ...SAMEDI, reserve: false, manquent: [{ n: 'C', inconnu: false }] } })
  })

  it('S788 (#611) : le jour qui réunit le plus d’étapes, et celle qui y manque', () => {
    const a = etape('A', [bloc('accueil', { ven: ouvert, sam: ouvert })])
    const v = etape('V', [bloc('vente', { sam: ouvert, dim: ouvert })])
    const x = etape('X', [bloc('accueil', { ven: ouvert, sam: [], lun: ouvert })])
    // Vendredi en réunit deux aussi, et vient avant.
    expect(joursDeLaTournee([a, v, x], instant)).toMatchObject({ jours: [], auMieux: { cle: 'ven', manquent: [{ n: 'V' }] } })
    const w = etape('W', [bloc('accueil', { sam: ouvert })])
    expect(joursDeLaTournee([a, v, x, w], instant)).toMatchObject({ jours: [], auMieux: { ...SAMEDI, reserve: false, manquent: [{ n: 'X', inconnu: false }] } })
  })

  it('S788 (#611) : la réserve d’une étape ouverte est gardée, et à égalité un jour sans réserve passe devant', () => {
    const a = etape('A', [bloc('accueil', { sam: ouvert }, { remarque: 'sur rendez-vous' })])
    const m = etape('M', [bloc('accueil', { mar: ouvert })])
    expect(joursDeLaTournee([a, a, m], instant)).toMatchObject({ auMieux: { cle: 'sam', reserve: true, manquent: [{ n: 'M' }] } })
    expect(joursDeLaTournee([a, m], instant)).toMatchObject({ auMieux: { cle: 'mar', reserve: false, manquent: [{ n: 'A' }] } })
  })

  it('S788 (#611) : une étape muette ce jour-là n’est pas dite fermée', () => {
    const a = etape('A', [bloc('accueil', { sam: ouvert })])
    // Sa grille s'arrête le vendredi : du samedi, sa fiche ne dit rien. Un jour
    // absent de la grille se dit de même.
    const sansSamedi = etape('Sans samedi', [bloc('accueil', { mar: ouvert })])
    expect(joursDeLaTournee([a, a, sansSamedi], instant)).toMatchObject({ jours: [], auMieux: { cle: 'sam', manquent: [{ n: 'Sans samedi', inconnu: true }] } })
    const finie = etape('Finie', [bloc('accueil', { ven: [], jeu: [] }, { jusquau: '2026-10-16' })])
    expect(joursDeLaTournee([a, finie], instant)).toMatchObject({ jours: [], auMieux: { cle: 'sam', manquent: [{ n: 'Finie', inconnu: true }] } })
  })

  it('S788 (#611) : personne n’ouvre de la semaine, aucun jour n’est proposé ; un jour commun, pas d’« au mieux »', () => {
    const ferme = etape('Fermée', [bloc('accueil', { lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [] })])
    expect(joursDeLaTournee([ferme, ferme], instant)).toEqual({ etat: 'jours', jours: [] })
    const a = etape('A', [bloc('accueil', { sam: ouvert })])
    expect(joursDeLaTournee([a, a], instant)).toEqual({ etat: 'jours', jours: [{ ...SAMEDI, reserve: false }] })
  })

  it('une grille échue ne compte plus (S426) : son samedi n’est pas dit ouvert', () => {
    const a = etape('A', [bloc('accueil', { jeu: ouvert, sam: ouvert }, { jusquau: '2026-10-16' })])
    const c = etape('C', [bloc('accueil', { jeu: ouvert, sam: ouvert })])
    expect(joursDeLaTournee([a, c], instant)).toMatchObject({ etat: 'jours', jours: [{ cle: 'jeu', mmjj: '10-15' }] })
  })
})

describe('S794 (#612) : les étapes cochées parmi les favoris', () => {
  const depart = { lat: 45.7, lon: 4.8 }
  const favoris = [4, 1, 3, 2, 5].map((i) => b(`F${String(i)}`, 45.7 + i / 10, 4.8))
  const noms = (cochees?: string[]) => etapesDeLaTournee(favoris, depart, cochees).map((x) => x.n)

  it('CA1 : rien de coché, les quatre plus proches', () => {
    expect(noms()).toEqual(['F1', 'F2', 'F3', 'F4'])
  })
  it('CA2 : les cochées seules, la plus proche du départ d’abord', () => {
    expect(noms(['F5', 'F2'])).toEqual(['F2', 'F5'])
    expect(noms([])).toEqual([])
  })
  it('à deux favoris, un choix d’avant ne raccourcit pas la tournée', () => {
    const t = preparerTournee(favoris.slice(0, 2), depart, ['F4'])
    expect([t.etapes, t.aLaMain]).toEqual([['F1', 'F4'], false])
    expect(preparerTournee(favoris, depart, ['F4']).aLaMain).toBe(true)
    expect(preparerTournee(favoris, undefined, ['F4']).etapes).toEqual([])
  })
  it('CA6 : une étape qui n’est plus un favori sort de la tournée', () => {
    expect(noms(['F2', 'Partie', 'F3'])).toEqual(['F2', 'F3'])
  })
})
