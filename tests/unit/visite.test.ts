import { describe, expect, it } from 'vitest'
import { ajoutSchema, appliquerLot, lireLot } from '../../src/core/curation'
import { dateDesDonnees, exportCsv, ficheOuverte } from '../../src/core/donnees-ouvertes'
import { filtresActifs, filtresTus, type EtatFiltres } from '../../src/core/filtres'
import { pageDeBrasserie } from '../../src/core/pages'
import { favorisCaches, libelleRaison, rechercher } from '../../src/core/recherche'
import { brasserieSchema, type Brasserie } from '../../src/core/schema'
import { phraseVisitesConnues, seVisite } from '../../src/core/visite'
import { defautsDeVisite, lireVisite } from '../../src/core/visite-regles'

const SOURCE = 'https://www.exemple.fr/visites'
const VISITE = { possible: 'sur-reservation', extrait: 'Visites de la brasserie sur rendez-vous', source: SOURCE, verifieLe: '2026-12-30' } as const
const FICHE = {
  id: '69-lyon-essai', n: 'Essai', c: 'Lyon', d: '69', lat: 45.76, lon: 4.83, cat: 2, conf: 'solide', note: 'Boutique.',
  addr: '1 rue de l’Essai, 69001 Lyon', src: 'https://exemple.fr/', coordPrecision: 'address', beers: [], verifieLe: '2026-10-18',
} as Brasserie
const valide = (b: object) => brasserieSchema.safeParse(b).success

describe('S415 CA1 : le champ `visite`', () => {
  it('accepte les mots d’une page, avec son adresse et le jour', () => {
    expect(valide({ ...FICHE, visite: VISITE })).toBe(true)
    // La règle du 21/10 admet un office de tourisme : pas besoin du site de la brasserie.
    expect(valide({ ...FICHE, visite: { ...VISITE, source: 'https://office.exemple.org/essai' } })).toBe(true)
  })

  it('refuse un bloc incomplet ou d’une autre valeur', () => {
    for (const cle of ['possible', 'extrait', 'source', 'verifieLe']) {
      expect(valide({ ...FICHE, visite: Object.fromEntries(Object.entries(VISITE).filter(([k]) => k !== cle)) }), cle).toBe(false)
    }
    expect(valide({ ...FICHE, visite: { ...VISITE, possible: 'peut-être' } })).toBe(false)
    expect(valide({ ...FICHE, visite: { ...VISITE, heures: '15 h' } })).toBe(false)
    expect(valide({ ...FICHE, visite: { ...VISITE, source: 'javascript:alert(1)' } })).toBe(false)
  })
})

