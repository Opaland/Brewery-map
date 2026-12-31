import { describe, expect, it } from 'vitest'
import { blocDuJour, grillesAMontrer, ceSoir, etatAuMoment, formaterCreneaux, JOURS, ouvertLe, ouvertLeSoir, prochainJour, ouvertMaintenant, etatPourLaListe, etatDeLaLigne, natureEnTete, phraseEtatInconnu, phraseFerme, phraseInconnu, phraseProchaine, prochaineOuverture, type Horaires } from '../../src/core/horaires'
import { validerBrasseries, type Brasserie } from '../../src/core/schema'
import { choisirLangue } from '../../src/i18n'
import brutes from '../../data/breweries.json'
import { LIGNES_REELLES } from './lignes-reelles'

const valide = LIGNES_REELLES[0]
const erreurs = (l: unknown) => {
  const v = validerBrasseries([l])
  return v.ok ? [] : v.erreurs
}
const accueil = {
  nature: 'accueil',
  jeu: [['18:00', '21:30']],
  ven: [['18:00', '21:30']],
  sam: [['15:00', '22:00']],
  dim: [],
  source: 'https://www.montsdulyonnaistourisme.fr/x',
  verifieLe: '2026-10-15',
}
const avec = (blocs: unknown[]) => ({ ...valide, horaires: blocs })
type H = NonNullable<Brasserie['horaires']>

describe('le schéma des horaires', () => {
  it('accepte des blocs sourcés et datés, vente et accueil séparés (Caribrew)', () => {
    const vente = { ...accueil, nature: 'vente', lun: [['08:00', '18:00']], sam: undefined }
    expect(erreurs(avec([accueil, vente]))).toEqual([])
  })

  it('accepte un créneau qui passe minuit (Platypus « 17h-1h »)', () => {
    expect(erreurs(avec([{ ...accueil, sam: [['17:00', '01:00']] }]))).toEqual([])
    expect(erreurs(avec([{ ...accueil, sam: [['17:00', '00:00']] }]))).toEqual([])
  })

  it('accepte un jour ouvert sans heures connues (« mar-sam »)', () => {
    expect(erreurs(avec([{ ...accueil, mar: 'heures-non-precisees' }]))).toEqual([])
  })

  it('refuse une heure mal écrite, un créneau nul, des créneaux qui se chevauchent', () => {
    expect(erreurs(avec([{ ...accueil, sam: [['15h', '22h']] }]))).not.toEqual([])
    expect(erreurs(avec([{ ...accueil, sam: [['25:00', '26:00']] }]))).not.toEqual([])
    expect(erreurs(avec([{ ...accueil, sam: [['15:00', '15:00']] }]))).not.toEqual([])
    expect(
      erreurs(avec([{ ...accueil, sam: [['10:00', '14:00'], ['12:00', '16:00']] }])),
    ).not.toEqual([])
    expect(
      erreurs(avec([{ ...accueil, sam: [['15:00', '19:00'], ['09:00', '12:00']] }])),
    ).not.toEqual([])
  })

  it('refuse deux blocs de même nature, et une liste vide', () => {
    expect(erreurs(avec([accueil, accueil]))).not.toEqual([])
    expect(erreurs(avec([]))).not.toEqual([])
  })

  it('exige une source et une date', () => {
    const sansSource: Partial<typeof accueil> = { ...accueil }
    Reflect.deleteProperty(sansSource, 'source')
    expect(erreurs(avec([sansSource]))).not.toEqual([])
  })
})

describe('ouvertLe', () => {
  const h = [accueil] as unknown as H
  const sam = { cle: 'sam', mmjj: '10-24', annee: 2026 } as const
  const dim = { cle: 'dim', mmjj: '10-25', annee: 2026 } as const
  const lun = { cle: 'lun', mmjj: '10-19', annee: 2026 } as const
  it('oui, non, ou inconnu — jamais deviné', () => {
    expect(ouvertLe(h, sam)).toBe('oui')
    expect(ouvertLe(h, dim)).toBe('non')
    expect(ouvertLe(h, lun)).toBe('inconnu')
    expect(ouvertLe(undefined, sam)).toBe('inconnu')
  })

  it('distingue l’accueil de la vente', () => {
    const vente = [{ ...accueil, nature: 'vente' }] as unknown as H
    expect(ouvertLe(vente, sam)).toBe('inconnu')
    expect(ouvertLe(vente, sam, 'vente')).toBe('oui')
  })

  it('« sous réserve » quand une remarque accompagne les horaires', () => {
    const saison = [{ ...accueil, remarque: 'Fermée d’octobre à mai.' }] as unknown as H
    expect(ouvertLe(saison, sam)).toBe('sous-reserve')
    expect(ouvertLe(saison, dim)).toBe('non')
  })

  it('S70 CA1 : lit le bloc de la saison du jour ; hors de toute période, inconnu', () => {
    const ete = [{ ...accueil, periode: { du: '07-01', au: '08-31' } }] as unknown as H
    expect(ouvertLe(ete, { cle: 'sam', mmjj: '07-04', annee: 2026 })).toBe('oui')
    expect(ouvertLe(ete, sam)).toBe('inconnu')
    const hiver = { ...accueil, sam: [], periode: { du: '10-01', au: '03-31' } }
    const deux = [hiver, { ...accueil, periode: { du: '04-01', au: '09-30' } }] as unknown as H
    expect(ouvertLe(deux, sam)).toBe('non')
    expect(ouvertLe(deux, { cle: 'sam', mmjj: '07-04', annee: 2026 })).toBe('oui')
  })
})

// Les cas de S70 (« le prochain week-end »), gardés pour `prochainJour` (S487).
describe('S70 CA2, S487 : le prochain samedi et le prochain dimanche, à Paris', () => {
  const lesDeux = (iso: string) => [prochainJour(new Date(iso), 'sam'), prochainJour(new Date(iso), 'dim')]
  it('un lundi : le samedi et le dimanche à venir', () => {
    expect(lesDeux('2026-10-19T10:00:00Z')).toEqual([
      { cle: 'sam', mmjj: '10-24', annee: 2026 },
      { cle: 'dim', mmjj: '10-25', annee: 2026 },
    ])
  })
  it('un samedi : ce samedi et le lendemain ; un dimanche : ce dimanche, et le samedi d’après', () => {
    expect(lesDeux('2026-10-24T10:00:00Z').map((j) => j.mmjj)).toEqual(['10-24', '10-25'])
    expect(lesDeux('2026-10-25T21:30:00Z').map((j) => j.mmjj)).toEqual(['10-31', '10-25'])
  })
  it('dimanche 23 h 30 UTC, déjà lundi à Paris : le week-end suivant', () => {
    expect(lesDeux('2026-10-25T23:30:00Z').map((j) => j.mmjj)).toEqual(['10-31', '11-01'])
  })
})

describe('formaterCreneaux', () => {
  it('écrit les créneaux en clair', () => {
    expect(formaterCreneaux([['15:00', '22:00']])).toBe('15 h – 22 h')
    expect(formaterCreneaux([['09:30', '12:30'], ['15:00', '19:30']])).toBe(
      '9 h 30 – 12 h 30, 15 h – 19 h 30',
    )
    expect(formaterCreneaux([['17:00', '01:00']])).toBe('17 h – 1 h (le lendemain)')
    expect(formaterCreneaux([['17:00', '00:00']])).toBe('17 h – minuit')
    expect(formaterCreneaux('heures-non-precisees')).toBe('ouvert, heures non précisées')
    expect(formaterCreneaux([])).toBe('fermé')
    expect(formaterCreneaux(undefined)).toBe('non précisé')
  })

  it('les sept jours, du lundi au dimanche', () => {
    expect(JOURS.map((j) => j.cle)).toEqual(['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'])
  })
})

/**
 * « Ouvert maintenant » (S19, Hugo), à l'heure de Paris, quel que soit le
 * fuseau du téléphone. Les instants sont écrits en UTC : samedi 17/10/2026
 * à 18 h à Paris = 16:00Z (heure d'été) ; samedi 19/12/2026 à 18 h = 17:00Z.
 */
