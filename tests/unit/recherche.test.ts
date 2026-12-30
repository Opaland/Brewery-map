import { ORDRE_CATEGORIES } from '../../src/core/categories'
import { describe, expect, it } from 'vitest'
import { choisirLangue, poserAnglais } from '../../src/i18n'
import { EN } from '../../src/textes/en'
import { BRIGNAIS } from '../../src/core/distance'
import {
  compterParDepartement,
  favorisCaches,
  favorisFermes,
  listeCourte,
  normaliser,
  plusProche,
  rechercher,
  rechercherPartout,
  sansDepartNiRecherche,
  videAussiSans,
  videParLeTexte,
  raisonsDEcart,
  libelleRaison,
  favorisASignaler,
  fichesEnActivite,
  jugeAuMoment,
  ouvertesAuMoment,
  titreDuGroupe,
  type Criteres,
  type Moment,
} from '../../src/core/recherche'
import { TYPES_BIERE } from '../../src/core/bieres'
import { readFileSync } from 'node:fs'
import { ceSoir, etatDeLaLigne, prochainJour } from '../../src/core/horaires'
import type { Brasserie } from '../../src/core/schema'
import { LIGNES_REELLES } from './lignes-reelles'

const TOUTES = LIGNES_REELLES as unknown as Brasserie[]
const TOUTES_CATEGORIES = ORDRE_CATEGORIES

const base = {
  origine: BRIGNAIS,
  rayonKm: 100,
  texte: '',
  categories: TOUTES_CATEGORIES,
}

describe('normaliser', () => {
  it('décompose les ligatures : « baroeul » trouve Marcq-en-Barœul (S24)', () => {
    expect(normaliser('Marcq-en-Barœul')).toBe('marcq en baroeul')
    expect(normaliser('ÆSIR Cœur')).toBe('aesir coeur')
  })

  it('ignore la casse, les accents et les tirets', () => {
    expect(normaliser('Soucieu-en-Jarrest')).toBe(normaliser('soucieu en jarrest'))
    expect(normaliser('Vénissieux')).toBe('venissieux')
    expect(normaliser("Bulles d'Orge")).toBe(normaliser('bulles d’orge'))
  })
})

describe('rechercher', () => {
  it('trie par distance calculée, la plus proche d’abord', () => {
    const noms = rechercher(TOUTES, base).map((r) => r.brasserie.n)
    expect(noms).toEqual(['Caribrew', "Bulles d'Orge", 'La Beer Fabrique', 'Tom & Co'])
  })

  it('calcule la distance depuis l’origine, à vol d’oiseau', () => {
    const premier = rechercher(TOUTES, base)[0]
    // Caribrew, référence Python (haversine, R = 6371 km) : 5,339 km.
    expect(premier.distanceKm).toBeCloseTo(5.339, 2)
  })

  it('un nom tapé cherche partout, au-delà du rayon (demande de Cédric du 16/10)', () => {
    const loin = rechercher(TOUTES, { ...base, rayonKm: 5, texte: 'tom' }).map((r) => r.brasserie.n)
    expect(loin).toContain('Tom & Co')
    expect(rechercherPartout({ texte: 'tom' })).toBe(true)
    expect(rechercherPartout({ texte: '  ' })).toBe(false)
    // Une ponctuation seule ne cherche rien : elle ne lève pas le rayon
    // (revue globale S22 : « - » donnait 166 brasseries « toutes distances »).
    for (const texte of ['-', "'", ' . ']) expect(rechercherPartout({ texte })).toBe(false)
    expect(rechercher(TOUTES, { ...base, rayonKm: 5, texte: '-' })).toHaveLength(
      rechercher(TOUTES, { ...base, rayonKm: 5, texte: '' }).length,
    )
  })

  it('exclut ce qui est au-delà du rayon', () => {
    const noms = rechercher(TOUTES, { ...base, rayonKm: 10 }).map((r) => r.brasserie.n)
    expect(noms).toEqual(['Caribrew', "Bulles d'Orge"])
  })

  it('trouve par commune, sans accent ni casse', () => {
    const noms = rechercher(TOUTES, { ...base, texte: 'soucieu' }).map((r) => r.brasserie.n)
    expect(noms).toEqual(['Caribrew'])
  })

  it('trouve par nom', () => {
    const noms = rechercher(TOUTES, { ...base, texte: 'beer fab' }).map((r) => r.brasserie.n)
    expect(noms).toEqual(['La Beer Fabrique'])
  })

  it('exige tous les mots, dans le nom ou la commune', () => {
    expect(rechercher(TOUTES, { ...base, texte: 'tom lyon' }).map((r) => r.brasserie.n)).toEqual([
      'Tom & Co',
    ])
    expect(rechercher(TOUTES, { ...base, texte: 'tom oullins' })).toEqual([])
  })

  it('filtre par catégorie de vente', () => {
    const noms = rechercher(TOUTES, { ...base, categories: [0, 2] }).map((r) => r.brasserie.n)
    expect(noms).toEqual(["Bulles d'Orge", 'Tom & Co'])
  })

  it('ne rend rien si aucune catégorie n’est cochée', () => {
    expect(rechercher(TOUTES, { ...base, categories: [] })).toEqual([])
  })
})

describe('rechercher — formes courantes d’un nom', () => {
  const avec = (n: string, c: string): Brasserie => ({ ...TOUTES[0], n, c })
  const ninkasi = avec('Ninkasi Saint-Étienne', 'Saint-Étienne')
  const stephanoise = avec('Brasserie Stéphanoise', 'Saint-Étienne')
  const brassin = avec("Le Brass'in", 'Fontaines-sur-Saône')
  const lot = [ninkasi, stephanoise, brassin]
  const noms = (texte: string) => rechercher(lot, { ...base, texte }).map((r) => r.brasserie.n)

  it('« st » vaut « saint »', () => {
    expect(noms('ninkasi st etienne')).toEqual(['Ninkasi Saint-Étienne'])
  })

  it('S608 : dans une commune, le texte commence un mot (Nice n’est pas Denicé)', () => {
    const denice = avec("L'Affoleuse", 'Denicé')
    const varennes = avec('Brasserie Kura', 'Varennes-sous-Dun')
    const malt = avec('Archimalt', 'Soucieu-en-Jarrest')
    const hay = avec('Exemple', "L'Haÿ-les-Roses")
    const trouves = (texte: string) => rechercher([denice, varennes, malt, stephanoise, hay], { ...base, texte }).map((r) => r.brasserie.n)
    expect(trouves('nice')).toEqual([])
    expect(trouves('rennes')).toEqual([])
    expect(trouves('denic')).toEqual(["L'Affoleuse"])
    expect(trouves('jarrest')).toEqual(['Archimalt'])
    expect(trouves('etienne')).toEqual(['Brasserie Stéphanoise'])
    expect(trouves('hay')).toEqual(['Exemple'])
    expect(trouves("l'hay")).toEqual(['Exemple'])
    // Dans un nom, un morceau de mot suffit encore.
    expect(trouves('malt')).toEqual(['Archimalt'])
  })

  it('un nom à apostrophe se trouve aussi collé', () => {
    expect(noms('brassin')).toEqual(["Le Brass'in"])
    expect(noms("brass'in")).toEqual(["Le Brass'in"])
  })
})

describe('favoris seulement (S9)', () => {
  it('ne garde que les noms demandés, avec les autres filtres', () => {
    const seulement = new Set(['Tom & Co', 'Caribrew'])
    const noms = rechercher(TOUTES, { ...base, seulement }).map((r) => r.brasserie.n)
    expect(noms).toEqual(['Caribrew', 'Tom & Co'])
    expect(rechercher(TOUTES, { ...base, seulement, rayonKm: 10 }).map((r) => r.brasserie.n)).toEqual([
      'Caribrew',
    ])
  })

  it('aucun favori : aucun résultat, pas tout', () => {
    expect(rechercher(TOUTES, { ...base, seulement: new Set() })).toEqual([])
  })
})

