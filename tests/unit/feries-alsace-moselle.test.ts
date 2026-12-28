import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { etatDeLaLigne, ouvertLe, ouvertMaintenant, phraseProchaine, phraseSousReserve } from '../../src/core/horaires'
import type { Brasserie } from '../../src/core/schema'
import { EnBref } from '../../src/EnBref'
import { Horaires } from '../../src/Horaires'
import { choisirLangue } from '../../src/i18n'
import { LIGNES_REELLES } from './lignes-reelles'

/**
 * S429 (#448, persona Hugo) : une fiche vendue le samedi matin, comme La
 * Houblonnière (Wingersheim, Bas-Rhin), un 26 décembre.
 */
const base = LIGNES_REELLES[0] as unknown as Brasserie
const fiche = (d: string): Brasserie => ({
  ...base,
  d,
  fermee: undefined,
  horaires: [
    {
      nature: 'vente',
      ven: [['17:00', '19:00']],
      sam: [['09:00', '12:00']],
      source: 'https://www.visit.alsace/x',
      verifieLe: '2026-12-25',
    },
  ],
})
// Samedi 26/12/2026, 10 h à Paris (UTC+1).
const SAINT_ETIENNE = new Date('2026-12-26T09:00:00Z')
// Vendredi 25/12/2026, 20 h à Paris.
const NOEL_SOIR = new Date('2026-12-25T19:00:00Z')

describe('S429 (#448) : le 26 décembre en Alsace-Moselle', () => {
  it('CA7 : en anglais, la ligne de liste ne renvoie pas à une note absente (persona Hugo)', () => {
    choisirLangue('en')
    try {
      expect(etatDeLaLigne(fiche('67'), SAINT_ETIENNE)).toBe('Sales open now, until 12:00, subject to change')
    } finally {
      choisirLangue('fr')
    }
  })

  it('CA2 : la ligne de liste dit « sous réserve » dans le Bas-Rhin, pas à Paris', () => {
    expect(etatDeLaLigne(fiche('67'), SAINT_ETIENNE)).toBe('Vente ouverte maintenant, jusqu’à 12 h, sous réserve')
    expect(etatDeLaLigne(fiche('75'), SAINT_ETIENNE)).toBe('Vente ouverte maintenant, jusqu’à 12 h')
  })

  it('CA3 : la phrase du moment nomme la Saint-Étienne', () => {
    const b = fiche('67')
    const m = ouvertMaintenant(b.horaires, SAINT_ETIENNE, 'vente', b.d)
    expect(m.etat).toBe('sous-reserve')
    expect(phraseSousReserve(m)).toContain('Saint-Étienne')
  })

  it('CA4 : la veille au soir, la prochaine ouverture est dite sous réserve', () => {
    const b = fiche('68')
    expect(phraseProchaine(b.horaires ?? [], 'vente', NOEL_SOIR, b.d)).toBe(
      'Prochaine ouverture : demain à 9 h, sous réserve (Saint-Étienne, jour férié).',
    )
    expect(phraseProchaine(b.horaires ?? [], 'vente', NOEL_SOIR, '75')).toBe('Prochaine ouverture : demain à 9 h.')
  })

  it('CA5 : « samedi » la compte, sous réserve', () => {
    const b = fiche('57')
    expect(ouvertLe(b.horaires, { cle: 'sam', mmjj: '12-26', annee: 2026 }, 'vente', b.d)).toBe('sous-reserve')
    expect(ouvertLe(b.horaires, { cle: 'sam', mmjj: '12-26', annee: 2026 }, 'vente', '75')).toBe('oui')
  })

  it('CA6 : « En bref » et le tableau des horaires reçoivent le département de la fiche', () => {
    const vue = (b: Brasserie, maintenant: Date) =>
      renderToStaticMarkup(
        createElement(Fragment, null, createElement(EnBref, { brasserie: b, maintenant }), createElement(Horaires, { brasserie: b, maintenant })),
      ).replace(/<[^>]+>/g, '')
    expect(vue(fiche('67'), SAINT_ETIENNE)).toContain('Saint-Étienne')
    expect(vue(fiche('75'), SAINT_ETIENNE)).not.toContain('Saint-Étienne')
    expect(vue(fiche('67'), NOEL_SOIR)).toContain('sous réserve (Saint-Étienne, jour férié)')
  })

  it('CA6 : le tableau des horaires, pour la nature qui n’est pas en tête (revue adverse S429)', () => {
    // Accueil ouvert et en tête, dit par « En bref » ; la vente l'est par le tableau (S312 ; bar fermé, « En bref » dirait les deux, S742).
    const deux = (d: string): Brasserie => {
      const b = fiche(d)
      const vente = b.horaires?.[0]
      return {
        ...b,
        horaires: [{ nature: 'accueil', ven: [['00:00', '00:00']], sam: [['00:00', '00:00']], source: 'https://www.visit.alsace/x', verifieLe: '2026-12-25' }, ...(vente ? [vente] : [])],
      }
    }
    const tableau = (b: Brasserie, maintenant: Date) =>
      renderToStaticMarkup(createElement(Horaires, { brasserie: b, maintenant })).replace(/<[^>]+>/g, '')
    expect(tableau(deux('67'), SAINT_ETIENNE)).toContain('jour férié (Saint-Étienne)')
    expect(tableau(deux('75'), SAINT_ETIENNE)).not.toContain('Saint-Étienne')
    expect(tableau(deux('67'), NOEL_SOIR)).toContain('sous réserve (Saint-Étienne, jour férié)')
  })
})

describe('S616 (#448) : le Vendredi saint, férié dans une partie des communes', () => {
  // Vendredi 26 mars 2027, 18 h à Paris (UTC+1).
  const VENDREDI_SAINT = new Date('2027-03-26T17:00:00Z')

  it('CA1 : sous réserve en Moselle et en Alsace, inchangé ailleurs', () => {
    for (const d of ['57', '67', '68']) {
      const b = fiche(d)
      const m = ouvertMaintenant(b.horaires, VENDREDI_SAINT, 'vente', d)
      expect(m.etat, d).toBe('sous-reserve')
      expect(phraseSousReserve(m)).toContain('mais c’est le Vendredi saint, férié selon la commune : la source')
      expect(phraseSousReserve(m)).not.toContain('jour férié')
    }
    expect(ouvertMaintenant(fiche('75').horaires, VENDREDI_SAINT, 'vente', '75').etat).toBe('ouvert')
    // Le vendredi d'avant est un jour ordinaire.
    expect(ouvertMaintenant(fiche('67').horaires, new Date('2027-03-19T17:00:00Z'), 'vente', '67').etat).toBe('ouvert')
  })

  it('CA2 : « fermé les jours fériés » ne ferme pas ce jour-là, on ne sait pas s’il l’est', () => {
    const b = fiche('67')
    const horaires = (b.horaires ?? []).map((h) => ({ ...h, remarque: 'Fermé les jours fériés.' }))
    expect(ouvertMaintenant(horaires, VENDREDI_SAINT, 'vente', '67').etat).toBe('sous-reserve')
    // Noël, lui, est férié partout.
    expect(ouvertLe(horaires, { cle: 'ven', mmjj: '12-25', annee: 2026 }, 'vente', '67')).toBe('non')
  })
})
