import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { etatPourLaListe, natureEnTete, ouvertMaintenant, phraseEtatInconnu, type Horaires } from '../../src/core/horaires'
import type { Brasserie } from '../../src/core/schema'
import { EnBref } from '../../src/EnBref'
import { LIGNES_REELLES } from './lignes-reelles'

const SOURCE = { source: 'https://exemple.test/', verifieLe: '2026-12-01' }
/** La Brasserie Artisanale du Léman, telle que Hugo l'a lue (#286). */
const LEMAN = [
  { nature: 'vente', lun: [['14:00', '18:00']], mar: [['14:00', '18:00']], mer: [['14:00', '19:00']], jeu: [['14:00', '19:00']], ven: [['14:00', '19:00']], ...SOURCE },
  { nature: 'accueil', mer: [['17:00', '21:00']], jeu: [['17:00', '21:00']], ven: [['17:00', '21:00']], ...SOURCE },
] as unknown as Horaires
const ACCUEIL = LEMAN.filter((b) => b.nature === 'accueil')
const REMARQUE = [{ ...ACCUEIL[0], remarque: 'Bar d’été de mi-mai à fin août.' }] as unknown as Horaires
// Janvier 2027 : le 9 est un samedi, le 11 un lundi (heure d'hiver, UTC + 1).
const SAMEDI = new Date('2027-01-09T14:00:00Z')
const LUNDI = new Date('2027-01-11T15:00:00Z')

const enBref = (horaires: Horaires, maintenant: Date) =>
  renderToStaticMarkup(createElement(EnBref, { brasserie: { ...LIGNES_REELLES[0], horaires } as unknown as Brasserie, maintenant }))