describe('favoris cachés par les autres filtres', () => {
  it('compte les favoris des données absents des résultats, pas ceux disparus des données', () => {
    const favoris = ['Tom & Co', 'Caribrew', 'Disparue']
    expect(favorisCaches(TOUTES, favoris, { ...base, rayonKm: 10 }).map((c) => c.nom)).toEqual(['Tom & Co'])
  })

  it('S301 CA2 : dit la raison, et signale aussi hors du mode « seulement »', () => {
    const caches = favorisCaches(TOUTES, ['Tom & Co'], { ...base, rayonKm: 10 })
    expect(caches.at(0)?.raisons).toEqual([{ type: 'distance', km: expect.any(Number) as number, rayonKm: 10 }])
    // En mode « seulement », « pas un favori » n'est jamais donné pour un favori.
    const seul = favorisCaches(TOUTES, ['Tom & Co'], { ...base, rayonKm: 10, seulement: new Set(['Tom & Co']) })
    expect(seul[0]?.raisons.map((r) => r.type)).toEqual(['distance'])
  })
})

// S487 : un seul juge pour « maintenant » (S436), « ce soir », « samedi » et
// « dimanche » (S70, jugé désormais jour par jour). Les cas des blocs S70 et
// S436 sont gardés ici ; ce qui a changé : un moment n'écarte plus que les
// brasseries dites fermées, les autres se rangent en groupes.
describe('S487 CA2 : jugeAuMoment, le seul juge', () => {
  const tom = TOUTES.find((b) => b.n === 'Tom & Co')
  if (tom === undefined) throw new Error('Tom & Co attendue dans lignes-reelles')
  const src = { source: 'https://exemple.fr/h', verifieLe: '2026-10-16' }
  // Samedi 24/10/2026, 16 h à Paris.
  const instant = new Date('2026-10-24T14:00:00Z')
  const maintenant: Moment = { quand: 'maintenant', instant }
  const sam: Moment = { quand: 'sam', jour: { cle: 'sam', mmjj: '10-24', annee: 2026 } }
  const dim: Moment = { quand: 'dim', jour: { cle: 'dim', mmjj: '10-25', annee: 2026 } }
  const soir: Moment = { quand: 'soir', soir: ceSoir(instant) }
  const avec = (horaires: Brasserie['horaires']): Brasserie => ({ ...tom, horaires })
  const ouverte = avec([{ nature: 'accueil', sam: [['15:00', '22:00']], ...src }])
  const fermeeA16h = avec([{ nature: 'accueil', sam: [['18:00', '22:00']], ...src }])
  const semaine = avec([{ nature: 'accueil', lun: [['10:00', '18:00']], ...src }])

  it('samedi, dimanche : ouverte par l’accueil ou la vente, sous réserve comprise (S70)', () => {
    expect(jugeAuMoment(ouverte, sam)).toBe('ouverte')
    expect(jugeAuMoment(avec([{ nature: 'vente', dim: 'heures-non-precisees', ...src }]), dim)).toBe('ouverte')
    expect(jugeAuMoment(avec([{ nature: 'accueil', sam: [['15:00', '22:00']], remarque: 'sur rendez-vous', ...src }]), sam)).toBe('ouverte')
  })

  it('samedi, dimanche : fermée si le jour est dit fermé ; sans horaires (S70)', () => {
    const closLeWeekEnd = avec([{ nature: 'accueil', sam: [], dim: [], ...src }])
    expect(jugeAuMoment(closLeWeekEnd, sam)).toBe('fermee')
    expect(jugeAuMoment(closLeWeekEnd, dim)).toBe('fermee')
    expect(jugeAuMoment(avec(undefined), sam)).toBe('sans-horaires')
    expect(jugeAuMoment(avec([]), sam)).toBe('sans-horaires')
  })

  it('revue adverse S70 : des horaires de semaine seuls ne disent pas « fermée » le samedi', () => {
    expect(jugeAuMoment(semaine, sam)).toBe('muette')
    // Fermée le samedi, dimanche non dit : chaque jour se juge à part.
    const samediSeul = avec([{ nature: 'accueil', sam: [], ...src }])
    expect(jugeAuMoment(samediSeul, sam)).toBe('fermee')
    expect(jugeAuMoment(samediSeul, dim)).toBe('muette')
  })

  it('une saison qui ne couvre pas ce samedi ne compte pas (S70)', () => {
    expect(jugeAuMoment(avec([{ nature: 'accueil', sam: [['15:00', '19:00']], periode: { du: '07-01', au: '08-31' }, ...src }]), sam)).toBe('muette')
  })

  it('maintenant : ouverte à cette minute, par l’accueil ou la vente, sous réserve comprise (S436 CA1)', () => {
    expect(jugeAuMoment(ouverte, maintenant)).toBe('ouverte')
    expect(jugeAuMoment(avec([{ nature: 'vente', sam: [['10:00', '18:00']], ...src }]), maintenant)).toBe('ouverte')
    expect(jugeAuMoment(avec([{ nature: 'accueil', sam: [['15:00', '22:00']], remarque: 'sur rendez-vous', ...src }]), maintenant)).toBe('ouverte')
    // L'accueil fermé, la vente ouverte : ouverte.
    expect(
      jugeAuMoment(
        avec([
          { nature: 'accueil', sam: [['18:00', '22:00']], ...src },
          { nature: 'vente', sam: [['10:00', '18:00']], ...src },
        ]),
        maintenant,
      ),
    ).toBe('ouverte')
  })

  it('maintenant : fermée à cette heure, muette, sans horaires (S436 CA2)', () => {
    expect(jugeAuMoment(fermeeA16h, maintenant)).toBe('fermee')
    expect(jugeAuMoment(semaine, maintenant)).toBe('muette')
    expect(jugeAuMoment(avec(undefined), maintenant)).toBe('sans-horaires')
    // Un jour ouvert sans heures ne dit pas si c'est ouvert à 16 h.
    expect(jugeAuMoment(avec([{ nature: 'accueil', sam: 'heures-non-precisees', ...src }]), maintenant)).toBe('muette')
    // Une nature fermée et l'autre muette : fermée d'après ce qui est publié.
    expect(
      jugeAuMoment(
        avec([
          { nature: 'accueil', sam: [['18:00', '22:00']], ...src },
          { nature: 'vente', lun: [['10:00', '18:00']], ...src },
        ]),
        maintenant,
      ),
    ).toBe('fermee')
  })

  it('ce soir : un créneau qui touche la soirée ; fermée s’ils finissent avant ; muette sans heures', () => {
    expect(jugeAuMoment(ouverte, soir)).toBe('ouverte')
    expect(jugeAuMoment(avec([{ nature: 'accueil', sam: [['10:00', '18:00']], ...src }]), soir)).toBe('fermee')
    expect(jugeAuMoment(avec([{ nature: 'accueil', sam: 'heures-non-precisees', ...src }]), soir)).toBe('muette')
    expect(jugeAuMoment(semaine, soir)).toBe('muette')
    // La vente du soir suffit, sauf à ne chercher qu'à boire sur place.
    const venteDuSoir = avec([{ nature: 'vente', sam: [['10:00', '19:30']], ...src }])
    expect(jugeAuMoment(venteDuSoir, soir)).toBe('ouverte')
    expect(jugeAuMoment(venteDuSoir, soir, [1, 4])).toBe('muette')
  })

  it('une brasserie fermée définitivement est « fermee » à tout moment, même avec d’anciens horaires (S424, S436)', () => {
    const close = { ...ouverte, fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } }
    for (const moment of [maintenant, soir, sam, dim]) expect(jugeAuMoment(close, moment)).toBe('fermee')
    expect(fichesEnActivite([ouverte, close, semaine])).toEqual([ouverte, semaine])
  })

  it('relecture adverse S487 : cherchée par son nom, un moment ne l’écarte pas (décision #35) ; elle va dans son groupe, le dernier', () => {
    const close = { ...ouverte, n: 'Close', fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } }
    const sansHoraires = { ...close, n: 'Close sans horaires', horaires: undefined }
    for (const moment of [maintenant, soir, sam, dim]) {
      expect(raisonsDEcart(close, { ...base, texte: 'Close', moment })).toEqual([])
      expect(raisonsDEcart(sansHoraires, { ...base, texte: 'Close', moment })).toEqual([])
    }
    // Sans son nom ni le carnet, elle reste hors de la liste, moment ou pas (décision #35).
    expect(raisonsDEcart(close, { ...base, moment: sam })).toEqual([{ type: 'fermee' }])
    // Ses anciens horaires disent « samedi 15 h » : jamais parmi les ouvertes, toujours après les autres groupes.
    const aConfirmer = { ...tom, n: 'Close ou pas', cat: 0 as const, horaires: undefined }
    const rendus = rechercher([close, sansHoraires, aConfirmer, { ...ouverte, n: 'Close à côté' }], { ...base, rayonKm: 1000, texte: 'close', moment: sam })
    expect(rendus.map((r) => [r.groupe, r.brasserie.n])).toEqual([
      ['ouvertes', 'Close à côté'],
      ['a-confirmer', 'Close ou pas'],
      ['fermees', 'Close'],
      ['fermees', 'Close sans horaires'],
    ])
    expect(titreDuGroupe('fermees', sam)).toBe('Fermées définitivement')
    // Une catégorie 0 fermée définitivement est d'abord fermée.
    expect(rechercher([{ ...close, cat: 0 }], { ...base, rayonKm: 1000, texte: 'close', moment: sam })[0]?.groupe).toBe('fermees')
  })
})

