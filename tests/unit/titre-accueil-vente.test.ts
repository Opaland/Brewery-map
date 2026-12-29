import { describe, expect, it } from 'vitest'
import { phraseDesFetes, phraseFerieDuGroupe, titreDuGroupe, momentDemande, type Resultat } from '../../src/core/recherche'
import type { Brasserie } from '../../src/core/schema'

const source = 'https://exemple.test/'
const bloc = (nature: 'accueil' | 'vente') => ({ nature, ven: [['10:00', '18:00']], sam: [['10:00', '18:00']], source, verifieLe: '2026-12-01' })
const fiche = (natures: ('accueil' | 'vente')[], d = '69'): Resultat => ({
  brasserie: { n: 'Essai', c: 'Lyon', d, cat: 1, lat: 45.76, lon: 4.83, horaires: natures.map(bloc) } as unknown as Brasserie,
  groupe: 'ouvertes',
})
const BAR = fiche(['accueil'])
const BOUTIQUE = fiche(['vente'])
const moment = (quand: 'maintenant' | 'soir' | 'sam', iso: string) => {
  const m = momentDemande(quand, new Date(iso))
  if (m === undefined) throw new Error('moment')
  return m
}
// Vendredi 11 décembre 2026, midi à Paris.
const VENDREDI = '2026-12-11T11:00:00Z'

describe('S743 (#552) : « accueil ou vente » quand le groupe a une ouverte par la vente seule', () => {
  it('CA1 : maintenant, ce soir, samedi', () => {
    for (const quand of ['maintenant', 'soir', 'sam'] as const) {
      // Ce soir se juge dès 18 h : la grille s'arrête à 18 h, on allonge.
      const soir = (r: Resultat): Resultat => ({ ...r, brasserie: { ...r.brasserie, horaires: r.brasserie.horaires?.map((b) => ({ ...b, ven: [['10:00', '23:00']] })) } })
      const titre = titreDuGroupe('ouvertes', moment(quand, VENDREDI), [soir(BAR), soir(BOUTIQUE)])
      expect(titre, quand).toMatch(/, accueil ou vente$/)
    }
  })

  it('CA1 : bar dit fermé, boutique ouverte', () => {
    const r = fiche(['accueil', 'vente'])
    const ferme: Resultat = { ...r, brasserie: { ...r.brasserie, horaires: [{ ...bloc('accueil'), ven: [] }, bloc('vente')] } as unknown as Brasserie }
    expect(titreDuGroupe('ouvertes', moment('maintenant', VENDREDI), [ferme])).toBe('Ouvertes maintenant, accueil ou vente')
  })

  it('CA2 : toutes par l’accueil, et les autres groupes : inchangé', () => {
    expect(titreDuGroupe('ouvertes', moment('maintenant', VENDREDI), [BAR, fiche(['accueil', 'vente'])])).toBe('Ouvertes maintenant')
    expect(titreDuGroupe('inconnus', moment('maintenant', VENDREDI), [BOUTIQUE])).toBe('Horaires inconnus pour ce moment')
  })
})

describe('S744 (#552) : un jour férié, une phrase en tête du groupe', () => {
  // Vendredi 1er janvier 2027, midi à Paris.
  const JOUR_DE_L_AN = '2027-01-01T11:00:00Z'

  it('CA1 : le jour est nommé', () => {
    expect(phraseFerieDuGroupe(moment('maintenant', JOUR_DE_L_AN), [BAR, BOUTIQUE])).toBe(
      'Jour de l’an, jour férié : les horaires de ces brasseries sont sous réserve, à confirmer avant de venir.',
    )
    // « Samedi » demandé la veille de Noël 2027 : le 25 décembre est un samedi.
    expect(phraseFerieDuGroupe(moment('sam', '2027-12-24T11:00:00Z'), [BAR])).toContain('Noël, jour férié')
  })

  it('CA2 : un jour ordinaire, rien', () => {
    expect(phraseFerieDuGroupe(moment('maintenant', VENDREDI), [BAR])).toBeUndefined()
    expect(phraseFerieDuGroupe(moment('sam', VENDREDI), [BAR])).toBeUndefined()
  })

  it('CA3 : le 26 décembre ne vaut qu’en Alsace-Moselle', () => {
    // « Samedi », demandé le vendredi 25 décembre 2026 : le 26.
    const m = moment('sam', '2026-12-25T11:00:00Z')
    expect(phraseFerieDuGroupe(m, [BAR])).toBeUndefined()
    expect(phraseFerieDuGroupe(m, [BAR, fiche(['accueil'], '67')])).toBe(
      'Saint-Étienne, jour férié : les horaires de certaines brasseries sont sous réserve, à confirmer avant de venir.',
    )
  })
})

describe('S786 (#614) : du 24 décembre au 3 janvier, une phrase prévient', () => {
  const PHRASE = 'Pendant les fêtes, beaucoup ferment sans l’annoncer : appelez avant.'
  it('CA1 : le premier et le dernier jour, à l’heure de Paris', () => {
    // 0 h 30 à Paris le 24 ; 23 h 30 à Paris le 3.
    expect(phraseDesFetes(moment('maintenant', '2026-12-23T23:30:00Z'))).toBe(PHRASE)
    expect(phraseDesFetes(moment('maintenant', '2027-01-03T22:30:00Z'))).toBe(PHRASE)
    expect(phraseDesFetes(moment('soir', '2026-12-31T11:00:00Z'))).toBe(PHRASE)
  })
  it('CA2 : la veille et le lendemain, rien', () => {
    expect(phraseDesFetes(moment('maintenant', '2026-12-23T22:30:00Z'))).toBeUndefined()
    expect(phraseDesFetes(moment('maintenant', '2027-01-03T23:30:00Z'))).toBeUndefined()
  })
  it('CA2 : le jour visé compte, pas celui où l’on demande', () => {
    // Le lundi 21 décembre 2026, « samedi » est le 26 ; le lundi 28, le 2 janvier.
    expect(phraseDesFetes(moment('sam', '2026-12-21T11:00:00Z'))).toBe(PHRASE)
    expect(phraseDesFetes(moment('sam', '2026-12-28T11:00:00Z'))).toBe(PHRASE)
    // Le dimanche 3 janvier 2027, « samedi » est le 9.
    expect(phraseDesFetes(moment('sam', '2027-01-03T11:00:00Z'))).toBeUndefined()
  })
})
