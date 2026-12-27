import { describe, expect, it } from 'vitest'
import { etatDuCarnet } from '../../src/core/etat-du-carnet'
import type { Brasserie } from '../../src/core/schema'
import { momentDemande } from '../../src/core/recherche'
import { LIGNES_REELLES } from './lignes-reelles'

/** S721 (#531) : le carnet suit « Quand ? », et ne se tait plus devant une grille. */
const VENDREDI = new Date('2026-10-16T13:00:00Z')
const base = (LIGNES_REELLES as unknown as Brasserie[])[0]
const grille = (jours: Record<string, unknown>): Brasserie => ({
  ...base,
  horaires: [{ nature: 'accueil', source: 'https://exemple.fr/', verifieLe: '2026-10-01', ...jours }] as unknown as Brasserie['horaires'],
})
const samedi = momentDemande('sam', VENDREDI)

describe('etatDuCarnet', () => {
  it('avec un moment, dit les horaires de ce moment', () => {
    expect(etatDuCarnet(grille({ sam: [['15:00', '19:00']] }), VENDREDI, samedi)).toBe('Samedi : 15 h – 19 h')
  })
  it('« maintenant » et « peu importe » disent l’état de maintenant', () => {
    const b = grille({ ven: [['10:00', '19:00']] })
    expect(etatDuCarnet(b, VENDREDI, momentDemande('maintenant', VENDREDI))).toBe(etatDuCarnet(b, VENDREDI, undefined))
  })
  it('une grille muette sur le moment renvoie à la fiche, au lieu de rien', () => {
    expect(etatDuCarnet(grille({ lun: [['15:00', '19:00']] }), VENDREDI, samedi)).toBe('Horaires à lire dans la fiche')
  })
  it('sans grille ni note qui en cite, ni fermée : rien', () => {
    expect(etatDuCarnet({ ...base, horaires: undefined, note: 'Une brasserie.' }, VENDREDI, samedi)).toBeUndefined()
    expect(etatDuCarnet({ ...grille({}), fermee: { source: 'https://exemple.fr/', verifieLe: '2026-10-01' } }, VENDREDI, samedi)).toBeUndefined()
  })
})