describe('S487 CA3 : un moment n’écarte que les brasseries dites fermées, et le dit', () => {
  const tom = TOUTES.find((b) => b.n === 'Tom & Co')
  if (tom === undefined) throw new Error('Tom & Co attendue dans lignes-reelles')
  const src = { source: 'https://exemple.fr/h', verifieLe: '2026-10-16' }
  const instant = new Date('2026-10-24T14:00:00Z')
  const maintenant: Moment = { quand: 'maintenant', instant }
  const sam: Moment = { quand: 'sam', jour: prochainJour(instant, 'sam') }
  const dim: Moment = { quand: 'dim', jour: prochainJour(instant, 'dim') }
  const soir: Moment = { quand: 'soir', soir: ceSoir(instant) }
  const avec = (horaires: Brasserie['horaires']): Brasserie => ({ ...tom, horaires })
  const ouverte = avec([{ nature: 'accueil', sam: [['15:00', '22:00']], ...src }])
  const fermee = avec([{ nature: 'accueil', sam: [], dim: [], ...src }])
  const fermeeA16h = avec([{ nature: 'accueil', sam: [['18:00', '22:00']], ...src }])
  const semaine = avec([{ nature: 'accueil', lun: [['10:00', '18:00']], ...src }])
  const ecart = (b: Brasserie, moment: Moment) => raisonsDEcart(b, { ...base, moment })

  it('la fermée est écartée, avec le nom du moment', () => {
    expect(ecart(fermee, sam)).toEqual([{ type: 'moment', quand: 'sam', motif: 'fermee' }])
    expect(ecart(fermee, dim)).toEqual([{ type: 'moment', quand: 'dim', motif: 'fermee' }])
    expect(ecart(fermee, soir)).toEqual([{ type: 'moment', quand: 'soir', motif: 'fermee' }])
    expect(ecart(fermeeA16h, maintenant)).toEqual([{ type: 'moment', quand: 'maintenant', motif: 'fermee' }])
  })

  it('ni l’ouverte, ni la muette, ni la fiche sans horaires ne sont écartées', () => {
    for (const moment of [maintenant, soir, sam, dim]) {
      expect(ecart(ouverte, moment)).toEqual([])
      expect(ecart(semaine, moment)).toEqual([])
      expect(ecart(avec(undefined), moment)).toEqual([])
    }
    expect(ecart(avec([{ nature: 'accueil', sam: 'heures-non-precisees', ...src }]), maintenant)).toEqual([])
  })

  it('l’écart se dit avec le nom du moment', () => {
    const dit = (quand: Moment['quand'], accueil?: true) => libelleRaison({ type: 'moment', quand, motif: 'fermee', ...(accueil ? { accueil } : {}) })
    expect(dit('sam')).toBe('fermée samedi d’après ses horaires')
    expect(dit('dim')).toBe('fermée dimanche d’après ses horaires')
    expect(dit('soir')).toBe('fermée ce soir d’après ses horaires')
    expect(dit('maintenant')).toBe('fermée à cette heure d’après ses horaires')
    // Jugé sur l'accueil seul (S468) : l'écart nomme l'accueil, car la boutique publie peut-être des heures ce jour-là.
    expect(dit('sam', true)).toBe('accueil fermé samedi d’après ses horaires')
    expect(dit('dim', true)).toBe('accueil fermé dimanche d’après ses horaires')
    expect(dit('soir', true)).toBe('accueil fermé ce soir d’après ses horaires')
    expect(dit('maintenant', true)).toBe('accueil fermé à cette heure d’après ses horaires')
  })

  it('le moment qui vide la liste à lui seul n’est pas « vide aussi sans lui » (S436 CA5)', () => {
    const criteres = { ...base, rayonKm: 1000, moment: maintenant }
    expect(rechercher([fermeeA16h], criteres)).toHaveLength(0)
    expect(videAussiSans([fermeeA16h], criteres, 'moment')).toBe(false)
    expect(videAussiSans([fermeeA16h], { ...criteres, texte: 'zzzzqx' }, 'moment')).toBe(true)
  })

  it('un favori que seul le moment écarte n’est pas signalé hors du mode « seulement » (S436 CA6)', () => {
    const cache = { nom: 'A', raisons: [{ type: 'moment' as const, quand: 'sam' as const, motif: 'fermee' as const }] }
    expect(favorisASignaler([cache], false)).toEqual([])
    expect(favorisASignaler([cache], true)).toEqual([cache])
  })

  it('rechercher et le compte des départements suivent le moment (S70, S436 CA7)', () => {
    const autre = { ...fermee, n: 'Autre' }
    const sans = { ...tom, n: 'Sans Horaires', horaires: undefined }
    expect(rechercher([ouverte, autre, sans], { ...base, rayonKm: 1000, moment: sam }).map((r) => r.brasserie.n)).toEqual(['Tom & Co', 'Sans Horaires'])
    expect(compterParDepartement([ouverte, autre, sans], { categories: base.categories, moment: sam }).get(ouverte.d)).toBe(2)
    expect(rechercher([ouverte, { ...fermeeA16h, n: 'Autre' }], { ...base, rayonKm: 1000, moment: maintenant }).map((r) => r.brasserie.n)).toEqual(['Tom & Co'])
  })
})