describe('S415 CA2 : l’extrait porte ce que le champ affirme', () => {
  const defauts = (possible: 'oui' | 'sur-reservation' | 'non', extrait: string) => defautsDeVisite({ possible, extrait }).length

  it.each([
    ['oui', 'Visite gratuite : samedi à 15 h'],
    ['oui', 'Visite libre, sans réservation'],
    ['sur-reservation', 'Visites toute l’année sur RDV'],
    ['sur-reservation', 'Réservez votre visite'],
    ['sur-reservation', 'Visites sur demande'],
    ['non', 'la brasserie ne se visite pas pour le moment'],
    ['non', 'Nous ne faisons pas de visite'],
  ] as const)('%s : « %s »', (possible, extrait) => {
    expect(defauts(possible, extrait)).toBe(0)
    for (const autre of ['oui', 'sur-reservation', 'non'] as const) if (autre !== possible) expect(defauts(autre, extrait), autre).toBeGreaterThan(0)
  })

  // Revue adverse du 30/12 : `non` ne s'accorde qu'à une négation qui porte sur la visite.
  it.each([
    ['sur-reservation', 'La brasserie ne se visite que sur rendez-vous'],
    ['sur-reservation', 'Nous ne proposons des visites que sur réservation'],
    ['sur-reservation', 'Visite sur rendez-vous, pas le dimanche'],
    ['sur-reservation', 'Pas de visite sans rendez-vous'],
    ['sur-reservation', 'La brasserie ne se visite pas sans réservation'],
    ['sur-reservation', 'N’oubliez pas de réserver votre visite'],
    ['sur-reservation', 'VISITES SUR RESERVATION'],
    ['sur-reservation', 'Visites pour les particuliers et les groupes sur rendez-vous'],
    ['sur-reservation', 'Nous brassons le week-end. Des visites sont organisées sur RDV à ces moments-là.'],
    ['oui', 'La brasserie ne se visite que le samedi'],
    ['oui', 'Visites sans rendez-vous le samedi'],
    ['oui', 'Visite gratuite, n’hésitez pas à venir'],
    ['oui', 'Visites non guidées le samedi'],
    ['oui', 'Visite le samedi, réservation non obligatoire'],
    ['oui', 'Visite de la ferme-brasserie le samedi'],
    ['non', 'Pas de visite'],
    ['non', 'Aucune visite n’est possible'],
    ['non', 'La brasserie ne propose pas de visite.'],
    ['non', 'Nous ne proposons cependant pas de visites.'],
    ['non', 'Il n’y a pas de visite de la brasserie'],
    ['non', 'Les visites ne sont pas possibles actuellement'],
    ['non', 'La brasserie n’est pas ouverte à la visite'],
    ['non', 'Pas de visite pour les particuliers'],
    ['non', 'Non, la brasserie ne se visite pas pour le moment, il s’agit uniquement d’un site de production.'],
    ['non', 'Nous ne faisons pas de visite mais nous avons un bar avec nos bières'],
    ['sur-reservation', 'N’hésitez pas à réserver votre visite'],
    ['oui', 'Visites avec ou sans rendez-vous'],
  ] as const)('%s, et lui seul : « %s »', (possible, extrait) => {
    expect(lireVisite(extrait)).toBe(possible)
    for (const p of ['oui', 'sur-reservation', 'non'] as const) expect(defauts(p, extrait) === 0, p).toBe(p === possible)
  })

  it.each([
    'Venez nous rendre visite',
    'Rendez-nous visite le samedi',
    'Merci de votre visite',
    'Visitez notre boutique',
    'Visite virtuelle de la brasserie',
    'Visites fermées pour travaux',
    'Site fermé aux visites',
    'Visites suspendues',
    'Visite sur rendez-vous suspendue.',
    'Visites annulées',
    'Visites bientôt possibles',
    'Visites pour les groupes sur rendez-vous',
    'Visite sur réservation par groupe de 10 personnes minimum.',
    'Visites sur rendez-vous à partir de 8 personnes',
    'Visites réservées aux professionnels',
    'Aucune visite sur rendez-vous.',
    'Pas de visite le dimanche',
    'La brasserie ne se visite pas en août',
    'Pas de visite guidée',
    'Pas de visite, sauf le samedi',
    'La brasserie ne se visite que lors des portes ouvertes',
    'Le tarif ne comprend pas la visite',
    'Visite le samedi, réservation conseillée',
    'Visites sans rendez-vous le samedi, sur réservation en semaine',
    'Visite le samedi. Vente sur rendez-vous.',
    'Visite le samedi, réservation de tireuses',
    // S814 (#654).
    'Les visites sont stoppées',
    'Visite de la brasserie une fois par an',
    'Visite de la brasserie lors de la Fête de la bière',
    'La brasserie ouvrira ses visites en 2027',
    'Visites pour les abonnés',
    'Visite deux fois par an',
    'Une visite par an',
    'Visites 1 fois par an',
    'Visite le samedi lors de notre fête annuelle',
    'Visite le samedi et lors de vos événements',
    'Visite lors de nos fêtes',
    'Visites à partir de 2027',
    'Visites proposées aux membres sur rendez-vous',
  ])('aucune des trois : « %s »', (extrait) => {
    for (const p of ['oui', 'sur-reservation', 'non'] as const) expect(defauts(p, extrait), p).toBeGreaterThan(0)
  })

  // S814, revue adverse : des mots proches qui ne restreignent pas la visite.
  it.each([
    'Visite le samedi. Lors de la visite, vous goûtez nos bières',
    'Un des membres de l’équipe vous fait visiter la brasserie',
    'Les membres de notre équipe vous font visiter la brasserie le samedi',
    'Devenez membres du club ! Visite de la brasserie le samedi',
  ])('reste « oui » : « %s »', (extrait) => {
    expect(lireVisite(extrait)).toBe('oui')
  })

  it('refuse un extrait qui ne parle pas de visite', () => {
    expect(defauts('oui', 'Dégustation le samedi')).toBeGreaterThan(0)
    expect(defauts('oui', 'Boutique ouverte aux visiteurs')).toBeGreaterThan(0)
    expect(defauts('sur-reservation', 'Atelier sur réservation')).toBeGreaterThan(0)
  })

  it('le schéma s’en sert, donc le build', () => {
    expect(valide({ ...FICHE, visite: { ...VISITE, possible: 'oui' } })).toBe(false)
  })
})

const lot = (visite: object) => lireLot({ lot: 'essai', propositions: [{ n: 'Essai', changements: { visite }, verifieLe: '2026-12-30', sources: [SOURCE], extrait: VISITE.extrait }] }, '2026-12-30')

describe('S415 CA3 : une visite ne change pas la catégorie', () => {
  it('se pose dans les cinq catégories', () => {
    for (const cat of [0, 1, 2, 3, 4]) expect(valide({ ...FICHE, cat, conf: cat === 0 ? '' : 'solide', visite: VISITE }), String(cat)).toBe(true)
  })

  it('un lot n’ajoute que le champ', () => {
    const l = lot(VISITE)
    if (!l.ok) throw new Error(l.erreurs.join())
    const r = appliquerLot([FICHE], l.lot, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join())
    expect(r.brasseries[0]).toEqual({ ...FICHE, visite: VISITE })
  })
})