describe('S601 (#286) : un jour que la source ne dit pas', () => {
  it('CA1 : la fiche dit que le jour n’est pas dit, puis la prochaine ouverture connue', () => {
    const m = ouvertMaintenant(ACCUEIL, SAMEDI)
    expect(m.etat).toBe('inconnu')
    expect(phraseEtatInconnu(m, ACCUEIL, 'accueil', SAMEDI)).toBe(
      'la source ne dit pas les heures de ce jour. Prochaine ouverture connue : mercredi à 17 h.',
    )
    expect(phraseEtatInconnu(m, REMARQUE, 'accueil', SAMEDI)).toBe(
      'la source ne dit pas les heures de ce jour. Prochaine ouverture connue : mercredi à 17 h, sous réserve.',
    )
    expect(enBref(ACCUEIL, SAMEDI)).toContain('Prochaine ouverture connue : mercredi à 17 h.')
  })

  it('CA1 : un créneau un jour férié garde sa réserve', () => {
    // Le 1er janvier 2027 est un vendredi ; mercredi 30 décembre, rien n'est dit.
    const vendredi = [{ nature: 'accueil', ven: [['17:00', '21:00']], ...SOURCE }] as unknown as Horaires
    const mercredi = new Date('2026-12-30T14:00:00Z')
    expect(phraseEtatInconnu(ouvertMaintenant(vendredi, mercredi), vendredi, 'accueil', mercredi)).toMatch(
      /Prochaine ouverture connue : vendredi à 17 h, sous réserve \(.+, jour férié\)\.$/,
    )
  })

  it('CA2 : la ligne de la liste la dit aussi, sans dire « fermé »', () => {
    expect(etatPourLaListe(ACCUEIL, SAMEDI)).toBe('Aujourd’hui non précisé · ouverture connue : mercredi à 17 h')
    expect(etatPourLaListe(REMARQUE, SAMEDI)).toBe('Aujourd’hui non précisé · ouverture connue : mercredi à 17 h, à vérifier dans la fiche')
    const vente = LEMAN.filter((b) => b.nature === 'vente')
    expect(etatPourLaListe(vente, SAMEDI)).toBe('Aujourd’hui non précisé · vente connue : lundi à 14 h')
  })

  it('CA5 : la vente qui vient plus tôt que l’accueil passe devant, sur la ligne (Hugo)', () => {
    const lundiMatin = new Date('2027-01-11T10:00:00Z')
    expect(etatPourLaListe(LEMAN, lundiMatin)).toBe('Vente fermée maintenant · ouvre aujourd’hui à 14 h')
    expect(etatPourLaListe(LEMAN, SAMEDI)).toBe('Aujourd’hui non précisé · vente connue : lundi à 14 h')
    const accueilAvant = LEMAN.map((b) => (b.nature === 'accueil' ? { ...b, dim: [['10:00', '12:00']] } : b)) as unknown as Horaires
    expect(etatPourLaListe(accueilAvant, SAMEDI)).toBe('Aujourd’hui non précisé · ouverture connue : demain à 10 h')
  })

  it('CA6 : ouvert aujourd’hui sans heures : la ligne le dit, elle ne renvoie pas à plus tard (Hugo)', () => {
    const sam = [{ ...ACCUEIL[0], sam: 'heures-non-precisees' }] as unknown as Horaires
    expect(etatPourLaListe(sam, SAMEDI)).toBe('Ouvert aujourd’hui, heures non précisées')
    expect(phraseEtatInconnu(ouvertMaintenant(sam, SAMEDI), sam, 'accueil', SAMEDI)).toBe('ouvert aujourd’hui, d’après la source, qui ne dit pas à quelles heures.')
    expect(etatPourLaListe([{ ...sam[0], remarque: 'Le soir seulement.' }], SAMEDI)).toBe('Ouvert aujourd’hui, heures non précisées, à vérifier dans la fiche')
  })

  it('CA3 : hors saison, grille périmée ou sans créneau : rien de plus', () => {
    const ete = [{ ...ACCUEIL[0], periode: { du: '06-01', au: '08-31' } }] as unknown as Horaires
    const perimee = [{ ...ACCUEIL[0], jusquau: '2026-12-31' }] as unknown as Horaires
    expect(etatPourLaListe(ete, SAMEDI)).toBeUndefined()
    expect(etatPourLaListe(perimee, SAMEDI)).toBeUndefined()
    expect(phraseEtatInconnu(ouvertMaintenant(ete, SAMEDI), ete, 'accueil', SAMEDI)).toBe('la source ne publie pas d’horaires pour cette période de l’année.')
    expect(phraseEtatInconnu(ouvertMaintenant(perimee, SAMEDI), perimee, 'accueil', SAMEDI)).toBe('la source ne donnait ses horaires que jusqu’au 31 décembre 2026.')
    const ferme = [{ nature: 'accueil', dim: [], ...SOURCE }] as unknown as Horaires
    expect(etatPourLaListe(ferme, SAMEDI)).toBeUndefined()
    expect(phraseEtatInconnu(ouvertMaintenant(ferme, SAMEDI), ferme, 'accueil', SAMEDI)).toBe('la source ne dit pas les heures de ce jour.')
  })

  it('CA3 : un jour ouvert sans heures s’annonce comme tel dans la fiche, pas sur la ligne', () => {
    const jeudi = [{ nature: 'accueil', jeu: 'heures-non-precisees', ...SOURCE }] as unknown as Horaires
    expect(phraseEtatInconnu(ouvertMaintenant(jeudi, SAMEDI), jeudi, 'accueil', SAMEDI)).toContain('Prochain jour ouvert connu : jeudi')
    expect(etatPourLaListe(jeudi, SAMEDI)).toBeUndefined()
  })

  it('CA4 : la vente ouverte passe devant un accueil inconnu, pas devant un accueil fermé', () => {
    expect(natureEnTete(LEMAN, LUNDI)).toBe('vente')
    expect(enBref(LEMAN, LUNDI)).toContain('vente : ouvert jusqu’à 18 h')
    // Samedi, aucune des deux ne répond : l'accueil garde sa place.
    expect(natureEnTete(LEMAN, SAMEDI)).toBe('accueil')
    const accueilFerme = LEMAN.map((b) => (b.nature === 'accueil' ? { ...b, lun: [] } : b))
    expect(natureEnTete(accueilFerme, LUNDI)).toBe('accueil')
  })
})