describe('S487 CA4 : les autres, en trois groupes, puis par distance', () => {
  const src = { source: 'https://exemple.fr/h', verifieLe: '2026-10-16' }
  const instant = new Date('2026-10-24T14:00:00Z')
  const sam: Moment = { quand: 'sam', jour: prochainJour(instant, 'sam') }
  const modele = TOUTES.find((b) => b.n === 'Tom & Co')
  if (modele === undefined) throw new Error('Tom & Co attendue dans lignes-reelles')
  const samedi: Brasserie['horaires'] = [{ nature: 'accueil', sam: [['15:00', '22:00']], ...src }]
  // À `pas` centièmes de degré au nord de Brignais : de la plus proche à la plus lointaine.
  const a = (n: string, pas: number, plus: Partial<Brasserie>): Brasserie => ({ ...modele, n, cat: 1, lat: BRIGNAIS.lat + pas / 100, lon: BRIGNAIS.lon, horaires: undefined, ...plus })
  const fiches = [
    a('Inconnue proche', 1, {}),
    a('À confirmer proche', 2, { cat: 0, horaires: samedi }),
    a('Ouverte loin', 9, { horaires: samedi }),
    a('Muette', 4, { horaires: [{ nature: 'accueil', lun: [['10:00', '18:00']], ...src }] }),
    a('Ouverte proche', 3, { horaires: samedi }),
    a('À confirmer loin', 8, { cat: 0 }),
    a('Fermée samedi', 1, { horaires: [{ nature: 'accueil', sam: [], ...src }] }),
    a('À confirmer fermée', 1, { cat: 0, horaires: [{ nature: 'accueil', sam: [], ...src }] }),
  ]

  it('ouvertes, puis horaires inconnus, puis à confirmer ; dans chacun, de la plus proche à la plus lointaine', () => {
    const rendus = rechercher(fiches, { ...base, moment: sam })
    expect(rendus.map((r) => [r.groupe, r.brasserie.n])).toEqual([
      ['ouvertes', 'Ouverte proche'],
      ['ouvertes', 'Ouverte loin'],
      ['inconnus', 'Inconnue proche'],
      ['inconnus', 'Muette'],
      // Un « À confirmer » va dans son groupe, même si ses horaires disent ouvert.
      ['a-confirmer', 'À confirmer proche'],
      ['a-confirmer', 'À confirmer loin'],
    ])
  })

  it('sans moment : l’ordre d’avant, par la distance seule, et aucun groupe', () => {
    const rendus = rechercher(fiches, base)
    expect(rendus.map((r) => r.brasserie.n).slice(0, 3)).toEqual(expect.arrayContaining(['Inconnue proche', 'Fermée samedi', 'À confirmer fermée']))
    expect(rendus.map((r) => r.distanceKm)).toEqual([...rendus.map((r) => r.distanceKm ?? NaN)].sort((x, y) => x - y))
    expect(rendus).toHaveLength(fiches.length)
    expect(rendus.every((r) => !('groupe' in r))).toBe(true)
  })

  it('relectures S487 : le compte sait combien d’« À confirmer » annoncent ouvrir, sans les dire ouvertes', () => {
    const criteres = { ...base, moment: sam }
    expect(ouvertesAuMoment(rechercher(fiches, criteres), criteres)).toEqual({ ouvertes: 2, aConfirmer: 1 })
    // Jugé par le même juge : la vente d'un « À confirmer » compte, un « À confirmer » muet ou sans horaires non.
    const vente = a('À confirmer, vente', 5, { cat: 0, horaires: [{ nature: 'vente', sam: [['10:00', '18:00']], ...src }] })
    const muet = a('À confirmer, muet', 6, { cat: 0, horaires: [{ nature: 'accueil', lun: [['10:00', '18:00']], ...src }] })
    expect(ouvertesAuMoment(rechercher([vente, muet], criteres), criteres)).toEqual({ ouvertes: 0, aConfirmer: 1 })
    // « Boire sur place » décoche « À confirmer » : il n'y en a alors aucun à compter.
    const surPlace = { ...criteres, categories: [1, 4] as const }
    expect(ouvertesAuMoment(rechercher([vente, ...fiches], surPlace), surPlace)).toEqual({ ouvertes: 2, aConfirmer: 0 })
    // Sans moment : rien à compter.
    expect(ouvertesAuMoment(rechercher(fiches, base), base)).toEqual({ ouvertes: 0, aConfirmer: 0 })
  })

  it('les titres des groupes nomment le moment, et le jour en mots', () => {
    const soir: Moment = { quand: 'soir', soir: ceSoir(instant) }
    expect(titreDuGroupe('ouvertes', sam)).toBe('Ouvertes samedi 24 octobre')
    expect(titreDuGroupe('ouvertes', { quand: 'dim', jour: { cle: 'dim', mmjj: '11-01', annee: 2026 } })).toBe('Ouvertes dimanche 1er novembre')
    // « Ce soir » porte sa date : après minuit, il désigne le soir qui vient (Hugo).
    expect(titreDuGroupe('ouvertes', soir)).toBe('Ouvertes ce soir, samedi 24 octobre')
    expect(titreDuGroupe('ouvertes', { quand: 'soir', soir: ceSoir(new Date('2026-10-31T23:30:00Z')) })).toBe('Ouvertes ce soir, dimanche 1er novembre')
    expect(titreDuGroupe('ouvertes', { quand: 'maintenant', instant })).toBe('Ouvertes maintenant')
    expect(titreDuGroupe('inconnus', sam)).toBe('Horaires inconnus pour ce moment')
    expect(titreDuGroupe('a-confirmer', sam)).toBe('À confirmer')
  })
})

describe('S436 : le filtre et la ligne de liste disent la même chose (AGENTS.md §4ter)', () => {
  const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const avecHoraires = fiches.filter((b) => (b.horaires ?? []).length > 0)

  it('sur les fiches réelles, une semaine entière : jugée ouverte ⇔ la ligne dit « ouvert »', () => {
    expect(avecHoraires.length).toBeGreaterThan(100)
    const desaccords: string[] = []
    // Du lundi 18/01/2027, toutes les 45 minutes, sept jours : tous les
    // quarts d'heure de la journée finissent par être vus.
    for (let pas = 0; pas < 7 * 32; pas++) {
      const instant = new Date(Date.UTC(2027, 0, 18, 0, 0) + pas * 45 * 60_000)
      for (const b of avecHoraires) {
        const gardee = jugeAuMoment(b, { quand: 'maintenant', instant }) === 'ouverte'
        const ligne = etatDeLaLigne(b, instant) ?? ''
        const ditOuvert = /^(Ouvert au public|Vente ouverte) maintenant/.test(ligne)
        if (b.fermee === undefined && gardee !== ditOuvert) desaccords.push(`${b.n} ${instant.toISOString()} : « ${ligne} »`)
      }
    }
    expect(desaccords.slice(0, 5)).toEqual([])
  }, 30_000)
})

describe('S301, revue adverse', () => {
  it('un favori de la couche OSM décochée est dit, avec cette raison', () => {
    const caches = favorisCaches(TOUTES, ['Tom & Co'], base, new Set(['Tom & Co']))
    expect(caches).toEqual([{ nom: 'Tom & Co', raisons: [{ type: 'couche-osm' }] }])
  })

  it('la distance ne contredit pas le rayon à l’arrondi', () => {
    expect(libelleRaison({ type: 'distance', km: 20.4, rayonKm: 20 })).toBe('à peine plus de 20 km, le rayon choisi')
    expect(libelleRaison({ type: 'distance', km: 44.6, rayonKm: 20 })).toBe('≈ 45 km, au-delà du rayon de 20 km')
  })

  it('S350 : un favori hors du carnet le dit', () => {
    expect(libelleRaison({ type: 'hors-carnet' })).toBe('sans visite ni note')
  })

  it('hors du mode « seulement », le texte tapé et le département choisi ne sont pas signalés seuls', () => {
    const texte = { nom: 'A', raisons: [{ type: 'texte' as const }] }
    const dep = { nom: 'B', raisons: [{ type: 'departement' as const }] }
    const loin = { nom: 'C', raisons: [{ type: 'texte' as const }, { type: 'categorie' as const }] }
    const samedi = { nom: 'D', raisons: [{ type: 'moment' as const, quand: 'sam' as const, motif: 'fermee' as const }] }
    expect(favorisASignaler([texte, dep, loin, samedi], false).map((c) => c.nom)).toEqual(['C'])
    expect(favorisASignaler([texte, dep, loin], true).map((c) => c.nom)).toEqual(['A', 'B', 'C'])
  })
})