describe('S415 CA4 : par un lot', () => {
  it('sa source est une des pages lues, sa date celle de la lecture', () => {
    expect(lot(VISITE).ok).toBe(true)
    expect(lot({ ...VISITE, source: 'https://exemple.fr/autre' }).ok).toBe(false)
    expect(lot({ ...VISITE, verifieLe: '2026-12-01' }).ok).toBe(false)
  })

  it('de même pour une fiche nouvelle', () => {
    const nue: Partial<Brasserie> = { ...FICHE }
    delete nue.id
    delete nue.verifieLe
    const ajout = (visite: object) => ajoutSchema.safeParse({ fiche: { ...nue, visite }, verifieLe: '2026-12-30', sources: ['https://exemple.fr/', SOURCE], extrait: 'Boutique' }).success
    expect(ajout(VISITE)).toBe(true)
    expect(ajout({ ...VISITE, verifieLe: '2026-12-01' })).toBe(false)
  })
})

const avec = (possible: 'oui' | 'sur-reservation' | 'non', n: string): Brasserie => ({ ...FICHE, n, visite: { ...VISITE, possible } })

describe('S415 CA6 : le filtre', () => {
  const fiches = [avec('oui', 'Oui'), avec('sur-reservation', 'Réservation'), avec('non', 'Non'), { ...FICHE, n: 'Inconnue' }]
  const criteres = { origine: FICHE, rayonKm: 30, texte: '', categories: [0, 1, 2, 3, 4] } as const

  it('garde celles qui se visitent, réservation comprise, et elles seules', () => {
    expect(rechercher(fiches, criteres)).toHaveLength(4)
    expect(rechercher(fiches, { ...criteres, seVisite: true }).map((r) => r.brasserie.n).sort()).toEqual(['Oui', 'Réservation'])
    expect(fiches.map(seVisite)).toEqual([true, true, false, false])
  })

  it('une fiche qui ne se visite pas l’est par ce que dit sa page, une fiche sans le champ faute d’information', () => {
    const raisons = favorisCaches(fiches, ['Non', 'Inconnue'], { ...criteres, seVisite: true }, new Set()).map((c) => [c.nom, ...c.raisons.map(libelleRaison)])
    expect(raisons).toEqual([['Non', 'ne se visite pas'], ['Inconnue', 'visite pas encore renseignée']])
  })

  it('dit qu’il lui manque l’information, pas que personne ne sait', () => {
    expect(phraseVisitesConnues(22, 991)).toBe('Visite renseignée sur 22 des 991 fiches vérifiées. Pour les autres, ce filtre n’a pas encore l’information et les cache ; leur fiche peut en parler.')
  })

  it('se nomme dans le résumé, et près du compte qui ne le dit pas', () => {
    const etat: EtatFiltres = { categories: [0, 1, 2, 3, 4], favorisSeulement: false, sansOsm: false, seVisite: true }
    expect(filtresActifs(etat)).toEqual(['seulement les brasseries qui se visitent'])
    expect(filtresTus(etat, false)).toEqual(['seulement les brasseries qui se visitent'])
    expect(filtresActifs({ ...etat, seVisite: false })).toEqual([])
  })
})

describe('S415 CA5, CA8 : hors de l’application', () => {
  const b = { ...FICHE, visite: { ...VISITE, extrait: 'Visites sur rendez-vous au 06 12 34 56 78' } }
  it('les données ouvertes, sans numéro', () => {
    expect(ficheOuverte(b).visite).toEqual({ possible: 'sur-reservation', extrait: 'Visites sur rendez-vous au [numéro : voir la fiche]', source: SOURCE, verifie_le: '2026-12-30' })
    expect(ficheOuverte(FICHE).visite).toBeNull()
    expect(exportCsv([b]).trimEnd()).toMatch(/,sur-reservation,Visites sur rendez-vous au \[numéro : voir la fiche\],https:\/\/www\.exemple\.fr\/visites,2026-12-30,,$/)
    expect(dateDesDonnees([b])).toBe('2026-12-30')
  })

  it('la page de la brasserie, sauf fermée', () => {
    const page = pageDeBrasserie(b, '69-lyon-essai')
    expect(page).toContain('<h2>Visite de la brasserie</h2>')
    expect(page).toContain('<p>La brasserie se visite, sur réservation.</p><p>« Visites sur rendez-vous au 06 12 34 56 78 »</p>')
    expect(pageDeBrasserie(avec('non', 'Non'), 'x')).toContain('La brasserie ne se visite pas.')
    expect(pageDeBrasserie(FICHE, '69-lyon-essai')).not.toContain('Visite de la brasserie')
    expect(pageDeBrasserie({ ...b, fermee: { source: SOURCE, verifieLe: '2026-12-30' } }, 'x')).not.toContain('Visite de la brasserie')
  })
})
