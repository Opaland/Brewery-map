import { describe, expect, it } from 'vitest'
import { defautDuPointOsm, estUnObjetOsm, lireObjetOsm, memeCommune, pointDeLaFiche, ruesContraires, urlObjetOsm } from '../../src/core/position-osm'

const FICHE = { n: 'Brasserie Luma', c: 'Saint-Palais', addr: '95 Ainaren Karrika, 64120 Saint-Palais', lat: 43.32, lon: -1.03 }
const noeud = (tags: Record<string, string>, lat = 43.33, lon = -1.03) => ({ elements: [{ type: 'node', id: 1, lat, lon, tags }] })

describe('le point OpenStreetMap d’une fiche sans adresse trouvée (S557, #274)', () => {
  it('l’adresse de l’API, et rien qui y ressemble', () => {
    expect(urlObjetOsm('node/12')).toBe('https://api.openstreetmap.org/api/0.6/node/12.json')
    expect(urlObjetOsm('way/12')).toBe('https://api.openstreetmap.org/api/0.6/way/12/full.json')
    expect(estUnObjetOsm(urlObjetOsm('node/12'))).toBe(true)
    expect(estUnObjetOsm(urlObjetOsm('way/12'))).toBe(true)
    // Un bâtiment sans `/full` ne donne aucun point.
    expect(estUnObjetOsm('https://api.openstreetmap.org/api/0.6/way/12.json')).toBe(false)
    expect(estUnObjetOsm('https://www.openstreetmap.org/node/12')).toBe(false)
    expect(estUnObjetOsm('https://exemple.fr/?https://api.openstreetmap.org/api/0.6/node/12.json')).toBe(false)
  })

  it('un bâtiment : le milieu du cadre de ses points', () => {
    const r = {
      elements: [
        { type: 'node', id: 7, lat: 45, lon: 4 },
        { type: 'node', id: 8, lat: 45.002, lon: 4.004 },
        { type: 'way', id: 1, tags: { name: 'X' } },
      ],
    }
    expect(lireObjetOsm(r, 'way/1')).toEqual({ osm: 'way/1', nom: 'X', lat: 45.001, lon: 4.002 })
    expect(lireObjetOsm(r, 'way/2')).toBeUndefined()
    expect(lireObjetOsm({ elements: [{ type: 'way', id: 1, tags: { name: 'X' } }] }, 'way/1')).toBeUndefined()
    expect(lireObjetOsm(null, 'node/1')).toBeUndefined()
  })

  it('le contrôle refuse un autre nom, un autre point, une autre rue', () => {
    const ici = { lat: 43.33, lon: -1.03 }
    expect(defautDuPointOsm(FICHE, ici, noeud({ name: 'Luma' }), 'node/1')).toBeUndefined()
    expect(defautDuPointOsm(FICHE, ici, noeud({ name: 'Autre' }), 'node/1')).toContain('n\'est pas')
    expect(defautDuPointOsm(FICHE, ici, noeud({ name: 'Luma' }, 43.331), 'node/1')).toContain('111 m')
    expect(defautDuPointOsm(FICHE, ici, noeud({ name: 'Luma', 'addr:street': 'Rue du Fronton' }), 'node/1')).toContain('rue « Rue du Fronton »')
    expect(defautDuPointOsm(FICHE, ici, noeud({ name: 'Luma', 'contact:street': 'Rue du Fronton' }), 'node/1')).toContain('rue « Rue du Fronton »')
    expect(defautDuPointOsm(FICHE, ici, noeud({ name: 'Luma', note: 'Emplacement approximatif' }), 'node/1')).toContain('approximatif')
    expect(defautDuPointOsm(FICHE, ici, noeud({}), 'node/1')).toContain('introuvable')
    expect(defautDuPointOsm(FICHE, ici, noeud({ name: 'Luma' }), 'node/2')).toContain('introuvable')
  })

  it('deux rues se contredisent quand aucun mot propre n’est commun', () => {
    expect(ruesContraires(FICHE, 'Ainaren Karrika')).toBe(false)
    expect(ruesContraires(FICHE, 'Rue du Fronton')).toBe(true)
    expect(ruesContraires(FICHE, undefined)).toBe(false)
    // La commune seule n'est pas une rue : rien à contredire.
    expect(ruesContraires({ addr: '64120 Saint-Palais', c: 'Saint-Palais' }, 'Rue du Fronton')).toBe(false)
    expect(ruesContraires({ addr: 'Kerambellec, 22700 Perros-Guirec', c: 'Perros-Guirec' }, 'Route de Kerambellec')).toBe(false)
  })

  it('la commune se compare sans accent ni trait d’union', () => {
    expect(memeCommune("L'Home-Chamondot", "L'Hôme-Chamondot")).toBe(true)
    expect(memeCommune('Saint-Saëns', 'Saint Saëns')).toBe(true)
    expect(memeCommune('Guichen', 'Bruz')).toBe(false)
  })

  it('un seul point, d’une seule fiche, dans sa commune', () => {
    const p = { nom: 'Luma', osm: 'node/1', commune: 'Saint-Palais', lat: 43.33, lon: -1.03 }
    expect(pointDeLaFiche(FICHE, [p], [FICHE])).toEqual({ point: p })
    expect(pointDeLaFiche(FICHE, [{ ...p, nom: 'Autre' }], [FICHE])).toBeUndefined()
    expect(pointDeLaFiche(FICHE, [p, { ...p, osm: 'node/2' }], [FICHE])).toEqual({ raison: '2 points la désignent (node/1, node/2)' })
    expect(pointDeLaFiche(FICHE, [{ ...p, commune: 'Garris' }], [FICHE])).toEqual({ raison: 'node/1 est à Garris' })
    expect(pointDeLaFiche(FICHE, [p], [FICHE, { ...FICHE, n: 'Luma Bar' }])).toEqual({ raison: 'node/1 désigne aussi « Luma Bar »' })
  })
})
