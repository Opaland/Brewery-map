import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { pagesDepartements } from '../../build/pages-departements'
import { exportCsv } from '../../src/core/donnees-ouvertes'
import { pageDeBrasserie } from '../../src/core/pages'
import { CHAMPS_COMPLETUDE } from '../../src/core/completude'
import { horairesSurLaPage } from '../../src/core/curation'
import { aDesHoraires, fermetureDatee } from '../../src/core/fermetures'
import { ceQuiManque } from '../../src/core/fiche'
import { etatPourLaListe, phraseFermeture, phraseProchaine, type Horaires as H } from '../../src/core/horaires'
import type { Brasserie } from '../../src/core/schema'
import { Horaires } from '../../src/Horaires'
import { LIGNES_REELLES } from './lignes-reelles'

const src = { source: 'https://exemple.fr/', verifieLe: '2026-12-27' }
const TOUT_FERME = { lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [] }
const janvier = { nature: 'vente', ...TOUT_FERME, periode: { du: '01-01', au: '01-31' }, ...src }
const reste = { nature: 'vente', ven: [['10:00', '19:00']], periode: { du: '02-01', au: '12-31' }, ...src }
const RHUYS = [reste, janvier] as unknown as H
const GABRIEL = [{ nature: 'accueil', ...TOUT_FERME, periode: { du: '10-01', au: '06-30' }, ...src }] as unknown as H
const fiche = (horaires: H) => ({ ...LIGNES_REELLES[0], id: 'x', note: 'Une note.', horaires }) as unknown as Brasserie

describe('une fermeture datée (S558, #302)', () => {
  it('se reconnaît à ses sept jours fermés et à sa période', () => {
    expect(fermetureDatee(janvier as unknown as H[number])).toEqual({ du: '01-01', au: '01-31' })
    expect(fermetureDatee(reste as unknown as H[number])).toBeUndefined()
    expect(fermetureDatee({ ...janvier, dim: undefined })).toBeUndefined()
    // Fermée toute l'année sans période : ce n'est pas une fermeture datée.
    expect(fermetureDatee({ ...janvier, periode: undefined })).toBeUndefined()
  })

  it('la ligne dit jusqu’à quand (CA1)', () => {
    expect(etatPourLaListe(RHUYS, new Date('2027-01-08T10:00:00Z'))).toBe('Vente fermée maintenant · fermeture jusqu’au 31 janvier')
    expect(etatPourLaListe(GABRIEL, new Date('2027-01-09T14:00:00Z'))).toBe('Fermé au public maintenant · fermeture jusqu’au 30 juin')
    // À sept jours de la réouverture, la prochaine ouverture.
    expect(etatPourLaListe(RHUYS, new Date('2027-01-31T10:00:00Z'))).toBe('Vente fermée maintenant · ouverture connue : vendredi à 10 h')
    // Hors de la fermeture, rien n'est su : la ligne se tait.
    expect(etatPourLaListe(GABRIEL, new Date('2027-07-10T14:00:00Z'))).toBeUndefined()
  })

  it('la veille de la fermeture, la phrase la dit au lieu de « ne dit pas quand elle rouvre »', () => {
    expect(phraseProchaine(RHUYS, 'vente', new Date('2027-01-08T10:00:00Z'))).toBe('La source annonce une fermeture du 1er janvier au 31 janvier.')
    // Vendredi 31 décembre 2027, 20 h : fermé, et la fermeture commence demain.
    const complet = [{ ...reste, ...TOUT_FERME, ven: [['10:00', '19:00']] }, janvier] as unknown as H
    expect(phraseProchaine(complet, 'vente', new Date('2027-12-31T19:00:00Z'))).toBe('La source annonce une fermeture du 1er janvier au 31 janvier.')
    expect(etatPourLaListe(complet, new Date('2027-12-31T19:00:00Z'))).toBe('Vente fermée maintenant · fermeture jusqu’au 31 janvier')
  })

  it('la fiche et la page publique la disent en une phrase (CA2)', () => {
    const html = renderToStaticMarkup(createElement(Horaires, { brasserie: fiche(RHUYS), maintenant: new Date('2027-03-01T10:00:00Z') }))
    expect(html).toContain('Vente fermée du 1er janvier au 31 janvier, d’après la source.')
    expect(html.match(/<table>/g)).toHaveLength(1)
    const page = pageDeBrasserie(fiche(RHUYS), 'x')
    expect(page).toContain('Vente fermée du 1er janvier au 31 janvier')
    expect(page.match(/<table>/g)).toHaveLength(1)
  })

  it('un seul jour : « le 25 décembre » (revue adverse, Pays Welche)', () => {
    const noel = { ...janvier, periode: { du: '12-25', au: '12-25' } } as unknown as H[number]
    expect(phraseFermeture(noel)).toBe('Vente fermée le 25 décembre, d’après la source.')
  })

  it('la page du département garde la remarque et la source (revue adverse, Pietra)', () => {
    const b = { ...fiche([{ ...janvier, remarque: 'Sauf pour les groupes.' }] as unknown as H), d: '56' }
    const page = pagesDepartements([b]).map((p) => p.contenu).join('')
    expect(page).toContain('Vente fermée du 1er janvier au 31 janvier, d’après la source. Remarque : Sauf pour les groupes.')
    expect(page).toContain('leur source</a>')
  })

  it('l’export public ne la compte pas comme des horaires', () => {
    expect(exportCsv([fiche(GABRIEL)])).toContain(',non,')
    expect(exportCsv([fiche(RHUYS)])).toContain(',oui,')
  })

  it('une fermeture seule laisse les horaires à trouver (CA3)', () => {
    expect(aDesHoraires({ horaires: RHUYS })).toBe(true)
    expect(aDesHoraires({ horaires: GABRIEL })).toBe(false)
    expect(aDesHoraires({})).toBe(false)
    expect(ceQuiManque(fiche(GABRIEL))).toContain('horaires')
    expect(ceQuiManque(fiche(RHUYS))).not.toContain('horaires')
    const present = CHAMPS_COMPLETUDE.find((c) => c.champ === 'horaires')?.present
    expect([present?.(fiche(GABRIEL)), present?.(fiche(RHUYS))]).toEqual([false, true])
  })

  it('le contrôle déduit la saison de la fermeture lue sur la page, et rien d’autre (CA4)', () => {
    const page = 'Vendredi : 10h à 19h. Fermé en janvier'
    expect(horairesSurLaPage(janvier, page, [reste])).toEqual([])
    expect(horairesSurLaPage(reste, page, [janvier])).toEqual([])
    expect(horairesSurLaPage(reste, page)).toEqual(['période 02-01 → 12-31'])
    // Un trou d'un jour entre les deux : la borne n'est plus déduite.
    expect(horairesSurLaPage({ ...reste, periode: { du: '02-02', au: '12-31' } }, page, [janvier])).toEqual(['période 02-02 → 12-31'])
    // La fermeture elle-même absente de la page n'établit rien.
    expect(horairesSurLaPage(reste, 'Vendredi : 10h à 19h', [janvier])).toEqual(['période 02-01 → 12-31'])
    // « ao&ucirc;t » : le mois se lit dans une page aux accents codés (Les Papas Brasseurs).
    expect(horairesSurLaPage({ ...janvier, periode: { du: '08-01', au: '08-27' } }, 'du 01 au 27 ao&ucirc;t')).toEqual([])
    // Une autre nature non plus.
    expect(horairesSurLaPage(reste, page, [{ ...janvier, nature: 'accueil' }])).toEqual(['période 02-01 → 12-31'])
  })
})