describe('S301 CA1 : les raisons qui écartent une brasserie, une seule garde', () => {
  const tom = TOUTES.find((b) => b.n === 'Tom & Co')
  if (tom === undefined) throw new Error('Tom & Co attendue dans lignes-reelles')
  it('nomme chaque filtre', () => {
    const types = (c: Partial<Criteres>) => raisonsDEcart(tom, { ...base, ...c }).map((r) => r.type)
    expect(types({})).toEqual([])
    expect(types({ rayonKm: 1 })).toEqual(['distance'])
    expect(types({ categories: TOUTES_CATEGORIES.filter((k) => k !== tom.cat) })).toEqual(['categorie'])
    expect(types({ seulement: new Set<string>() })).toEqual(['pas-favori'])
    expect(types({ exclure: new Set([tom.n]) })).toEqual(['visitee'])
    expect(types({ carnet: new Set<string>() })).toEqual(['hors-carnet'])
    expect(types({ carnet: new Set([tom.n]) })).toEqual([])
    // Le carnet se retrouve d'un geste : ni le rayon ni la fermeture ne le
    // cachent (revue adverse S350 : la case comptait ce que la liste taisait).
    expect(types({ carnet: new Set([tom.n]), rayonKm: 1 })).toEqual([])
    const fermee = { ...tom, fermee: { source: 'https://example.org/', verifieLe: '2026-10-20' } }
    expect(raisonsDEcart(fermee, base).map((r) => r.type)).toEqual(['fermee'])
    expect(raisonsDEcart(fermee, { ...base, carnet: new Set([tom.n]) })).toEqual([])
    expect(types({ texte: 'zzzzzz' })).toEqual(['texte'])
    expect(types({ departement: '01' })).toEqual(['departement'])
    const absent = TYPES_BIERE.find((x) => !tom.beers.some((b) => b.type === x.type))
    if (absent === undefined) throw new Error('un type de bière absent de Tom & Co attendu')
    expect(types({ type: absent.type })).toEqual(['type'])
  })

  it('rechercher garde une brasserie si et seulement si elle n’a aucune raison', () => {
    const variantes = [
      { ...base },
      { ...base, rayonKm: 8 },
      { ...base, texte: 'brasserie' },
      { ...base, categories: [1, 2] as const },
      { ...base, departement: '69' },
      { ...base, seulement: new Set(['Tom & Co', 'Caribrew']) },
      { ...base, exclure: new Set(['Caribrew']) },
      // S350 : le carnet se combine aux favoris (les deux) et aux visitées
      // (les notées pas encore visitées).
      { ...base, carnet: new Set(['Tom & Co', 'Caribrew']) },
      { ...base, carnet: new Set(['Tom & Co', 'Caribrew']), seulement: new Set(['Caribrew']) },
      { ...base, carnet: new Set(['Tom & Co', 'Caribrew']), exclure: new Set(['Caribrew']) },
    ]
    for (const c of variantes) {
      const gardees = new Set(rechercher(TOUTES, c).map((r) => r.brasserie.n))
      for (const b of TOUTES) expect(gardees.has(b.n), b.n).toBe(raisonsDEcart(b, c).length === 0)
    }
  })
})

describe('quand rien n’est à portée (revue globale S22)', () => {
  it('nomme la brasserie la plus proche du départ, et sa distance', () => {
    const lille = { lat: 50.633, lon: 3.059 }
    const p = plusProche(TOUTES, lille, { categories: TOUTES_CATEGORIES })
    expect(p).toBeDefined()
    const toutes = TOUTES.map((b) => Math.hypot(b.lat - lille.lat, b.lon - lille.lon))
    expect(p?.brasserie.n).toBe(TOUTES[toutes.indexOf(Math.min(...toutes))]?.n)
    expect(p?.distanceKm).toBeGreaterThan(400)
    expect(plusProche([], lille, { categories: TOUTES_CATEGORIES })).toBeUndefined()
  })

  // S303 (A6) : toutes catégories décochées, l'écran nommait « la plus
  // proche » d'une liste qui n'en garde aucune.
  it('ne nomme qu’une brasserie qui passe les filtres', () => {
    const lille = { lat: 50.633, lon: 3.059 }
    expect(plusProche(TOUTES, lille, { categories: [] })).toBeUndefined()
    const premiere = plusProche(TOUTES, lille, { categories: TOUTES_CATEGORIES })?.brasserie
    expect(premiere).toBeDefined()
    const autreCategorie = TOUTES_CATEGORIES.filter((c) => c !== premiere?.cat)
    const p = plusProche(TOUTES, lille, { categories: autreCategorie })
    expect(p?.brasserie.cat).not.toBe(premiere?.cat)
    const sansElle = plusProche(TOUTES, lille, { categories: TOUTES_CATEGORIES, exclure: new Set([premiere?.n ?? '']) })
    expect(sansElle?.brasserie.n).not.toBe(premiere?.n)
  })

  it('ne nomme pas une brasserie fermée (décision #35)', () => {
    const lille = { lat: 50.633, lon: 3.059 }
    const premiere = plusProche(TOUTES, lille, { categories: TOUTES_CATEGORIES })?.brasserie
    if (premiere === undefined) throw new Error('aucune brasserie')
    const fermee: Brasserie = { ...premiere, fermee: { source: 'https://exemple.fr/', verifieLe: '2026-10-19' } }
    const p = plusProche([fermee, ...TOUTES.filter((b) => b.n !== premiere.n)], lille, { categories: TOUTES_CATEGORIES })
    expect(p?.brasserie.n).not.toBe(premiere.n)
  })
})

describe('listeCourte (S24 : favoris cachés, liste bornée)', () => {
  it('jusqu’à cinq noms : tous', () => {
    expect(listeCourte(['A', 'B'])).toBe('A, B')
  })
  it('au-delà : les cinq premiers, et le compte du reste', () => {
    expect(listeCourte(['A', 'B', 'C', 'D', 'E', 'F', 'G'])).toBe('A, B, C, D, E et 2 autres')
    expect(listeCourte(['A', 'B', 'C', 'D', 'E', 'F'])).toBe('A, B, C, D, E et 1 autre')
  })
  it('en anglais, la fin aussi (#584)', () => {
    poserAnglais(EN)
    choisirLangue('en')
    try {
      expect(listeCourte(['A', 'B', 'C', 'D', 'E', 'F', 'G'])).toBe('A, B, C, D, E and 2 more')
      expect(listeCourte(['A', 'B', 'C', 'D', 'E', 'F'])).toBe('A, B, C, D, E and 1 more')
    } finally {
      choisirLangue('fr')
    }
  })
})

describe('parcourir par département (S27, idée vue sur biere-tourisme.fr)', () => {
  const reelles = LIGNES_REELLES as unknown as Brasserie[]
  const savoie = { ...reelles[0], n: 'En Savoie', c: 'Chambéry', d: '73', lat: 45.57, lon: 5.92 }
  const toutes = [...reelles, savoie]
  it('un département : toutes ses brasseries, à toute distance', () => {
    const r = rechercher(toutes, {
      origine: BRIGNAIS,
      rayonKm: 5,
      texte: '',
      categories: TOUTES_CATEGORIES,
      departement: '73',
    })
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((x) => x.brasserie.d === '73')).toBe(true)
    expect(r.some((x) => (x.distanceKm ?? 0) > 5)).toBe(true)
    expect(rechercherPartout({ texte: '', departement: '73' })).toBe(true)
  })

  it('le compte par département', () => {
    const c = compterParDepartement(toutes)
    expect(c.get('73')).toBe(toutes.filter((b) => b.d === '73').length)
  })
})

