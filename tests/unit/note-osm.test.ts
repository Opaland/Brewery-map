import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lienNoteOsm } from '../../src/core/note-osm'
import { brasseriesDepuisFichierOsm, estDeOsm, type FichierOsm } from '../../src/core/osm-france'
import type { Brasserie } from '../../src/core/schema'
import { mentionSignalement, SANS_COMPTE } from '../../src/core/signalement'

const COUCHE = brasseriesDepuisFichierOsm(JSON.parse(readFileSync('src/donnees-osm/brasseries-osm.json', 'utf8')) as FichierOsm)
const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]

/** S413 (#382) : la forme de l'adresse a été vérifiée sur openstreetmap.org le 30/12 (docs/stories/S413.md). */
describe('S413 : la note OpenStreetMap', () => {
  it('CA1 : s’ouvre au point de la fiche', () => {
    expect(lienNoteOsm({ lat: 45.68534, lon: 6.56427 })).toBe('https://www.openstreetmap.org/note/new#map=18/45.68534/6.56427')
    expect(lienNoteOsm({ lat: 43.44495, lon: -1.32648 })).toBe('https://www.openstreetmap.org/note/new#map=18/43.44495/-1.32648')
  })

  it('CA1 : pour chaque point de la couche, l’adresse ne porte que ce point', () => {
    expect(COUCHE.length).toBeGreaterThan(0)
    for (const b of COUCHE) {
      const u = new URL(lienNoteOsm(b))
      expect(u.origin + u.pathname + u.search).toBe('https://www.openstreetmap.org/note/new')
      expect(u.hash.split('/').slice(1).map(Number), b.n).toEqual([b.lat, b.lon])
      // Pas d'écriture en puissance de dix, que la page lirait mal.
      expect(u.hash, b.n).toMatch(/^#map=18\/-?\d+(\.\d+)?\/-?\d+(\.\d+)?$/)
    }
  })

  it('CA3 : les points de la couche sont « d’OpenStreetMap », aucune fiche de data/ ne l’est, même placée par un point OSM', () => {
    expect(COUCHE.every(estDeOsm)).toBe(true)
    expect(FICHES.some((b) => b.coordPrecision === 'osm')).toBe(true)
    expect(FICHES.filter(estDeOsm).map((b) => b.n)).toEqual([])
  })

  it('CA4 : « pas d’autre moyen » ne se dit que là où c’est vrai', () => {
    expect(mentionSignalement(true)).toContain(SANS_COMPTE)
    expect(mentionSignalement(true, true)).not.toContain(SANS_COMPTE)
    expect(mentionSignalement(true, true)).toContain('Il faut un compte GitHub (gratuit). Votre signalement sera public')
  })
})
