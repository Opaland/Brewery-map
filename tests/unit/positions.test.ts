import { describe, expect, it } from 'vitest'
import { adresseSurLaPage, positionALAdresse } from '../../src/core/positions'

const reponse = (...r: { type?: string; housenumber?: string; street?: string; postcode?: string; city?: string; context?: string; lon?: number; lat?: number }[]) => ({
  features: r.map((p) => ({
    geometry: { coordinates: [p.lon ?? 4.754321, p.lat ?? 45.678912] },
    properties: { type: 'housenumber', housenumber: '2a', street: 'Route de Lyon', postcode: '69530', city: 'Brignais', context: '69, Rhône, Auvergne-Rhône-Alpes', ...p },
  })),
})
const fiche = (addr: string, c = 'Brignais', d = '69') => ({ addr, c, d })

describe('S509 : une position à l’adresse, seulement si l’IGN rend cette adresse', () => {
  it('CA1 : même numéro, même voie, même code postal, même commune', () => {
    expect(positionALAdresse(reponse({}), fiche('2A route de Lyon, 69530 Brignais'))).toEqual({ ok: true, lat: 45.67891, lon: 4.75432 })
  })

  it.each([
    ['autre voie', reponse({ street: 'Route de Vienne' }), '2A route de Lyon, 69530 Brignais'],
    ['autre numéro', reponse({ housenumber: '2' }), '2A route de Lyon, 69530 Brignais'],
    ['bis oublié', reponse({ housenumber: '2' }), '2 bis route de Lyon, 69530 Brignais'],
    ['autre code postal', reponse({ postcode: '69230' }), '2A route de Lyon, 69530 Brignais'],
    ['autre commune', reponse({ city: 'Chaponost' }), '2A route de Lyon, 69530 Brignais'],
    ['autre département', reponse({ context: '38, Isère, Auvergne-Rhône-Alpes' }), '2A route de Lyon, 69530 Brignais'],
    ['une rue seule', reponse({ type: 'street', housenumber: undefined }), '2A route de Lyon, 69530 Brignais'],
    ['aucune réponse', { features: [] }, '2A route de Lyon, 69530 Brignais'],
  ])('CA2 : %s, refusé avec sa raison', (_, r, addr) => {
    const p = positionALAdresse(r, fiche(addr))
    expect(p.ok).toBe(false)
    expect(p.ok ? '' : p.raison).not.toBe('')
  })

  it('CA2 : une adresse sans numéro, ou à deux numéros, n’est pas cherchée au numéro', () => {
    expect(positionALAdresse(reponse({}), fiche('Route de Lyon, 69530 Brignais')).ok).toBe(false)
    expect(positionALAdresse(reponse({}), fiche('2-4 route de Lyon, 69530 Brignais')).ok).toBe(false)
    expect(positionALAdresse(reponse({}), fiche('69530 Brignais')).ok).toBe(false)
  })

  it('CA2 : la bonne réponse est trouvée derrière une mauvaise', () => {
    expect(positionALAdresse(reponse({ street: 'Rue de Lyon', lat: 1 }, {}), fiche('2A route de Lyon, 69530 Brignais'))).toMatchObject({ ok: true, lat: 45.67891 })
  })

  it.each([
    ['12 av. du Général-de-Gaulle, 69530 Brignais', '12', 'Avenue du Général de Gaulle'],
    ['12 rte de Lyon, 69530 Brignais', '12', 'Route de Lyon'],
    ['12, bd de l’Île, 69530 Brignais', '12', "Boulevard de l'Île"],
    ['12 bis chem. des Prés, 69530 Brignais', '12bis', 'Chemin des Pres'],
    ['12B rue X, 69530 Brignais', '12b', 'Rue X'],
    ['ZA des Aigais, 12 rue des Forgerons, 69530 Brignais', '12', 'Rue des Forgerons'],
  ])('CA3 : %s', (addr, housenumber, street) => {
    expect(positionALAdresse(reponse({ housenumber, street }), fiche(addr)).ok).toBe(true)
  })
})

describe('S509 : l’adresse relue sur la page', () => {
  const f = fiche('2A route de Lyon, 69530 Brignais')
  it.each([
    ['<p>2A, route de Lyon</p><p>69530 BRIGNAIS</p>', true],
    ['<p>2 a Rte de Lyon &ndash; ZI &ndash; Brignais</p>', true],
    ['12A route de Lyon 69530 Brignais', false],
    ['2 route de Lyon 69530 Brignais', false],
    ['2A route de Lyon 38200 Vienne', false],
    ['<script>"2A route de Lyon 69530 Brignais"</script>', false],
    ['Brignais', false],
    // Relecture adverse S509 : une autre commune citée à côté, un commentaire.
    ['2A route de Lyon 38200 Vienne, à 20 km de Brignais', false],
    ['<!-- <p>2A route de Lyon 69530 Brignais</p> -->', false],
  ])('%s : %s', (page, attendu) => {
    expect(adresseSurLaPage(page, f)).toBe(attendu)
  })

  it('« Saint-Just » n’est pas « Saint-Just-Saint-Rambert »', () => {
    const court = fiche('2 rue X, 43000 Saint-Just', 'Saint-Just')
    expect(adresseSurLaPage('2 rue X, 42170 Saint-Just-Saint-Rambert', court)).toBe(false)
    expect(adresseSurLaPage('2 rue X, 43000 Saint-Just', court)).toBe(true)
  })

  it('un arrondissement se lit dans le code postal', () => {
    const lyon = { ...fiche('82 rue Jaboulay, 69007 Lyon', 'Lyon 7e') }
    const r = (postcode: string) => reponse({ housenumber: '82', street: 'Rue Jaboulay', city: 'Lyon', postcode })
    expect(positionALAdresse(r('69007'), lyon).ok).toBe(true)
    expect(positionALAdresse(r('69003'), lyon).ok).toBe(false)
    expect(adresseSurLaPage('82 rue Jaboulay, Lyon', lyon)).toBe(true)
  })
})