describe('ouvertMaintenant', () => {
  const h = [accueil] as unknown as Horaires
  const a = (iso: string) => new Date(iso)

  it('ouvert, avec l’heure de fermeture du créneau en cours', () => {
    expect(ouvertMaintenant(h, a('2026-10-17T16:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '22:00' })
  })

  it('à l’heure de Paris, en été comme en hiver', () => {
    // 21:30Z = 23 h 30 à Paris en octobre (fermé), 22 h 30 en décembre (fermé aussi) ;
    // 20:30Z = 22 h 30 en octobre (fermé), 21 h 30 en décembre (ouvert).
    expect(ouvertMaintenant(h, a('2026-10-17T20:30:00Z')).etat).toBe('ferme')
    expect(ouvertMaintenant(h, a('2026-12-19T20:30:00Z'))).toEqual({ etat: 'ouvert', jusqua: '22:00' })
  })

  it('fermé un jour sans créneau, inconnu un jour que la source ne dit pas', () => {
    expect(ouvertMaintenant(h, a('2026-10-18T12:00:00Z')).etat).toBe('ferme')
    expect(ouvertMaintenant(h, a('2026-10-19T12:00:00Z')).etat).toBe('inconnu')
    expect(ouvertMaintenant(undefined, a('2026-10-17T16:00:00Z')).etat).toBe('inconnu')
  })

  it('un créneau qui passe minuit couvre le début du jour suivant', () => {
    const nuit = [{ ...accueil, sam: [['20:00', '02:00']], dim: [] }] as unknown as Horaires
    // Dimanche 18/10 à 1 h à Paris = samedi 17/10 à 23:00Z.
    expect(ouvertMaintenant(nuit, a('2026-10-17T23:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '02:00' })
    expect(ouvertMaintenant(nuit, a('2026-10-18T01:00:00Z')).etat).toBe('ferme')
  })

  it('cas limites de minuit et de fin de créneau (revue code S19)', () => {
    // Fin à l'instant exact : fermé. Samedi 22 h Paris = 20:00Z.
    expect(ouvertMaintenant(h, a('2026-10-17T20:00:00Z')).etat).toBe('ferme')
    // « 00:00 » en fin = minuit : ouvert à 23 h 59.
    const jusquaMinuit = [{ ...accueil, sam: [['20:00', '00:00']] }] as unknown as Horaires
    expect(ouvertMaintenant(jusquaMinuit, a('2026-10-17T21:59:00Z'))).toEqual({ etat: 'ouvert', jusqua: '00:00' })
    // Dimanche soir → lundi : la veille d'un lundi est le dimanche.
    const dimanche = [{ ...accueil, dim: [['20:00', '02:00']], lun: [] }] as unknown as Horaires
    expect(ouvertMaintenant(dimanche, a('2026-10-18T20:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '02:00' })
    expect(ouvertMaintenant(dimanche, a('2026-10-18T23:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '02:00' })
    expect(ouvertMaintenant(dimanche, a('2026-10-19T00:00:00Z')).etat).toBe('ferme')
    // La veille « heures non précisées » ne déborde pas sur le jour.
    const vagueVeille = [{ ...accueil, sam: 'heures-non-precisees', dim: [] }] as unknown as Horaires
    expect(ouvertMaintenant(vagueVeille, a('2026-10-17T23:00:00Z')).etat).toBe('ferme')
  })

  it('« sous réserve » quand une remarque accompagne les horaires (saison, rendez-vous)', () => {
    const saison = [{ ...accueil, remarque: 'En juillet et août seulement' }] as unknown as Horaires
    expect(ouvertMaintenant(saison, a('2026-10-17T16:00:00Z'))).toEqual({
      etat: 'sous-reserve',
      jusqua: '22:00',
      remarque: true,
    })
  })

  it('cas limites de minuit et de fin de créneau (revue code S19)', () => {
    // Fin à l'instant exact : fermé. Samedi 22 h Paris = 20:00Z.
    expect(ouvertMaintenant(h, a('2026-10-17T20:00:00Z')).etat).toBe('ferme')
    // « 00:00 » en fin = minuit : ouvert à 23 h 59.
    const jusquaMinuit = [{ ...accueil, sam: [['20:00', '00:00']] }] as unknown as Horaires
    expect(ouvertMaintenant(jusquaMinuit, a('2026-10-17T21:59:00Z'))).toEqual({ etat: 'ouvert', jusqua: '00:00' })
    // Dimanche soir → lundi : la veille d'un lundi est le dimanche.
    const dimanche = [{ ...accueil, dim: [['20:00', '02:00']], lun: [] }] as unknown as Horaires
    expect(ouvertMaintenant(dimanche, a('2026-10-18T20:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '02:00' })
    expect(ouvertMaintenant(dimanche, a('2026-10-18T23:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '02:00' })
    expect(ouvertMaintenant(dimanche, a('2026-10-19T00:00:00Z')).etat).toBe('ferme')
    // La veille « heures non précisées » ne déborde pas sur le jour.
    const vagueVeille = [{ ...accueil, sam: 'heures-non-precisees', dim: [] }] as unknown as Horaires
    expect(ouvertMaintenant(vagueVeille, a('2026-10-17T23:00:00Z')).etat).toBe('ferme')
  })

  it('« heures non précisées » ne dit pas si c’est ouvert à cette heure', () => {
    const vague = [{ ...accueil, sam: 'heures-non-precisees' }] as unknown as Horaires
    expect(ouvertMaintenant(vague, a('2026-10-17T16:00:00Z')).etat).toBe('inconnu')
  })

  it('lit la nature demandée, l’accueil par défaut', () => {
    const vente = [{ ...accueil, nature: 'vente' }] as unknown as Horaires
    expect(ouvertMaintenant(vente, a('2026-10-17T16:00:00Z')).etat).toBe('inconnu')
    expect(ouvertMaintenant(vente, a('2026-10-17T16:00:00Z'), 'vente').etat).toBe('ouvert')
  })
})

describe('prochaineOuverture (S295, la fiche face à la concurrence)', () => {
  const a = (iso: string) => new Date(iso)
  const semaine = [{ ...accueil, lun: [], mar: [], mer: [] }] as unknown as Horaires

  it('plus tard le même jour', () => {
    // Samedi 17/10, 12 h à Paris ; ouverture à 15 h.
    expect(prochaineOuverture(semaine, a('2026-10-17T10:00:00Z'))).toEqual({ etat: 'connue', jour: 'sam', heure: '15:00', dansJours: 0, sousReserve: false })
  })

  it('quelques jours plus loin, en passant les jours fermés', () => {
    // Dimanche 18/10 à midi : fermé dimanche, lundi, mardi, mercredi ; jeudi 18 h.
    expect(prochaineOuverture(semaine, a('2026-10-18T10:00:00Z'))).toEqual({ etat: 'connue', jour: 'jeu', heure: '18:00', dansJours: 4, sousReserve: false })
  })

  it('passe un jour que la source ne dit pas, et le signale (S384, #278)', () => {
    // Samedi 23 h : dimanche fermé ; lundi, mardi et mercredi absents du bloc (non dits) : peut-être ouverts.
    const h = [accueil] as unknown as Horaires
    expect(prochaineOuverture(h, a('2026-10-17T21:00:00Z'))).toEqual({ etat: 'connue', jour: 'jeu', heure: '18:00', dansJours: 5, sousReserve: false, joursNonPrecises: true })
    expect(prochaineOuverture(undefined, a('2026-10-17T21:00:00Z'))).toEqual({ etat: 'inconnue' })
  })

  it('le vendredi seul : le vendredi suivant, jours d’avant non précisés (S384, Tête de Mule)', () => {
    const h = [{ nature: 'vente', ven: [['14:00', '18:00']] }] as unknown as Horaires
    // Vendredi 16/10, 19 h à Paris.
    expect(prochaineOuverture(h, a('2026-10-16T17:00:00Z'), 'vente')).toEqual({ etat: 'connue', jour: 'ven', heure: '14:00', dansJours: 7, sousReserve: false, joursNonPrecises: true })
  })

  it('passe aussi un jour ouvert sans heures, seul jour imprécis, sans lui donner d’heure (S384, revue adverse)', () => {
    // Tous les jours dits ; seul le dimanche est « ouvert, heures non précisées ».
    const h = [{ ...accueil, dim: 'heures-non-precisees', lun: [], mar: [], mer: [] }] as unknown as Horaires
    expect(prochaineOuverture(h, a('2026-10-17T21:00:00Z'))).toEqual({ etat: 'connue', jour: 'jeu', heure: '18:00', dansJours: 5, sousReserve: false, dAbord: { etat: 'jour-sans-heure', jour: 'dim', dansJours: 1, sousReserve: false }, joursNonPrecises: true })
    // Le même bloc, dimanche fermé : rien d'imprécis, la phrase de S295.
    const net = [{ ...accueil, lun: [], mar: [], mer: [] }] as unknown as Horaires
    expect(prochaineOuverture(net, a('2026-10-17T21:00:00Z'))).toEqual({ etat: 'connue', jour: 'jeu', heure: '18:00', dansJours: 5, sousReserve: false })
  })

  it('chaque jour lit sa saison, y compris après un jour non dit (S384, revue adverse)', () => {
    // Été (tous les jours) jusqu'au 31/08, puis le vendredi seul. Lundi 31/08, 22 h à Paris : fermé ;
    // mardi à jeudi d'hiver non dits ; vendredi 04/09 à 14 h.
    const ete = { nature: 'vente', lun: [['10:00', '19:00']], mar: [['10:00', '19:00']], mer: [['10:00', '19:00']], jeu: [['10:00', '19:00']], ven: [['10:00', '19:00']], sam: [['10:00', '19:00']], dim: [['10:00', '19:00']], periode: { du: '06-01', au: '08-31' } }
    const hiver = { nature: 'vente', ven: [['14:00', '18:00']], periode: { du: '09-01', au: '05-31' } }
    const h = [ete, hiver] as unknown as Horaires
    expect(prochaineOuverture(h, a('2026-08-31T20:00:00Z'), 'vente')).toEqual({ etat: 'connue', jour: 'ven', heure: '14:00', dansJours: 4, sousReserve: false, joursNonPrecises: true })
  })

  it('dit la réserve d’une remarque', () => {
    const h = [{ ...accueil, lun: [], mar: [], mer: [], remarque: 'sur rendez-vous' }] as unknown as Horaires
    expect(prochaineOuverture(h, a('2026-10-17T10:00:00Z'))).toMatchObject({ etat: 'connue', sousReserve: true })
  })

  it('ouvert un seul jour, déjà passé : le même jour, la semaine suivante (revue adverse S295)', () => {
    const h = [{ ...accueil, lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [['10:00', '12:00']], dim: [] }] as unknown as Horaires
    // Samedi 17/10, 15 h à Paris.
    expect(prochaineOuverture(h, a('2026-10-17T13:00:00Z'))).toEqual({ etat: 'connue', jour: 'sam', heure: '10:00', dansJours: 7, sousReserve: false })
  })

  it('une semaine sans aucun créneau : rien à annoncer', () => {
    const h = [{ ...accueil, lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [] }] as unknown as Horaires
    expect(prochaineOuverture(h, a('2026-10-17T10:00:00Z'))).toEqual({ etat: 'inconnue' })
  })
})

describe('phraseProchaine', () => {
  const bloc = { ...accueil, lun: [], mar: [], mer: [] } as unknown as Horaires[number]
  it('dit le jour et l’heure, en mots', () => {
    expect(phraseProchaine([bloc], 'accueil', new Date('2026-10-17T10:00:00Z'))).toBe('Prochaine ouverture : aujourd’hui à 15 h.')
    expect(phraseProchaine([bloc], 'accueil', new Date('2026-10-17T21:00:00Z'))).toBe('Prochaine ouverture : jeudi à 18 h.')
    expect(phraseProchaine([bloc], 'accueil', new Date('2026-10-21T10:00:00Z'))).toBe('Prochaine ouverture : demain à 18 h.')
  })

  it('dit que les jours d’avant ne sont pas précisés (S384)', () => {
    const vendredi = { nature: 'vente', ven: [['14:00', '18:00']] } as unknown as Horaires[number]
    expect(phraseProchaine([vendredi], 'vente', new Date('2026-10-16T17:00:00Z'))).toBe(
      'Prochaine ouverture connue : vendredi prochain à 14 h ; les jours d’avant ne sont pas précisés par la source.',
    )
    const reserve = { ...vendredi, remarque: 'sur rendez-vous' } as unknown as Horaires[number]
    expect(phraseProchaine([reserve], 'vente', new Date('2026-10-16T17:00:00Z'))).toBe(
      'Prochaine ouverture connue : vendredi prochain à 14 h, sous réserve ; les jours d’avant ne sont pas précisés par la source.',
    )
    // Mercredi 23/12, 19 h : mercredi fermé, jeudi non dit, vendredi 25/12 férié.
    const noel = { nature: 'vente', mer: [], ven: [['14:00', '18:00']] } as unknown as Horaires[number]
    const ferie = phraseProchaine([noel], 'vente', new Date('2026-12-23T18:00:00Z'))
    expect(ferie).toMatch(/^Prochaine ouverture connue : vendredi à 14 h, sous réserve \(.+, jour férié\) ; les jours d’avant ne sont pas précisés par la source\.$/)
    choisirLangue('en')
    try {
      expect(phraseProchaine([vendredi], 'vente', new Date('2026-10-16T17:00:00Z'))).toBe(
        'Next known opening: next Friday at 14:00; the source does not say anything about the days before.',
      )
      expect(phraseProchaine([reserve], 'vente', new Date('2026-10-16T17:00:00Z'))).toBe(
        'Next known opening: next Friday at 14:00, subject to the note; the source does not say anything about the days before.',
      )
      expect(phraseProchaine([noel], 'vente', new Date('2026-12-23T18:00:00Z'))).toMatch(
        /^Next known opening: Friday at 14:00, subject to change \(.+, public holiday\); the source does not say anything about the days before\.$/,
      )
    } finally {
      choisirLangue('fr')
    }
  })

  it('le même jour, la semaine suivante : « prochain » (S384, Hugo)', () => {
    const h = [{ ...accueil, lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [['10:00', '12:00']], dim: [] }] as unknown as Horaires
    // Samedi 17/10, 15 h à Paris : fermé ; samedi suivant, 10 h.
    expect(phraseProchaine(h, 'accueil', new Date('2026-10-17T13:00:00Z'))).toBe('Prochaine ouverture : samedi prochain à 10 h.')
  })

  it('en anglais, le jour garde sa majuscule', () => {
    choisirLangue('en')
    try {
      expect(phraseProchaine([bloc], 'accueil', new Date('2026-10-17T21:00:00Z'))).toBe('Next opening: Thursday at 18:00.')
    } finally {
      choisirLangue('fr')
    }
  })
})

describe('etatPourLaListe (S295, Hugo)', () => {
  const a = (iso: string) => new Date(iso)
  it('S424 (revue adverse, Bernard) : la ligne d’une brasserie fermée ne dit aucun état', () => {
    const horaires = [accueil] as unknown as Horaires
    expect(etatDeLaLigne({ horaires }, a('2026-10-17T16:00:00Z'))).toBe('Ouvert au public maintenant, jusqu’à 22 h')
    expect(etatDeLaLigne({ horaires, fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } }, a('2026-10-17T16:00:00Z'))).toBeUndefined()
  })
  it('dit l’état de l’accueil, ou de la vente, et rien quand la source se tait', () => {
    expect(etatPourLaListe([accueil] as unknown as Horaires, a('2026-10-17T16:00:00Z'))).toBe('Ouvert au public maintenant, jusqu’à 22 h')
    expect(etatPourLaListe([accueil] as unknown as Horaires, a('2026-10-18T12:00:00Z'))).toBe('Fermé au public maintenant · ouverture connue : jeudi à 18 h')
    expect(etatPourLaListe([accueil] as unknown as Horaires, a('2026-10-19T12:00:00Z'))).toBe('Aujourd’hui non précisé · ouverture connue : jeudi à 18 h') // S601 : le lundi n'est pas dit
    expect(etatPourLaListe(undefined, a('2026-10-17T16:00:00Z'))).toBeUndefined()
    const vente = [{ ...accueil, nature: 'vente', remarque: 'sur rendez-vous' }] as unknown as Horaires
    expect(etatPourLaListe(vente, a('2026-10-17T16:00:00Z'))).toBe('Vente ouverte maintenant, jusqu’à 22 h, sous réserve')
  })

  describe('S436 : la ligne dit la vente ouverte quand l’accueil ne l’est pas', () => {
    // Samedi 17/10 à 12 h (Paris) : l'accueil ouvre à 15 h, la boutique est ouverte.
    const boutique = { nature: 'vente', sam: [['10:00', '13:00']], source: accueil.source, verifieLe: accueil.verifieLe }
    it('accueil fermé, vente ouverte : la ligne dit la vente, que le filtre « Ouvertes maintenant » garde', () => {
      const h = [accueil, boutique] as unknown as Horaires
      expect(etatPourLaListe(h, a('2026-10-17T10:00:00Z'))).toBe('Vente ouverte maintenant, jusqu’à 13 h')
      // Les deux fermés : l'accueil reste en tête, avec sa prochaine ouverture.
      expect(etatPourLaListe(h, a('2026-10-17T11:30:00Z'))).toBe('Fermé au public maintenant · ouvre aujourd’hui à 15 h')
      // Les deux ouverts : l'accueil.
      const large = [accueil, { ...boutique, sam: [['10:00', '19:00']] }] as unknown as Horaires
      expect(etatPourLaListe(large, a('2026-10-17T16:00:00Z'))).toBe('Ouvert au public maintenant, jusqu’à 22 h')
    })
    it('accueil muet ce jour-là, vente ouverte : la ligne dit la vente', () => {
      const muet = { nature: 'accueil', ven: [['18:00', '22:00']], source: accueil.source, verifieLe: accueil.verifieLe }
      expect(etatPourLaListe([muet, boutique] as unknown as Horaires, a('2026-10-17T10:00:00Z'))).toBe('Vente ouverte maintenant, jusqu’à 13 h')
    })
  })

  describe('S434 : la ligne dit jusqu’à quand, et quand ça rouvre', () => {
    const h = [accueil] as unknown as Horaires
    it('ouvert : l’heure de fin du créneau, avant la réserve', () => {
      // Samedi 17/10 à 18 h (Paris) : créneau 15 h – 22 h.
      expect(etatPourLaListe(h, a('2026-10-17T16:00:00Z'))).toBe('Ouvert au public maintenant, jusqu’à 22 h')
      // Jeudi 22/10 à 20 h : jusqu'à 21 h 30.
      expect(etatPourLaListe(h, a('2026-10-22T18:00:00Z'))).toBe('Ouvert au public maintenant, jusqu’à 21 h 30')
    })
    it('fermé : aujourd’hui, demain, un jour nommé', () => {
      // Samedi 17/10 à 12 h : ouvre à 15 h.
      expect(etatPourLaListe(h, a('2026-10-17T10:00:00Z'))).toBe('Fermé au public maintenant · ouvre aujourd’hui à 15 h')
      // Toute la semaine dite : mardi 20/10 à 22 h, mercredi à 18 h.
      const tout = { ...accueil, lun: [], mar: [], mer: [['18:00', '21:30']] }
      expect(etatPourLaListe([tout] as unknown as Horaires, a('2026-10-20T20:00:00Z'))).toBe('Fermé au public maintenant · ouvre demain à 18 h')
      // Dimanche 18/10 à 14 h : lundi et mardi sont dits fermés, mercredi ouvert.
      expect(etatPourLaListe([tout] as unknown as Horaires, a('2026-10-18T12:00:00Z'))).toBe('Fermé au public maintenant · ouvre mercredi à 18 h')
    })
    it('la réserve de la prochaine ouverture se dit (remarque, jour férié)', () => {
      const vente = [{ ...accueil, nature: 'vente', remarque: 'sur rendez-vous' }] as unknown as Horaires
      expect(etatPourLaListe(vente, a('2026-10-17T10:00:00Z'))).toBe('Vente fermée maintenant · ouvre aujourd’hui à 15 h, sous réserve')
    })
    it('des jours non précisés avant le prochain créneau : « ouverture connue », pas « ouvre » (S384)', () => {
      // Dimanche 18/10 : fermé (dit) ; lundi à mercredi ne sont pas dits, jeudi l'est.
      const instant = a('2026-10-18T12:00:00Z')
      const p = prochaineOuverture(h, instant)
      expect(p.etat === 'connue' && p.joursNonPrecises).toBe(true)
      expect(etatPourLaListe(h, instant)).toBe('Fermé au public maintenant · ouverture connue : jeudi à 18 h')
    })
    it('aucune ouverture connue : la ligne dit « fermé » seulement', () => {
      const ferme = { nature: 'accueil', lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [], source: accueil.source, verifieLe: accueil.verifieLe }
      expect(etatPourLaListe([ferme] as unknown as Horaires, a('2026-10-18T12:00:00Z'))).toBe('Fermé au public maintenant')
    })
    it('la ligne et la fiche disent le même « quand » (§4)', () => {
      const tout = [{ ...accueil, lun: [], mar: [], mer: [] }] as unknown as Horaires
      const instant = a('2026-10-18T12:00:00Z')
      expect(phraseProchaine(tout, 'accueil', instant)).toBe('Prochaine ouverture : jeudi à 18 h.')
      expect(etatPourLaListe(tout, instant)).toBe('Fermé au public maintenant · ouvre jeudi à 18 h')
    })
    it('en anglais', () => {
      choisirLangue('en')
      try {
        expect(etatPourLaListe(h, a('2026-10-17T16:00:00Z'))).toBe('Open to visitors now, until 22:00')
        expect(etatPourLaListe(h, a('2026-10-18T12:00:00Z'))).toBe('Closed to visitors now · known opening: Thursday at 18:00')
      } finally {
        choisirLangue('fr')
      }
    })
  })
})

/**
 * Les horaires d'une saison (S299, issue #51). Samedi 17/10/2026 18 h à
 * Paris = 16:00Z ; samedi 16/01/2027 11 h = 10:00Z ; dimanche 30/08/2026
 * 12 h = 10:00Z.
 */
describe('les horaires d’une saison (S299)', () => {
  const a = (iso: string) => new Date(iso)
  const ete = { ...accueil, lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [['15:00', '22:00']], dim: [], periode: { du: '07-01', au: '08-31' } }
  const hiver = { ...accueil, lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [['10:00', '13:00']], dim: [], periode: { du: '10-01', au: '03-31' } }

  it('CA1 : une période « MM-JJ », qui peut passer le 1er janvier ; une date impossible est refusée', () => {
    expect(erreurs(avec([ete]))).toEqual([])
    expect(erreurs(avec([hiver]))).toEqual([])
    expect(erreurs(avec([{ ...ete, periode: { du: '02-30', au: '08-31' } }]))).not.toEqual([])
    expect(erreurs(avec([{ ...ete, periode: { du: '7-1', au: '08-31' } }]))).not.toEqual([])
  })

  it('CA2 : deux blocs de même nature, seulement avec des périodes qui ne se chevauchent pas', () => {
    expect(erreurs(avec([ete, hiver]))).toEqual([])
    expect(erreurs(avec([ete, { ...hiver, periode: { du: '08-15', au: '09-30' } }]))).not.toEqual([])
    expect(erreurs(avec([ete, accueil]))).not.toEqual([])
  })

  it('CA3 : le bloc de la saison du jour ; hors de toute période, ni ouvert ni fermé', () => {
    const h = [ete, hiver] as unknown as Horaires
    expect(ouvertMaintenant(h, a('2026-10-17T10:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '13:00' })
    expect(ouvertMaintenant(h, a('2027-01-16T10:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '13:00' })
    expect(ouvertMaintenant([ete] as unknown as Horaires, a('2026-10-17T16:00:00Z'))).toEqual({ etat: 'inconnu', horsPeriode: true })
  })

  it('CA4 : la prochaine ouverture ne franchit pas la fin d’une période', () => {
    expect(prochaineOuverture([ete] as unknown as Horaires, a('2026-08-30T10:00:00Z'))).toEqual({ etat: 'inconnue' })
    expect(prochaineOuverture([ete] as unknown as Horaires, a('2026-08-23T10:00:00Z')).etat).toBe('connue')
  })

  it('CA6 : la ligne de liste ne dit rien hors période', () => {
    expect(etatPourLaListe([ete] as unknown as Horaires, a('2026-10-17T16:00:00Z'))).toBeUndefined()
    expect(etatPourLaListe([ete, hiver] as unknown as Horaires, a('2026-10-17T10:00:00Z'))).toBe('Ouvert au public maintenant, jusqu’à 13 h')
  })
})

describe('les saisons : revue adverse S299', () => {
  const a = (iso: string) => new Date(iso)
  const dix = [['10:00', '12:00']]
  it('la prochaine ouverture lit la saison suivante quand elle est publiée', () => {
    const ete = { ...accueil, lun: dix, mar: dix, mer: [], jeu: [], ven: [], sam: [], dim: [], periode: { du: '07-01', au: '08-31' } }
    const hiver = { ...ete, periode: { du: '09-01', au: '06-30' } }
    // Lundi 31/08/2026 à 18 h à Paris : fermé ; mardi 1er septembre, l'hiver.
    expect(phraseProchaine([ete, hiver] as unknown as Horaires, 'accueil', a('2026-08-31T16:00:00Z'))).toBe('Prochaine ouverture : demain à 10 h.')
  })

  it('la veille se compte en jours du calendrier, pas en 24 heures (changement d’heure)', () => {
    // Lundi 30/03/2026 à 0 h 30 à Paris = 29/03 22:30Z ; la veille est le dimanche 29/03.
    const b = { ...accueil, lun: [], dim: [['20:00', '02:00']], periode: { du: '11-01', au: '03-28' } }
    const aa = { ...accueil, lun: [], dim: [['10:00', '12:00']], periode: { du: '03-29', au: '10-31' } }
    expect(ouvertMaintenant([b, aa] as unknown as Horaires, a('2026-03-29T22:30:00Z')).etat).toBe('ferme')
  })

  it('une période qui finit le 28 février couvre aussi le 29', () => {
    const hiver = { ...accueil, mar: dix, periode: { du: '11-01', au: '02-28' } }
    const ete = { ...accueil, mar: dix, periode: { du: '03-01', au: '10-31' } }
    expect(erreurs(avec([hiver, ete]))).toEqual([])
    // Mardi 29/02/2028 à 11 h à Paris.
    expect(ouvertMaintenant([hiver, ete] as unknown as Horaires, a('2028-02-29T10:00:00Z')).etat).toBe('ouvert')
  })
})

describe('S91 : les jours fériés', () => {
  const h = [accueil] as unknown as H
  it('CA2 : un jour férié, jamais « ouvert » sec ; un jour fermé reste fermé', () => {
    // Jeudi de l'Ascension 2026, 19 h à Paris.
    expect(ouvertMaintenant(h, new Date('2026-05-14T17:00:00Z'))).toEqual({ etat: 'sous-reserve', jusqua: '21:30', ferie: 'Ascension' })
    // Un jeudi ordinaire.
    expect(ouvertMaintenant(h, new Date('2026-05-21T17:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '21:30' })
    // Toussaint 2026, un dimanche : fermé le dimanche.
    expect(ouvertMaintenant(h, new Date('2026-11-01T14:00:00Z'))).toEqual({ etat: 'ferme' })
  })

  it('CA2 : un créneau commencé la veille suit le jour où il a commencé', () => {
    const nuit = [{ ...accueil, mar: [['20:00', '02:00']], mer: [['20:00', '02:00']] }] as unknown as H
    // Mercredi 11 novembre (férié), 1 h à Paris : le créneau a commencé mardi.
    expect(ouvertMaintenant(nuit, new Date('2026-11-11T00:00:00Z')).ferie).toBeUndefined()
    // Jeudi 12 novembre, 1 h : le créneau a commencé le 11 novembre.
    expect(ouvertMaintenant(nuit, new Date('2026-11-12T00:00:00Z'))).toEqual({ etat: 'sous-reserve', jusqua: '02:00', ferie: '11 novembre' })
  })

  it('CA3 : le filtre du week-end et la prochaine ouverture disent « sous réserve » un jour férié', () => {
    // Samedi 15 août 2026.
    expect(ouvertLe(h, { cle: 'sam', mmjj: '08-15', annee: 2026 })).toBe('sous-reserve')
    expect(ouvertLe(h, { cle: 'sam', mmjj: '08-22', annee: 2026 })).toBe('oui')
    // Mercredi 13 mai 2026, 22 h : demain, c'est l'Ascension.
    const veille = new Date('2026-05-13T20:00:00Z')
    // Le mercredi dit fermé : un jour non dit arrêterait la recherche.
    const avecMercredi = [{ ...accueil, mer: [] }] as unknown as H
    expect(prochaineOuverture(avecMercredi, veille)).toEqual({ etat: 'connue', jour: 'jeu', heure: '18:00', dansJours: 1, sousReserve: true, ferie: 'Ascension' })
    expect(phraseProchaine(avecMercredi, 'accueil', veille)).toBe('Prochaine ouverture : demain à 18 h, sous réserve (Ascension, jour férié).')
  })
})

describe('S578 : une grille datée passe devant l’ordinaire', () => {
  const a = (iso: string) => new Date(iso)
  const JOURS_FERMES = { lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [] }
  const fetes = { ...accueil, ...JOURS_FERMES, periode: { du: '12-24', au: '01-03' }, jusquau: '2027-01-03' }

  it('CA1 : elle peut recouvrir une grille ordinaire, pas une autre grille datée', () => {
    expect(erreurs(avec([fetes, accueil]))).toEqual([])
    expect(erreurs(avec([accueil, fetes]))).toEqual([])
    expect(erreurs(avec([accueil, fetes, { ...fetes, periode: { du: '01-02', au: '01-10' }, jusquau: '2027-01-10' }]))).not.toEqual([])
    expect(erreurs(avec([accueil, accueil]))).not.toEqual([])
    // Une période sans date de fin, ou l'inverse, n'est pas une grille datée.
    expect(erreurs(avec([accueil, { ...fetes, jusquau: undefined }]))).not.toEqual([])
    expect(erreurs(avec([accueil, { ...fetes, periode: undefined }]))).not.toEqual([])
  })

  it('CA2 : elle décide pendant sa période, où qu’elle soit ; puis l’ordinaire revient, l’année suivante aussi', () => {
    for (const h of [[fetes, accueil], [accueil, fetes]] as unknown as Horaires[]) {
      // Samedi 02/01/2027, 16 h : ouvert d'ordinaire.
      expect(ouvertMaintenant(h, a('2027-01-02T15:00:00Z')).etat).toBe('ferme')
      expect(ouvertMaintenant(h, a('2027-01-09T15:00:00Z')).etat).toBe('ouvert')
      // Samedi 01/01/2028 est férié ; le 26/12/2027 un dimanche : le lundi 27, rien d'autre que l'ordinaire.
      expect(ouvertMaintenant(h, a('2027-12-27T12:00:00Z'))).toEqual(ouvertMaintenant([accueil] as unknown as Horaires, a('2027-12-27T12:00:00Z')))
    }
  })

  it('CA3 : passée, elle ne se montre plus, sauf si elle est seule de sa nature', () => {
    const h = [fetes, accueil] as unknown as Horaires
    expect(grillesAMontrer(h, a('2027-01-03T12:00:00Z'))).toHaveLength(2)
    expect(grillesAMontrer(h, a('2027-01-04T12:00:00Z'))).toEqual([accueil])
    expect(grillesAMontrer([fetes] as unknown as Horaires, a('2027-01-04T12:00:00Z'))).toEqual([fetes])
  })
})

describe('S426 (#429) : des horaires qui valent jusqu’à une date', () => {
  const a = (iso: string) => new Date(iso)
  const jusqu = { ...accueil, jusquau: '2026-12-31' }
  const h = [jusqu] as unknown as Horaires

  it('CA1 : le schéma accepte une date AAAA-MM-JJ, et refuse une date mal écrite', () => {
    expect(erreurs(avec([jusqu]))).toEqual([])
    expect(erreurs(avec([{ ...accueil, jusquau: '31/12/2026' }]))).not.toEqual([])
    expect(erreurs(avec([{ ...accueil, jusquau: '2026-02-30' }]))).not.toEqual([])
  })

  it('CA2 : le jour même, la grille compte encore ; le lendemain, plus rien n’est dit', () => {
    // Jeudi 31/12/2026, 19 h à Paris.
    expect(ouvertMaintenant(h, a('2026-12-31T18:00:00Z'))).toEqual({ etat: 'ouvert', jusqua: '21:30' })
    // Samedi 02/01/2027, 16 h à Paris : sans date, ouvert.
    expect(ouvertMaintenant([accueil] as unknown as Horaires, a('2027-01-02T15:00:00Z')).etat).toBe('ouvert')
    expect(ouvertMaintenant(h, a('2027-01-02T15:00:00Z'))).toEqual({ etat: 'inconnu', perimeLe: '2026-12-31' })
    expect(phraseInconnu(ouvertMaintenant(h, a('2027-01-02T15:00:00Z')))).toBe('la source ne donnait ses horaires que jusqu’au 31 décembre 2026.')
    expect(ouvertLe(h, { cle: 'sam', mmjj: '12-26', annee: 2026 })).toBe('oui')
    expect(ouvertLe(h, { cle: 'sam', mmjj: '01-02', annee: 2027 })).toBe('inconnu')
    expect(prochaineOuverture(h, a('2027-01-02T20:00:00Z'))).toEqual({ etat: 'inconnue', perimeLe: '2026-12-31' })
    expect(etatPourLaListe(h, a('2027-01-02T15:00:00Z'))).toBeUndefined()
  })

  it('CA2 : un créneau commencé la veille, dernier jour de la grille, finit à son heure', () => {
    const nuit = [{ ...jusqu, jeu: [['20:00', '02:00']] }] as unknown as Horaires
    // Vendredi 01/01/2027, 1 h à Paris : le créneau du jeudi 31 court encore.
    expect(ouvertMaintenant(nuit, a('2027-01-01T00:00:00Z')).jusqua).toBe('02:00')
  })

  it('revue adverse : un bloc de saison périmé n’est pas « hors période »', () => {
    const ete = { ...accueil, lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [['15:00', '22:00']], dim: [], periode: { du: '07-01', au: '08-31' }, jusquau: '2026-08-31' }
    const hiver = { ...ete, periode: { du: '09-01', au: '06-30' }, jusquau: undefined }
    // Samedi 10/07/2027, 16 h.
    expect(ouvertMaintenant([ete, hiver] as unknown as Horaires, a('2027-07-10T14:00:00Z'))).toEqual({ etat: 'inconnu', perimeLe: '2026-08-31' })
    // Samedi 11/07/2026 : la grille d'été vaut.
    expect(ouvertMaintenant([ete, hiver] as unknown as Horaires, a('2026-07-11T14:00:00Z')).etat).toBe('ouvert')
  })

  it('CA3 : la prochaine ouverture n’annonce pas un créneau situé après la date', () => {
    // Jeudi 31/12/2026, 22 h à Paris : sans date, vendredi 18 h.
    expect(prochaineOuverture([accueil] as unknown as Horaires, a('2026-12-31T21:00:00Z')).etat).toBe('connue')
    expect(prochaineOuverture(h, a('2026-12-31T21:00:00Z'))).toEqual({ etat: 'inconnue', perimeLe: '2026-12-31' })
    // Samedi 26/12/2026, 23 h : jeudi 31 à 18 h, dernier jour de la grille.
    expect(prochaineOuverture(h, a('2026-12-26T22:00:00Z'))).toMatchObject({ etat: 'connue', jour: 'jeu', dansJours: 5 })
  })

  it('S774 CA5 : la ligne de la liste ne promet rien après le dernier jour, à la minute comme pour samedi', () => {
    const b = { horaires: h, d: '51' }
    // Jeudi 31/12/2026, 22 h à Paris : sans date, « ouvre demain à 18 h ».
    const soir = a('2026-12-31T21:00:00Z')
    expect(etatDeLaLigne({ ...b, horaires: [accueil] as unknown as Horaires }, soir)).toContain('ouvre')
    expect(etatDeLaLigne(b, soir)).not.toContain('ouvre')
    const samedi = { quand: 'sam', jour: { cle: 'sam', mmjj: '01-02', annee: 2027 } } as const
    expect(etatDeLaLigne({ ...b, horaires: [accueil] as unknown as Horaires }, soir, samedi)).toContain('Samedi')
    expect(etatDeLaLigne(b, soir, samedi)).toBeUndefined()
  })
})

describe('S427 (#432) : la fin de la grille dite le dernier soir, la vente quand l’accueil a expiré', () => {
  const a = (iso: string) => new Date(iso)
  const jusqu = { ...accueil, jusquau: '2026-12-31' }
  const vente = { ...accueil, nature: 'vente', lun: [['10:00', '12:00']], mar: [['10:00', '12:00']], mer: [['10:00', '12:00']], jeu: [['10:00', '12:00']], ven: [['10:00', '12:00']], sam: [['10:00', '12:00']], dim: [] }

  it('CA1 : le 31/12 au soir, la prochaine ouverture dit jusqu’à quand la source donne ses horaires', () => {
    const h = [jusqu] as unknown as Horaires
    // Jeudi 31/12/2026, 22 h à Paris.
    expect(prochaineOuverture(h, a('2026-12-31T21:00:00Z'))).toEqual({ etat: 'inconnue', perimeLe: '2026-12-31' })
    expect(phraseProchaine(h, 'accueil', a('2026-12-31T21:00:00Z'))).toBe('La source ne donne ses horaires que jusqu’au 31 décembre 2026.')
    // Sans date de fin, une semaine sans créneau : la phrase d'avant.
    const vide = [{ ...accueil, jeu: [], ven: [], sam: [] }] as unknown as Horaires
    expect(phraseProchaine(vide, 'accueil', a('2026-12-31T21:00:00Z'))).toBe('La source ne dit pas quand elle rouvre.')
    choisirLangue('en')
    try {
      expect(phraseProchaine(h, 'accueil', a('2026-12-31T21:00:00Z'))).toBe('The source only gives its hours until 31 December 2026.')
    } finally {
      choisirLangue('fr')
    }
  })

  it('CA2 : l’accueil périmé laisse la tête à la vente qui vaut encore', () => {
    const h = [jusqu, vente] as unknown as Horaires
    // Mercredi, l'accueil dit fermé répond : il garde la tête (non dit, il la laisse : S601).
    expect(natureEnTete([{ ...jusqu, mer: [] }, vente] as unknown as Horaires, a('2026-12-16T10:00:00Z'))).toBe('accueil')
    // Samedi 02/01/2027, 11 h à Paris : la vente est ouverte.
    expect(natureEnTete(h, a('2027-01-02T10:00:00Z'))).toBe('vente')
    expect(etatPourLaListe(h, a('2027-01-02T10:00:00Z'))).toBe('Vente ouverte maintenant, jusqu’à 12 h')
    // Revue adverse : une vente hors de sa saison ne prend pas la tête.
    const venteEte = { ...vente, periode: { du: '06-01', au: '08-31' } }
    expect(natureEnTete([jusqu, venteEte] as unknown as Horaires, a('2027-01-02T10:00:00Z'))).toBe('accueil')
    // Revue adverse : un créneau d'accueil commencé le dernier soir court encore après minuit.
    const nuit = { ...jusqu, jeu: [['22:00', '02:00']] }
    expect(natureEnTete([nuit, vente] as unknown as Horaires, a('2026-12-31T23:30:00Z'))).toBe('accueil')
    // Sans vente, l'accueil périmé reste en tête, pour dire sa date de fin.
    expect(natureEnTete([jusqu] as unknown as Horaires, a('2027-01-02T10:00:00Z'))).toBe('accueil')
  })
})

describe('S431 (#456) : un jour ouvert sans heures s’annonce', () => {
  const a = (iso: string) => new Date(iso)
  const src = 'https://exemple.fr/'
  const semaine = (plus: object) => [{ nature: 'accueil' as const, lun: [], mar: [], mer: [], jeu: 'heures-non-precisees' as const, ven: 'heures-non-precisees' as const, sam: [], dim: [], source: src, verifieLe: '2026-12-26', ...plus }]
  const samedi = a('2026-12-26T10:00:00Z')

  it('nomme le prochain jour ouvert au lieu de dire que la source ne dit rien', () => {
    expect(phraseProchaine(semaine({}), 'accueil', samedi)).toBe('Prochain jour ouvert : jeudi, heures non précisées par la source.')
  })

  it('reste sous réserve avec une remarque, et nomme le férié', () => {
    expect(phraseProchaine(semaine({ remarque: 'Le jeudi est à vérifier.' }), 'accueil', samedi)).toBe('Prochain jour ouvert : jeudi, heures non précisées par la source, sous réserve.')
    // Du samedi 19/12, le jeudi 24 n'est pas férié ; le vendredi 25 l'est.
    const vendredi = semaine({ jeu: [] })
    expect(phraseProchaine(vendredi, 'accueil', a('2026-12-19T10:00:00Z'))).toBe('Prochain jour ouvert : vendredi, heures non précisées par la source, sous réserve (Noël, jour férié).')
  })

  it('dit « connu » quand la source tait un jour d’avant', () => {
    expect(phraseProchaine(semaine({ dim: undefined }), 'accueil', samedi)).toBe('Prochain jour ouvert connu : jeudi, heures non précisées par la source ; les jours d’avant ne sont pas précisés.')
  })

  it('« connu » garde la réserve et le férié (revue adverse)', () => {
    expect(phraseProchaine(semaine({ dim: undefined, remarque: 'Sur rendez-vous.' }), 'accueil', samedi)).toBe('Prochain jour ouvert connu : jeudi, heures non précisées par la source, sous réserve ; les jours d’avant ne sont pas précisés.')
    expect(phraseProchaine(semaine({ dim: undefined, jeu: [] }), 'accueil', a('2026-12-19T10:00:00Z'))).toBe('Prochain jour ouvert connu : vendredi, heures non précisées par la source, sous réserve (Noël, jour férié) ; les jours d’avant ne sont pas précisés.')
  })

  it('S624 (#484) : ouvert sans heures avant un créneau daté : le jour ouvert d’abord, puis l’heure connue', () => {
    const h = semaine({ ven: [['17:00', '21:00']] })
    expect(phraseProchaine(h, 'accueil', samedi)).toBe('Prochain jour ouvert : jeudi, heures non précisées par la source. Prochaine heure connue : vendredi à 17 h, sous réserve (jour de l’an, jour férié).')
    const plusTot = a('2026-12-12T10:00:00Z')
    expect(phraseProchaine(h, 'accueil', plusTot)).toBe('Prochain jour ouvert : jeudi, heures non précisées par la source. Prochaine heure connue : vendredi à 17 h.')
    expect(phraseProchaine(semaine({ dim: undefined, ven: [['17:00', '21:00']], remarque: 'Sur rendez-vous.' }), 'accueil', plusTot)).toBe(
      'Prochain jour ouvert connu : jeudi, heures non précisées par la source, sous réserve ; les jours d’avant ne sont pas précisés. Prochaine heure connue : vendredi à 17 h, sous réserve.',
    )
    // Ce jour-là n'est pas dit non plus (S601) : le jeudi ouvert passe quand même avant le vendredi.
    const samediTu = semaine({ sam: undefined, ven: [['17:00', '21:00']] })
    expect(phraseEtatInconnu(ouvertMaintenant(samediTu, plusTot), samediTu, 'accueil', plusTot)).toContain('jeudi, heures non précisées par la source')
    // La ligne de liste ne dit pas « ouvre vendredi » : elle ouvre jeudi.
    expect(etatPourLaListe(h, plusTot)).toBe('Fermé au public maintenant · ouverture connue : vendredi à 17 h')
  })

  it('le même jour de la semaine suivante se dit « prochain »', () => {
    const saisons = [
      ...semaine({ jeu: [], ven: [], periode: { du: '06-01', au: '08-31' } }),
      ...semaine({ jeu: [], ven: [], sam: 'heures-non-precisees' as const, periode: { du: '09-01', au: '05-31' } }),
    ]
    expect(phraseProchaine(saisons, 'accueil', a('2027-08-28T10:00:00Z'))).toBe('Prochain jour ouvert : samedi prochain, heures non précisées par la source.')
  })
})

// S487 (#468, choix de Cédric du 26/12 : « ce soir » dès 18 h).
describe('S487 : « ce soir », « samedi », « dimanche »', () => {
  const src = { source: 'https://exemple.fr/h', verifieLe: '2026-10-16' }
  const bloc = (jours: Record<string, unknown>, plus: Record<string, unknown> = {}): Horaires =>
    [{ nature: 'accueil', ...jours, ...src, ...plus }] as Horaires
  // Vendredi 23/10/2026, 12 h à Paris.
  const midi = new Date('2026-10-23T10:00:00Z')
  const soir = ceSoir(midi)

  it('« ce soir » est le soir du jour en cours à Paris, à partir de 18 h', () => {
    expect(soir).toEqual({ jour: { cle: 'ven', mmjj: '10-23', annee: 2026 }, des: '18:00' })
    // À 21 h 30, la soirée qui reste ; à 2 h du matin, celle qui vient.
    expect(ceSoir(new Date('2026-10-23T19:30:00Z'))).toEqual({ jour: { cle: 'ven', mmjj: '10-23', annee: 2026 }, des: '21:30' })
    expect(ceSoir(new Date('2026-10-24T00:00:00Z'))).toEqual({ jour: { cle: 'sam', mmjj: '10-24', annee: 2026 }, des: '18:00' })
  })

  it('ouverte ce soir : un créneau qui touche la soirée', () => {
    expect(ouvertLeSoir(bloc({ ven: [['17:00', '23:00']] }), soir)).toBe('oui')
    expect(ouvertLeSoir(bloc({ ven: [['10:00', '18:30']] }), soir)).toBe('oui')
    // Passe minuit, ou finit à minuit.
    expect(ouvertLeSoir(bloc({ ven: [['20:00', '02:00']] }), soir)).toBe('oui')
    expect(ouvertLeSoir(bloc({ ven: [['16:00', '00:00']] }), soir)).toBe('oui')
  })

  it('fermée ce soir : dite fermée, ou des créneaux qui finissent avant 18 h (18 h pile compris)', () => {
    expect(ouvertLeSoir(bloc({ ven: [] }), soir)).toBe('non')
    expect(ouvertLeSoir(bloc({ ven: [['10:00', '12:00'], ['14:00', '18:00']] }), soir)).toBe('non')
  })

  it('à 21 h 30, un créneau fini à 21 h ne compte plus', () => {
    const tard = ceSoir(new Date('2026-10-23T19:30:00Z'))
    expect(ouvertLeSoir(bloc({ ven: [['17:00', '21:00']] }), tard)).toBe('non')
    expect(ouvertLeSoir(bloc({ ven: [['17:00', '23:00']] }), tard)).toBe('oui')
  })

  it('inconnu : jour non dit, heures non précisées, pas d’horaires', () => {
    expect(ouvertLeSoir(bloc({ sam: [['17:00', '23:00']] }), soir)).toBe('inconnu')
    expect(ouvertLeSoir(bloc({ ven: 'heures-non-precisees' }), soir)).toBe('inconnu')
    expect(ouvertLeSoir(undefined, soir)).toBe('inconnu')
  })

  it('sous réserve : une remarque, ou un jour férié', () => {
    expect(ouvertLeSoir(bloc({ ven: [['17:00', '23:00']] }, { remarque: 'Sur réservation' }), soir)).toBe('sous-reserve')
    // Mercredi 11/11/2026, férié.
    const onze = ceSoir(new Date('2026-11-11T10:00:00Z'))
    expect(ouvertLeSoir(bloc({ mer: [['17:00', '23:00']] }), onze)).toBe('sous-reserve')
  })

  it('la vente se juge à part', () => {
    const h = [{ nature: 'vente', ven: [['17:00', '20:00']], ...src }] as Horaires
    expect(ouvertLeSoir(h, soir)).toBe('inconnu')
    expect(ouvertLeSoir(h, soir, 'vente')).toBe('oui')
  })

  it('le prochain samedi, le prochain dimanche ; le jour même compte', () => {
    expect(prochainJour(midi, 'sam')).toEqual({ cle: 'sam', mmjj: '10-24', annee: 2026 })
    expect(prochainJour(midi, 'dim')).toEqual({ cle: 'dim', mmjj: '10-25', annee: 2026 })
    const dimanche = new Date('2026-10-25T10:00:00Z')
    expect(prochainJour(dimanche, 'dim')).toEqual({ cle: 'dim', mmjj: '10-25', annee: 2026 })
    expect(prochainJour(dimanche, 'sam')).toEqual({ cle: 'sam', mmjj: '10-31', annee: 2026 })
    // Passage d'année.
    expect(prochainJour(new Date('2026-12-31T10:00:00Z'), 'sam')).toEqual({ cle: 'sam', mmjj: '01-02', annee: 2027 })
  })
})

// S487 CA7 : la ligne dit les horaires du moment demandé.
describe('S487 CA7 : la phrase de la ligne pour « ce soir », « samedi », « dimanche »', () => {
  const src = { source: 'https://exemple.fr/h', verifieLe: '2026-10-16' }
  const h = (...blocs: Record<string, unknown>[]): Horaires => blocs.map((b) => ({ ...src, ...b })) as Horaires
  // Vendredi 23/10/2026, 12 h à Paris.
  const midi = new Date('2026-10-23T10:00:00Z')
  const sam = { quand: 'sam', jour: prochainJour(midi, 'sam') } as const
  const dim = { quand: 'dim', jour: prochainJour(midi, 'dim') } as const
  const soir = { quand: 'soir', soir: ceSoir(midi) } as const

  it('les créneaux du jour, avec son nom', () => {
    expect(etatAuMoment(h({ nature: 'accueil', sam: [['15:00', '22:00']] }), sam)).toBe('Samedi : 15 h – 22 h')
    expect(etatAuMoment(h({ nature: 'accueil', dim: [['11:00', '14:00'], ['17:00', '20:00']] }), dim)).toBe('Dimanche : 11 h – 14 h, 17 h – 20 h')
    expect(etatAuMoment(h({ nature: 'accueil', ven: [['17:00', '23:00']] }), soir)).toBe('Ce soir : 17 h – 23 h')
  })

  it('« ce soir » ne dit que les créneaux qui touchent la soirée', () => {
    const journee = h({ nature: 'accueil', ven: [['10:00', '12:00'], ['17:00', '23:00']] })
    expect(etatAuMoment(journee, soir)).toBe('Ce soir : 17 h – 23 h')
    // À 21 h 30, un créneau fini à 21 h n'est plus de la soirée.
    const tard = { quand: 'soir', soir: ceSoir(new Date('2026-10-23T19:30:00Z')) } as const
    expect(etatAuMoment(h({ nature: 'accueil', ven: [['17:00', '21:00']] }), tard)).toBe('Ce soir : fermé')
    expect(etatAuMoment(h({ nature: 'accueil', ven: [['10:00', '18:00']] }), soir)).toBe('Ce soir : fermé')
  })

  it('sous réserve : une remarque, ou un jour férié', () => {
    expect(etatAuMoment(h({ nature: 'accueil', sam: [['15:00', '22:00']], remarque: 'Sur réservation' }), sam)).toBe('Samedi : 15 h – 22 h, sous réserve')
    // Mercredi 11/11/2026, férié.
    const onze = { quand: 'soir', soir: ceSoir(new Date('2026-11-11T10:00:00Z')) } as const
    expect(etatAuMoment(h({ nature: 'accueil', mer: [['17:00', '23:00']] }), onze)).toBe('Ce soir : 17 h – 23 h, sous réserve')
    // Fermé reste fermé : la réserve ne s'y ajoute pas.
    expect(etatAuMoment(h({ nature: 'accueil', sam: [], remarque: 'Sur réservation' }), sam)).toBe('Samedi : fermé')
  })

  it('la vente est nommée quand elle seule est dite, ou elle seule ouverte', () => {
    expect(etatAuMoment(h({ nature: 'vente', sam: [['10:00', '18:00']] }), sam)).toBe('Samedi, vente : 10 h – 18 h')
    // L'accueil ne dit rien du samedi, la vente oui.
    expect(etatAuMoment(h({ nature: 'accueil', ven: [['17:00', '23:00']] }, { nature: 'vente', sam: [['10:00', '18:00']] }), sam)).toBe('Samedi, vente : 10 h – 18 h')
    // L'accueil dit fermé, la vente ouvre : la ligne dit ce qui ouvre, comme pour « maintenant » (S436).
    expect(etatAuMoment(h({ nature: 'accueil', sam: [] }, { nature: 'vente', sam: [['10:00', '18:00']] }), sam)).toBe('Samedi, vente : 10 h – 18 h')
    // Les deux ouvrent : l'accueil en tête.
    expect(etatAuMoment(h({ nature: 'accueil', sam: [['15:00', '22:00']] }, { nature: 'vente', sam: [['10:00', '18:00']] }), sam)).toBe('Samedi : 15 h – 22 h')
  })

  it('fermé, quand le jour est dit fermé', () => {
    expect(etatAuMoment(h({ nature: 'accueil', sam: [] }), sam)).toBe('Samedi : fermé')
    expect(etatAuMoment(h({ nature: 'vente', sam: [] }), sam)).toBe('Samedi, vente : fermé')
  })

  it('rien quand rien n’est dit de ce jour', () => {
    expect(etatAuMoment(h({ nature: 'accueil', ven: [['17:00', '23:00']] }), sam)).toBeUndefined()
    expect(etatAuMoment(undefined, sam)).toBeUndefined()
    // Une saison qui ne couvre pas ce samedi.
    expect(etatAuMoment(h({ nature: 'accueil', sam: [['15:00', '19:00']], periode: { du: '07-01', au: '08-31' } }), sam)).toBeUndefined()
  })

  it('un jour ouvert sans heures : dit pour le jour, tu pour le soir (on ne sait pas s’il couvre la soirée)', () => {
    expect(etatAuMoment(h({ nature: 'accueil', sam: 'heures-non-precisees' }), sam)).toBe('Samedi : ouvert, heures non précisées')
    expect(etatAuMoment(h({ nature: 'accueil', ven: 'heures-non-precisees' }), soir)).toBeUndefined()
  })

  it('la ligne d’une brasserie fermée définitivement ne dit rien', () => {
    const b = { horaires: h({ nature: 'accueil', sam: [['15:00', '22:00']] }), d: '69' }
    expect(etatDeLaLigne(b, midi, sam)).toBe('Samedi : 15 h – 22 h')
    expect(etatDeLaLigne({ ...b, fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } }, midi, sam)).toBeUndefined()
  })

  it('en anglais', () => {
    choisirLangue('en')
    try {
      expect(etatAuMoment(h({ nature: 'accueil', sam: [['15:00', '22:00']] }), sam)).toBe('Saturday: 15:00 – 22:00')
      expect(etatAuMoment(h({ nature: 'vente', ven: [['17:00', '23:00']] }), soir)).toBe('Tonight, shop: 17:00 – 23:00')
    } finally {
      choisirLangue('fr')
    }
  })
})

describe('S501 (#298, #450) : fermé un jour férié, quand la remarque le dit', () => {
  const avec = (remarque: string, plus: object = {}) => [{ ...accueil, mer: [], remarque, ...plus }] as unknown as H
  // Jeudi de l'Ascension 2026, 19 h à Paris ; le jeudi suivant est ordinaire.
  const ascension = new Date('2026-05-14T17:00:00Z')
  const jeudi = new Date('2026-05-21T17:00:00Z')

  it('CA1 : aux heures d’ouverture, « fermé », avec le nom du jour férié', () => {
    const m = ouvertMaintenant(avec('Fermé les jours fériés.'), ascension)
    expect(m).toEqual({ etat: 'ferme', ferie: 'Ascension' })
    expect(phraseFerme(m)).toBe('fermé aujourd’hui, jour férié (Ascension), d’après la source.')
    expect(phraseFerme({ etat: 'ferme' })).toBe('fermé, d’après les horaires publiés.')
    expect(etatPourLaListe(avec('Fermé les jours fériés.'), ascension)).toBe('Fermé au public maintenant · ouvre demain à 18 h')
  })

  it('CA1 : un jour que la grille ne dit pas, ou sans heures, est fermé aussi ; un jour fermé le dit sans le férié', () => {
    expect(ouvertMaintenant(avec('Fermé les jours fériés.', { jeu: undefined }), ascension)).toEqual({ etat: 'ferme', ferie: 'Ascension' })
    expect(ouvertMaintenant(avec('Fermé les jours fériés.', { jeu: 'heures-non-precisees' }), ascension)).toEqual({ etat: 'ferme', ferie: 'Ascension' })
    expect(ouvertMaintenant(avec('Fermé les jours fériés.', { jeu: [] }), ascension)).toEqual({ etat: 'ferme' })
  })

  it('CA2 : la prochaine ouverture saute le jour férié ; « samedi » et « ce soir » le disent fermé', () => {
    const veille = new Date('2026-05-13T20:00:00Z')
    expect(prochaineOuverture(avec('Fermé les jours fériés.'), veille)).toEqual({ etat: 'connue', jour: 'ven', heure: '18:00', dansJours: 2, sousReserve: false })
    // Un jour férié que la grille ne dit pas est fermé, pas « non précisé ».
    expect(prochaineOuverture(avec('Fermé les jours fériés.', { jeu: undefined }), veille)).toEqual({ etat: 'connue', jour: 'ven', heure: '18:00', dansJours: 2, sousReserve: false })
    expect(ouvertLe(avec('Hors jours fériés.'), { cle: 'sam', mmjj: '08-15', annee: 2026 })).toBe('non')
    expect(ouvertLeSoir(avec('Hors jours fériés.'), { jour: { cle: 'jeu', mmjj: '05-14', annee: 2026 }, des: '18:00' })).toBe('non')
  })

  it('CA2 : le seul jour ouvert de la semaine est férié : la prochaine ouverture dit sa date (Quentovic, revue adverse)', () => {
    const seul = [{ nature: 'accueil', ven: [['15:00', '19:00']], sam: [], dim: [], lun: [], mar: [], mer: [], jeu: [], remarque: 'Fermée les jours fériés.', source: 'https://exemple.fr', verifieLe: '2026-12-01' }] as unknown as H
    // Le jeudi 31 décembre : demain est férié, le vendredi 8 est dans 8 jours.
    const veille = new Date('2026-12-31T11:00:00Z')
    expect(phraseProchaine(seul, 'accueil', veille)).toBe('Prochaine ouverture : vendredi 8 janvier à 15 h.')
    expect(etatPourLaListe(seul, veille)).toBe('Fermé au public maintenant · ouvre vendredi 8 janvier à 15 h')
    // Vendredi 18 décembre au soir : le 25 et le 1er janvier sont deux vendredis fériés de suite.
    expect(phraseProchaine(seul, 'accueil', new Date('2026-12-18T19:00:00Z'))).toBe('Prochaine ouverture : vendredi 8 janvier à 15 h.')
    const sansHeures = [{ ...seul[0], ven: 'heures-non-precisees' }] as unknown as H
    expect(phraseProchaine(sansHeures, 'accueil', veille)).toBe('Prochain jour ouvert : vendredi 8 janvier, heures non précisées par la source.')
    // Sans jour férié sauté, la recherche s'arrête toujours à une semaine.
    expect(prochaineOuverture([{ ...seul[0], ven: [] }], veille)).toEqual({ etat: 'inconnue' })
  })

  it('CA6 : « le dimanche et les jours fériés » ne suffit pas quand la grille ouvre le dimanche', () => {
    const dimanche = { cle: 'dim', mmjj: '05-24', annee: 2026 } as const
    expect(ouvertLe(avec('Fermé le dimanche et les jours fériés.', { dim: [['10:00', '12:00']] }), dimanche)).toBe('sous-reserve')
    expect(ouvertLe(avec('Fermé le week-end et les jours fériés.'), { cle: 'jeu', mmjj: '05-21', annee: 2026 })).toBe('sous-reserve')
    expect(ouvertLeSoir(avec('Fermé les jours fériés.'), { jour: { cle: 'jeu', mmjj: '05-21', annee: 2026 }, des: '18:00' })).toBe('oui')
  })

  it('CA3 : un créneau de nuit suit le jour où il a commencé', () => {
    const nuit = avec('Fermé les jours fériés.', { mar: [['20:00', '02:00']], mer: [['20:00', '02:00']] })
    // Mercredi 11 novembre, 1 h : commencé le mardi, ordinaire.
    expect(ouvertMaintenant(nuit, new Date('2026-11-11T00:00:00Z'))).toMatchObject({ jusqua: '02:00' })
    // Jeudi 12 novembre, 1 h : aurait commencé le 11, férié.
    expect(ouvertMaintenant(nuit, new Date('2026-11-12T00:00:00Z')).etat).toBe('ferme')
  })

  it('CA1 : le jour férié d’Alsace-Moselle ne ferme que là', () => {
    const saintEtienne = { cle: 'sam', mmjj: '12-26', annee: 2026 } as const
    expect(ouvertLe(avec('Fermé les jours fériés.'), saintEtienne, 'accueil', '67')).toBe('non')
    expect(ouvertLe(avec('Fermé les jours fériés.'), saintEtienne, 'accueil', '69')).toBe('oui')
    const h = avec('Fermé les jours fériés.', { sam: [['15:00', '02:00']] })
    const seize = new Date('2026-12-26T15:00:00Z')
    expect(ouvertMaintenant(h, seize, 'accueil', '67')).toEqual({ etat: 'ferme', ferie: 'Saint-Étienne' })
    expect(ouvertMaintenant(h, seize, 'accueil', '69').etat).toBe('ouvert')
    // Dimanche 27, 1 h : le créneau du 26 n'a pas eu lieu en Alsace.
    expect(ouvertMaintenant(h, new Date('2026-12-27T00:00:00Z'), 'accueil', '67').etat).toBe('ferme')
    expect(ouvertLeSoir(h, { jour: saintEtienne, des: '18:00' }, 'accueil', '67')).toBe('non')
    // Vendredi 25 au soir : Noël et le 26 sautés, le jeudi 31 rouvre.
    expect(prochaineOuverture(h, new Date('2026-12-25T21:00:00Z'), 'accueil', '67')).toMatchObject({ jour: 'jeu', dansJours: 6 })
  })

  it('CA4 : sur toutes les remarques de `data/`, qui ferme un jour férié, et qui parle des fériés sans fermer', () => {
    const remarques = [...new Set((brutes as unknown as Brasserie[]).flatMap((b) => (b.horaires ?? []).flatMap((x) => (x.remarque === undefined ? [] : [x.remarque]))))]
    const ferme = (remarque: string) => ouvertLe(avec(remarque), { cle: 'jeu', mmjj: '05-14', annee: 2026 }) === 'non'
    const parlent = remarques.filter((r) => /f[ée]ri[ée]/i.test(r))
    expect(parlent.length).toBeGreaterThan(10)
    const parVacances = 'Pendant les vacances scolaires : du lundi au samedi, sauf jours fériés. Bar à ces horaires et sur demande.'
    // Celles qui ne ferment pas se lisent une à une : une remarque nouvelle qui s'y ajoute se relit.
    expect(parlent.filter((r) => !ferme(r)).sort()).toEqual([
      'Café-restaurant : ouvert du vendredi au dimanche et les jours fériés.',
      'Horaires d\'ouverture du restaurant, service continu ; veille de jour férié : 11h30 à 00h15.',
      'La boutique. Jours fériés et fermetures ponctuelles : la brasserie invite à consulter ses annonces ou à appeler.',
      'Ouvertures ponctuelles lors de fêtes, jours fériés ou animations, annoncées sur la page du brewpub.',
      parVacances,
    ])
    // « Seulement le premier samedi de chaque mois » ferme aussi le 14, mais pas parce qu'il est férié (S616).
    expect(remarques.filter((r) => ferme(r) && !parlent.includes(r) && !/^seulement le premier/i.test(r))).toEqual([])
    expect(ferme('Fermé le dimanche, ouvert les jours fériés.')).toBe(false)
    // Une exception écrite pour les vacances ne vaut pas toute l'année (La Franche).
    expect(ferme('Pendant les vacances scolaires : du lundi au samedi, sauf jours fériés.')).toBe(false)
  })

  it('CA5 : « fermé le 25 décembre » ferme ce jour-là seulement', () => {
    const h = avec('Fermé le 25 décembre.')
    expect(ouvertLe(h, { cle: 'ven', mmjj: '12-25', annee: 2026 })).toBe('non')
    expect(ouvertLe(h, { cle: 'jeu', mmjj: '05-14', annee: 2026 })).toBe('sous-reserve')
  })

  it('CA6 : une remarque qui ne dit que cela ne met plus un jour ordinaire sous réserve ; une remarque qui dit plus, si', () => {
    for (const r of ['Fermé les jours fériés.', 'Hors jours fériés.', 'fermée le dimanche et les jours fériés', 'Fermé le 25 décembre.', 'Fermé les jours fériés, même tombant un week-end.']) expect(ouvertMaintenant(avec(r), jeudi), r).toEqual({ etat: 'ouvert', jusqua: '21:30' })
    for (const r of ['TapRoom ; fermé les jours fériés.', 'Fermée les jours fériés et pendant les fêtes de fin d’année.']) expect(ouvertMaintenant(avec(r), jeudi), r).toEqual({ etat: 'sous-reserve', jusqua: '21:30', remarque: true })
  })
})

describe('S616 (#450) : « seulement le premier samedi de chaque mois »', () => {
  const REMARQUE = 'Seulement le premier samedi de chaque mois ; sur rendez-vous les autres jours (office de tourisme).'
  const h = [{ nature: 'vente' as const, sam: [['09:00', '12:00'] as [string, string]], remarque: REMARQUE, source: 'https://exemple.fr', verifieLe: '2026-12-27' }]

  it('CA3 : fermé les autres samedis, ouvert le premier', () => {
    // Samedi 6 février 2027, puis samedi 13, à 10 h (Paris).
    expect(ouvertMaintenant(h, new Date('2027-02-06T09:00:00Z'), 'vente').etat).toBe('sous-reserve')
    expect(ouvertMaintenant(h, new Date('2027-02-13T09:00:00Z'), 'vente').etat).toBe('ferme')
    expect(ouvertLe(h, { cle: 'sam', mmjj: '02-13', annee: 2027 }, 'vente')).toBe('non')
    expect(ouvertLe(h, { cle: 'sam', mmjj: '02-06', annee: 2027 }, 'vente')).toBe('sous-reserve')
  })

  it('CA3 : la prochaine ouverture est le premier samedi du mois suivant, avec sa date', () => {
    expect(prochaineOuverture(h, new Date('2027-02-06T15:00:00Z'), 'vente')).toMatchObject({ etat: 'connue', jour: 'sam', date: '03-06', heure: '09:00' })
  })

  it('« ouvert aussi le 1er samedi » ne ferme rien', () => {
    const aussi = [{ ...h[0], remarque: 'Ouvert aussi le 1er samedi de chaque mois, de 10h30 à 13h.' }]
    expect(ouvertMaintenant(aussi, new Date('2027-02-13T09:00:00Z'), 'vente').etat).toBe('sous-reserve')
  })
})

describe('S814 : une fermeture seule n’est pas des horaires', () => {
  const ferme = { nature: 'accueil', lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [], periode: { du: '12-30', au: '01-04' }, jusquau: '2027-01-04', source: 'https://exemple.fr/', verifieLe: '2026-12-31' } as const
  const horaires = [ferme] as unknown as Parameters<typeof blocDuJour>[0]

  it('pendant la fermeture, elle décide', () => {
    expect(blocDuJour(horaires, 'accueil', '2027-01-02').bloc).toBeDefined()
  })

  it.each(['2027-01-05', '2027-12-31', '2028-06-01'])('le %s, ni « hors saison » ni horaires périmés', (date) => {
    expect(blocDuJour(horaires, 'accueil', date)).toEqual({ horsPeriode: false })
  })
})
