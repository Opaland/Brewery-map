import { describe, expect, it } from 'vitest'
import { gpxDeLaTournee, NOM_DU_FICHIER_GPX } from '../../src/core/gpx'
import type { Brasserie } from '../../src/core/schema'
import { choisirLangue } from '../../src/i18n'
import { LIGNES_REELLES } from './lignes-reelles'

const base = (LIGNES_REELLES as unknown as Brasserie[])[0]
const b = (n: string, lat: number, lon: number, plus: Partial<Brasserie> = {}): Brasserie =>
  ({ ...base, n, c: 'Ville', d: '69', addr: '1 rue du Test, 69000 Ville', coordPrecision: 'address', lat, lon, ...plus })

describe('S407 (#376) : la tournée en GPX', () => {
  const etapes = [b('Près', 45.05, 4.1), b('Bières & <Co> "d’ici"', 45.15, 4.2), b('Loin', 45.3, 4.3)]
  const gpx = gpxDeLaTournee(etapes)

  it('CA1 : un GPX 1.1, chaque étape en point et sur la route, dans l’ordre', () => {
    expect(gpx.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Mousse de Poche" xmlns="http://www.topografix.com/GPX/1/1">')).toBe(true)
    expect(gpx.trimEnd().endsWith('</gpx>')).toBe(true)
    const points = [...gpx.matchAll(/<wpt lat="([^"]+)" lon="([^"]+)">\s*<name>([^<]*)<\/name>/g)].map((m) => [m[1], m[2], m[3]])
    expect(points).toEqual([
      ['45.05', '4.1', 'Près'],
      ['45.15', '4.2', 'Bières &amp; &lt;Co&gt; "d’ici"'],
      ['45.3', '4.3', 'Loin'],
    ])
    const route = [...gpx.matchAll(/<rtept lat="([^"]+)" lon="([^"]+)">\s*<name>([^<]*)<\/name>/g)].map((m) => [m[1], m[2], m[3]])
    expect(route).toEqual(points)
    // L'ordre du schéma GPX : les points, puis la route.
    expect(gpx.indexOf('<wpt')).toBeLessThan(gpx.indexOf('<rte>'))
    expect(gpx.indexOf('<metadata>')).toBeLessThan(gpx.indexOf('<wpt'))
  })

  it('CA1 : rien d’autre que les étapes : ni heure, ni trace, ni autre coordonnée', () => {
    expect(gpx).not.toMatch(/<time>|<trk|<trkpt|<bounds|<author|<link/)
    const coordonnees = [...gpx.matchAll(/lat="([^"]+)" lon="([^"]+)"/g)].map((m) => `${m[1]},${m[2]}`)
    expect(new Set(coordonnees)).toEqual(new Set(['45.05,4.1', '45.15,4.2', '45.3,4.3']))
    // Aucune esperluette nue, aucun chevron hors balise : le fichier s'ouvre.
    expect(gpx).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/)
  })

  it('CA2 : un point qui n’est pas à l’adresse le dit ; l’adresse exacte ne dit rien de plus', () => {
    const desc = (x: Brasserie) => /<desc>([^<]*)<\/desc>\s*<\/wpt>/.exec(gpxDeLaTournee([x]))?.[1] ?? ''
    expect(desc(b('A', 45, 4))).toBe('1 rue du Test, 69000 Ville')
    expect(desc(b('A', 45, 4, { coordPrecision: 'centre' }))).toBe('1 rue du Test, 69000 Ville. Attention : ce point est le centre de Ville, pas la brasserie.')
    expect(desc(b('A', 45, 4, { coordPrecision: 'commune' }))).toBe('1 rue du Test, 69000 Ville. Attention : ce point est approximatif, parfois à plusieurs kilomètres de la brasserie.')
    expect(desc(b('A', 45, 4, { coordPrecision: 'osm' }))).toBe('1 rue du Test, 69000 Ville. Point placé sur OpenStreetMap, non vérifié sur place.')
    expect(desc(b('A', 45, 4, { addr: '' }))).toBe('Ville (69)')
    // Lu hors de l'application : la commune y est toujours (S788, #603).
    expect(desc(b('A', 45, 4, { addr: '5 rue du Cerf' }))).toBe('5 rue du Cerf, Ville')
    // Une adresse qui finit par un point n'en prend pas un second.
    expect(desc(b('A', 45, 4, { addr: 'Z.A. du Test, Ville.', coordPrecision: 'osm' }))).toBe('Z.A. du Test, Ville. Point placé sur OpenStreetMap, non vérifié sur place.')
  })

  it('le fichier a un nom qui ne dit rien de la personne', () => {
    expect(NOM_DU_FICHIER_GPX).toBe('mousse-de-poche-tournee.gpx')
  })

  it('en anglais, les avertissements sont traduits', () => {
    choisirLangue('en')
    try {
      expect(gpxDeLaTournee([b('A', 45, 4, { coordPrecision: 'centre' })])).toContain('Warning: this point is the centre of Ville, not the brewery.')
    } finally {
      choisirLangue('fr')
    }
  })
})