describe('une brasserie fermée (décision #35)', () => {
  const reelles = LIGNES_REELLES as unknown as Brasserie[]
  const fermee = { ...reelles[0], n: 'Porte Close', fermee: { source: 'https://exemple.fr', verifieLe: '2026-10-16' } }
  const criteres = { origine: BRIGNAIS, rayonKm: 100, texte: '', categories: TOUTES_CATEGORIES }

  it('sort de la liste par défaut', () => {
    expect(rechercher([fermee], { ...criteres, categories: TOUTES_CATEGORIES }).map((r) => r.brasserie.n)).toEqual([])
  })
  it('reste trouvable par son nom', () => {
    expect(rechercher([fermee], { ...criteres, categories: TOUTES_CATEGORIES, texte: 'porte close' })).toHaveLength(1)
  })
})

describe('compte par département sans les fermées (revue S27)', () => {
  it('une fermée ne compte pas', () => {
    const r = (LIGNES_REELLES as unknown as Brasserie[])[0]
    const fermee = { ...r, n: 'Close', fermee: { source: 'https://exemple.fr', verifieLe: '2026-10-16' } }
    expect(compterParDepartement([r, fermee]).get(r.d)).toBe(1)
  })
})

describe('restes de S27 (S31)', () => {
  const reelles = LIGNES_REELLES as unknown as Brasserie[]
  const ouverte = reelles[0]
  const close = { ...reelles[1], n: 'Porte Close', fermee: { source: 'https://exemple.fr', verifieLe: '2026-10-16' } }

  it('un favori fermé n’est pas « caché par les filtres » : il est fermé', () => {
    const favoris = [ouverte.n, close.n]
    const criteres = { origine: BRIGNAIS, rayonKm: 1000, texte: '', categories: TOUTES_CATEGORIES }
    expect(favorisCaches([ouverte, close], favoris, criteres)).toEqual([])
    expect(favorisFermes([ouverte, close], favoris)).toEqual(['Porte Close'])
  })

  it('les nombres des départements suivent les catégories, le type et « seulement mes favoris »', () => {
    const d = ouverte.d
    const memeDep = reelles.filter((b) => b.d === d)
    const cat = memeDep[0].cat
    expect(compterParDepartement(reelles, { categories: [cat] }).get(d)).toBe(memeDep.filter((b) => b.cat === cat).length)
    // Aucune fiche réelle n'a de bière : une brasserie d'essai en a une, pour
    // prouver qu'elle est comptée, pas seulement que les autres sont exclues
    // (revue adverse S31).
    const houblon: Brasserie = { ...ouverte, n: 'Houblon d’essai', beers: [{ type: 'ipa' }] }
    expect(compterParDepartement([...reelles, houblon], { categories: TOUTES_CATEGORIES, type: 'ipa' }).get(d)).toBe(1)
    expect(
      compterParDepartement(reelles, { categories: TOUTES_CATEGORIES, seulement: new Set([ouverte.n]) }).get(d),
    ).toBe(1)
  })
})

describe('pas encore visitées (S35)', () => {
  it('écarte les visitées, par la même garde que les autres filtres', () => {
    const reelles = LIGNES_REELLES as unknown as Brasserie[]
    const tous = rechercher(reelles, { origine: BRIGNAIS, rayonKm: 100, texte: '', categories: TOUTES_CATEGORIES })
    const visitee = tous[0].brasserie.n
    const sans = rechercher(reelles, {
      origine: BRIGNAIS,
      rayonKm: 100,
      texte: '',
      categories: TOUTES_CATEGORIES,
      exclure: new Set([visitee]),
    })
    expect(sans).toHaveLength(tous.length - 1)
    expect(sans.some((r) => r.brasserie.n === visitee)).toBe(false)
  })
})

describe('les fiches qui partagent un point (S268)', () => {
  // Au zoom maximal, la carte choisit la première fiche d'un groupe qu'elle
  // ne peut pas séparer, et dit que les autres la suivent dans la liste
  // (`Carte.tsx`). Depuis S268, les fiches au centre IGN d'une même commune
  // partagent un point : on le vérifie sur le vrai fichier.
  it('se suivent dans la liste, d’où qu’on parte', async () => {
    // Les deux parts, dans l'ordre où l'application les assemble (S294).
    const { FICHES_PREMIER_ECRAN, chargerSuite } = await import('../../src/core/donnees')
    const fiches = [...FICHES_PREMIER_ECRAN, ...(await chargerSuite())]
    for (const origine of [BRIGNAIS, { lat: 45.18, lon: 5.72 }, { lat: 46.2, lon: 5.2 }, { lat: 48.39, lon: -4.49 }]) {
      const points = rechercher(fiches, { ...base, origine, rayonKm: 1000 }).map((r) => `${String(r.brasserie.lat)},${String(r.brasserie.lon)}`)
      const vus = new Set<string>()
      points.forEach((p, i) => {
        if (vus.has(p)) expect(points[i - 1], p).toBe(p)
        vus.add(p)
      })
    }
  })
})

// S315 : un filtre n'est accusé de vider la liste que s'il en est la cause.
describe('videAussiSans', () => {
  const tous = new Set(TOUTES.map((b) => b.n))
  it('carnet vide : la liste vide le reste sans « pas encore visitées » ; le carnet n’est pas la cause', () => {
    const loin = { ...base, rayonKm: 0, exclure: new Set<string>() }
    expect(rechercher(TOUTES, loin)).toHaveLength(0)
    expect(videAussiSans(TOUTES, loin, 'exclure')).toBe(true)
  })
  it('tout est visité : sans le carnet la liste ne serait pas vide ; le carnet est la cause', () => {
    const toutVisite = { ...base, exclure: tous }
    expect(rechercher(TOUTES, toutVisite)).toHaveLength(0)
    expect(videAussiSans(TOUTES, toutVisite, 'exclure')).toBe(false)
  })
  it('le moment qui vide la liste à lui seul : ce n’est pas « vide aussi sans lui » (A11, revue adverse S315)', () => {
    // Toutes dites fermées le samedi : le moment les écarte toutes.
    const src = { source: 'https://exemple.fr/h', verifieLe: '2026-10-16' }
    const closes = TOUTES.map((b): Brasserie => ({ ...b, horaires: [{ nature: 'accueil', sam: [], ...src }] }))
    const samedi = { ...base, moment: { quand: 'sam', jour: prochainJour(new Date('2026-10-14T10:00:00Z'), 'sam') } as const }
    expect(rechercher(closes, samedi)).toHaveLength(0)
    expect(rechercher(closes, base).length).toBeGreaterThan(0)
    expect(videAussiSans(closes, samedi, 'moment')).toBe(false)
  })

  it('un critère absent ne change rien : la réponse est celle de la liste elle-même', () => {
    expect(videAussiSans(TOUTES, base, 'moment')).toBe(rechercher(TOUTES, base).length === 0)
  })
})

describe('S468 (#467) : avec « Boire sur place », l’ouverture se juge sur l’accueil seul', () => {
  const tom = TOUTES.find((b) => b.n === 'Tom & Co')
  if (tom === undefined) throw new Error('Tom & Co attendue dans lignes-reelles')
  const src = { source: 'https://exemple.fr/h', verifieLe: '2026-10-16' }
  // Samedi 24/10/2026, 16 h à Paris.
  const instant = new Date('2026-10-24T14:00:00Z')
  const maintenant: Moment = { quand: 'maintenant', instant }
  const sam: Moment = { quand: 'sam', jour: { cle: 'sam', mmjj: '10-24', annee: 2026 } }
  const dim: Moment = { quand: 'dim', jour: { cle: 'dim', mmjj: '10-25', annee: 2026 } }
  const avec = (horaires: Brasserie['horaires']): Brasserie => ({ ...tom, cat: 1, horaires })
  const boutiqueSeule = avec([
    { nature: 'accueil', ven: [['17:00', '23:00']], ...src },
    { nature: 'vente', sam: [['10:00', '18:00']], ...src },
  ])
  const accueilFerme = avec([
    { nature: 'accueil', sam: [['18:00', '22:00']], dim: [], ...src },
    { nature: 'vente', sam: [['10:00', '18:00']], dim: [['10:00', '13:00']], ...src },
  ])
  const bar = avec([{ nature: 'accueil', sam: [['15:00', '22:00']], ...src }])
  const surPlace = [1, 4] as const
  const groupe = (b: Brasserie, moment: Moment, categories: readonly (0 | 1 | 2 | 3 | 4)[]) => rechercher([b], { ...base, rayonKm: 1000, categories, moment })[0]?.groupe

  it('CA2 : samedi, la boutique ouverte ne suffit plus', () => {
    expect(jugeAuMoment(boutiqueSeule, sam, surPlace)).toBe('muette')
    expect(jugeAuMoment(bar, sam, surPlace)).toBe('ouverte')
    // Une seule des deux cases où l'on boit : même règle.
    expect(jugeAuMoment(boutiqueSeule, sam, [1])).toBe('muette')
    // Dans la liste : gardée, mais pas parmi les ouvertes (S487).
    expect(groupe(boutiqueSeule, sam, surPlace)).toBe('inconnus')
    expect(groupe(bar, sam, surPlace)).toBe('ouvertes')
  })

  it('CA3 : maintenant, la boutique ouverte ne suffit plus', () => {
    expect(raisonsDEcart(accueilFerme, { ...base, categories: surPlace, moment: maintenant })).toEqual([{ type: 'moment', quand: 'maintenant', motif: 'fermee', accueil: true }])
    expect(jugeAuMoment(boutiqueSeule, maintenant, surPlace)).toBe('muette')
    expect(raisonsDEcart(boutiqueSeule, { ...base, categories: surPlace, moment: maintenant })).toEqual([])
    expect(raisonsDEcart(bar, { ...base, categories: surPlace, moment: maintenant })).toEqual([])
    // Dimanche, l'accueil est dit fermé : la boutique ouverte ne la garde pas.
    expect(raisonsDEcart(accueilFerme, { ...base, categories: surPlace, moment: dim })).toEqual([{ type: 'moment', quand: 'dim', motif: 'fermee', accueil: true }])
  })

  it('CA4 : avec une case d’achat cochée, l’accueil ou la vente, comme avant', () => {
    for (const categories of [[1, 4, 2], [0, 1, 2, 3, 4], [1, 2]] as const) {
      expect(jugeAuMoment(boutiqueSeule, sam, categories)).toBe('ouverte')
      expect(jugeAuMoment(accueilFerme, maintenant, categories)).toBe('ouverte')
      expect(jugeAuMoment(accueilFerme, dim, categories)).toBe('ouverte')
      expect(raisonsDEcart(accueilFerme, { ...base, categories, moment: dim })).toEqual([])
    }
  })

  it('CA5 : La Rochoise, le cas de l’issue, sur les données réelles', () => {
    const fichier = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
    const rochoise = fichier.find((b) => b.n === 'Brasserie La Rochoise')
    if (rochoise === undefined) throw new Error('La Rochoise attendue dans data/')
    const ici = { ...base, origine: { lat: rochoise.lat, lon: rochoise.lon } }
    expect(jugeAuMoment(rochoise, sam, surPlace)).toBe('muette')
    expect(jugeAuMoment(rochoise, sam, [0, 1, 2, 3, 4])).toBe('ouverte')
    // S487 : elle reste dans la liste, sous « Horaires inconnus », pas parmi les ouvertes.
    expect(rechercher([rochoise], { ...ici, categories: surPlace, moment: sam }).map((r) => r.groupe)).toEqual(['inconnus'])
    expect(rechercher([rochoise], { ...ici, categories: [0, 1, 2, 3, 4], moment: sam }).map((r) => r.groupe)).toEqual(['ouvertes'])
  })

  it('CA6 : la vente seule ne dit rien de l’accueil', () => {
    const venteSeule = avec([{ nature: 'vente', sam: [['10:00', '18:00']], dim: [], ...src }])
    expect(jugeAuMoment(venteSeule, sam)).toBe('ouverte')
    expect(jugeAuMoment(venteSeule, sam, surPlace)).toBe('muette')
    expect(jugeAuMoment(venteSeule, dim)).toBe('fermee')
    expect(jugeAuMoment(venteSeule, dim, surPlace)).toBe('muette')
    expect(jugeAuMoment(venteSeule, maintenant)).toBe('ouverte')
    expect(jugeAuMoment(venteSeule, maintenant, surPlace)).toBe('muette')
  })

  it('CA7 : l’écart nomme l’accueil ; une fiche sans horaires n’est pas écartée', () => {
    expect(libelleRaison({ type: 'moment', quand: 'sam', motif: 'fermee', accueil: true })).toBe('accueil fermé samedi d’après ses horaires')
    expect(libelleRaison({ type: 'moment', quand: 'maintenant', motif: 'fermee', accueil: true })).toBe('accueil fermé à cette heure d’après ses horaires')
    expect(raisonsDEcart(avec(undefined), { ...base, categories: surPlace, moment: sam })).toEqual([])
  })
})

// S481 (#501) : dans un département, « Vannes » ne trouve rien ; ce sont les mots tapés, pas les filtres.
describe('videParLeTexte', () => {
  // Le département de la première fiche de l'échantillon : il a des brasseries.
  const uneFiche = TOUTES[0]
  const dep = { ...base, departement: uneFiche.d }
  it('aucune brasserie du département ne répond aux mots : le texte est la cause', () => {
    const cherche = { ...dep, texte: 'zzzzqx' }
    expect(rechercher(TOUTES, dep).length).toBeGreaterThan(0)
    expect(rechercher(TOUTES, cherche)).toHaveLength(0)
    expect(videParLeTexte(TOUTES, cherche)).toBe(true)
  })
  it('sans texte, ou avec des espaces seuls, même liste vidée par les filtres : jamais la cause', () => {
    expect(videParLeTexte(TOUTES, { ...dep, categories: [] })).toBe(false)
    expect(videParLeTexte(TOUTES, { ...dep, categories: [], texte: '   ' })).toBe(false)
  })
  it('une brasserie nommée, cachée par une case décochée : ce sont les filtres, pas le texte (revue adverse)', () => {
    const cachee = { ...dep, texte: uneFiche.n, categories: TOUTES_CATEGORIES.filter((c) => c !== uneFiche.cat) }
    expect(rechercher(TOUTES, { ...dep, texte: uneFiche.n }).map((r) => r.brasserie.n)).toContain(uneFiche.n)
    expect(rechercher(TOUTES, cachee)).toHaveLength(0)
    expect(videParLeTexte(TOUTES, cachee)).toBe(false)
  })
  it('un texte qui trouve : rien à accuser', () => {
    expect(videParLeTexte(TOUTES, { ...dep, texte: uneFiche.n })).toBe(false)
  })
  it('les mots ne trouvent rien ET aucune catégorie : le texte reste la cause dite', () => {
    expect(videParLeTexte(TOUTES, { ...dep, categories: [], texte: 'zzzzqx' })).toBe(true)
  })
  it('un département sans aucune fiche : rien à dire du texte', () => {
    expect(videParLeTexte(TOUTES, { ...base, departement: 'ZZ', texte: 'zzzzqx' })).toBe(false)
  })
})

describe('S488 : sans départ choisi', () => {
  const sans = { ...base, origine: undefined, rayonKm: 5 }

  it('CA1 : « sans départ ni rien de cherché » se dit par une seule fonction', () => {
    expect(sansDepartNiRecherche(sans)).toBe(true)
    // Une ponctuation seule ne cherche rien (revue globale S22).
    expect(sansDepartNiRecherche({ ...sans, texte: ' - ' })).toBe(true)
    expect(sansDepartNiRecherche({ ...sans, texte: 'ninkasi' })).toBe(false)
    expect(sansDepartNiRecherche({ ...sans, departement: '69' })).toBe(false)
    expect(sansDepartNiRecherche({ ...sans, seulement: new Set<string>() })).toBe(false)
    expect(sansDepartNiRecherche({ ...sans, carnet: new Set<string>() })).toBe(false)
    expect(sansDepartNiRecherche(base)).toBe(false)
  })

  it('CA2 : sans départ ni rien de cherché, la recherche ne rend rien', () => {
    expect(rechercher(TOUTES, sans)).toEqual([])
  })

  it('CA2 : un département sans départ : par nom, sans distance, sans rayon', () => {
    const dep = TOUTES[0]?.d ?? ''
    const r = rechercher(TOUTES, { ...sans, departement: dep })
    const attendus = fichesEnActivite(TOUTES)
      .filter((b) => b.d === dep)
      .map((b) => b.n)
      .sort((a, b) => a.localeCompare(b, 'fr'))
    expect(attendus.length).toBeGreaterThan(1)
    expect(r.map((x) => x.brasserie.n)).toEqual(attendus)
    expect(r.every((x) => x.distanceKm === undefined)).toBe(true)
    // L'ordre par nom n'est pas celui des distances : sinon ce test ne prouverait rien (§1).
    const parDistance = rechercher(TOUTES, { ...base, departement: dep }).map((x) => x.brasserie.n)
    expect(parDistance).not.toEqual(attendus)
  })

  it('CA2 : les favoris seuls, sans départ, viennent tous, à toute distance', () => {
    const noms = new Set(fichesEnActivite(TOUTES).map((b) => b.n))
    expect(rechercher(TOUTES, { ...sans, seulement: noms })).toHaveLength(noms.size)
  })

  it('CA2 : sans départ, aucune raison d’écart ne parle de distance', () => {
    for (const b of TOUTES) expect(raisonsDEcart(b, sans).map((r) => r.type)).not.toContain('distance')
  })

  it('CA2 : avec un moment, par nom dans chaque groupe', () => {
    const moment: Moment = { quand: 'sam', jour: { cle: 'sam', mmjj: '10-24', annee: 2026 } }
    const r = rechercher(TOUTES, { ...sans, departement: TOUTES[0]?.d ?? '', moment })
    const rangs = r.map((x) => x.groupe)
    for (const g of new Set(rangs)) {
      const noms = r.filter((x) => x.groupe === g).map((x) => x.brasserie.n)
      expect(noms).toEqual([...noms].sort((a, b) => a.localeCompare(b, 'fr')))
    }
  })
})

describe('une commune et son département (S773, #578)', () => {
  const vraies = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const trouver = (texte: string) =>
    rechercher(vraies, { origine: undefined, rayonKm: 30, texte, categories: ORDRE_CATEGORIES }).map((r) => r.brasserie)

  it.each([
    ['st etienne 42', 'Saint-Étienne', '42'],
    ['Saint-Étienne (42)', 'Saint-Étienne', '42'],
    ['42 saint etienne', 'Saint-Étienne', '42'],
    ['lille 59', 'Lille', '59'],
    ['Lyon 69003', 'Lyon', '69'],
    ['69003 Lyon', 'Lyon', '69'],
  ])('« %s »', (texte, commune, dep) => {
    const trouvees = trouver(texte)
    // Toutes celles de la commune, et aucune d'un autre département.
    expect(trouvees.map((b) => b.n)).toEqual(expect.arrayContaining(vraies.filter((b) => b.c === commune && b.d === dep && b.fermee === undefined).map((b) => b.n)))
    expect(new Set(trouvees.map((b) => b.d))).toEqual(new Set([dep]))
  })

  it('le mot du métier devant ne réduit pas la commune (Marie)', () => {
    const noms = (texte: string) => trouver(texte).map((b) => b.n)
    for (const texte of ['brasserie st etienne 42', 'brasseries saint etienne 42', 'les brasseries de saint etienne 42']) expect(noms(texte), texte).toEqual(noms('st etienne 42'))
    for (const texte of ['brasseries à Lyon 69', 'à Lyon 69003', 'breweries in Lyon 69']) expect(noms(texte), texte).toEqual(noms('lyon 69'))
    // « Près de » n'est pas « à » : la liste reste vide, et « Partir de Lyon » se propose.
    expect(noms('près de lyon 69')).toEqual([])
  })

  it('« brasseries Lyon », sans numéro : toute la commune, arrondissements compris (S802, #595)', () => {
    const lyon = vraies.filter((b) => /^Lyon\b/.test(b.c) && b.fermee === undefined).map((b) => b.n)
    expect(lyon.length).toBeGreaterThan(3)
    for (const texte of ['brasseries Lyon', 'brasserie Lyon', 'brasserie de Lyon', 'les brasseries de Lyon', 'Lyon brasseries', 'breweries in Lyon']) {
      expect(trouver(texte).map((b) => b.n), texte).toEqual(expect.arrayContaining(lyon))
    }
    const stEtienne = vraies.filter((b) => b.c === 'Saint-Étienne' && b.fermee === undefined).map((b) => b.n)
    expect(trouver('brasseries st etienne').map((b) => b.n)).toEqual(expect.arrayContaining(stEtienne))
    expect(trouver('brasseries La Ravoire').some((b) => b.c === 'La Ravoire')).toBe(true)
  })

  it('le reste doit commencer le nom de la commune : « Brasserie de la Loire » ne ramène pas les « -sur-Loire »', () => {
    const aLaLettre = (b: Brasserie, mots: string[]) => mots.every((m) => normaliser(`${b.n} ${b.c}`).includes(m))
    for (const texte of ['Brasserie de la Loire', 'Brasserie Loire', 'brasserie', 'brasserie près de Lyon']) {
      expect(trouver(texte).filter((b) => !aLaLettre(b, normaliser(texte).split(' '))).map((b) => `${b.n}, ${b.c}`), texte).toEqual([])
    }
  })

  it('S809 (#642) : au singulier comme au pluriel, la même liste ; une commune « -sur-Lyon » n’est pas Lyon', () => {
    const noms = (texte: string) => trouver(texte).map((b) => b.n)
    expect(noms('brasserie Lyon')).toEqual(noms('brasseries Lyon'))
    expect(trouver('brasserie Chazelles sur Lyon').some((b) => b.c === 'Chazelles-sur-Lyon')).toBe(true)
    const oleron = trouver('brasserie Oléron')
    expect(oleron.some((b) => /-d'Oléron$/.test(b.c))).toBe(true)
  })

  it('S809 (#642) : l’article fait partie du nom de la commune', () => {
    expect(trouver('Brasserie de la Villette').map((b) => b.n)).toEqual(['Brasserie de la Villette'])
    const leMans = vraies.filter((b) => b.c === 'Le Mans' && b.fermee === undefined).map((b) => b.n)
    expect(leMans.length).toBeGreaterThan(0)
    for (const texte of ['brasseries du Mans', 'Le Mans brasseries', 'Le Mans bière']) expect(trouver(texte).map((b) => b.n), texte).toEqual(expect.arrayContaining(leMans))
    expect(trouver('les brasseries Lyon')).toEqual(trouver('brasseries Lyon'))
    for (const texte of ['brasserie de la Divatte', 'brasseries de la Divatte']) expect(trouver(texte).map((b) => b.n), texte).toContain('Brasserie de la Divatte')
  })

  it('un nombre du nom compte toujours', () => {
    expect(trouver('vol 56').map((b) => b.n)).toEqual(['Microbrasserie VOL 56'])
    expect(trouver('page 24').map((b) => b.n)).toEqual(['Brasserie Saint-Germain (Page 24)'])
    expect(trouver('1989 saint etienne').map((b) => b.n)).toEqual(['1989 Brewing'])
  })

  it('sans commune tapée, il reste un mot : « brasserie 42 » n’en montre pas une partie', () => {
    for (const texte of ['42', 'brasserie 42', 'la 42', '69003', 'saint etienne 69']) expect(trouver(texte).filter((b) => !b.n.includes(texte.split(' ').at(-1) ?? '')), texte).toEqual([])
  })
})
