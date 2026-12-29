import { describe, expect, it } from 'vitest'
import { ajoutSchema, appliquerLot, extraitSurLaPage, lireLot } from '../../src/core/curation'
import { dateDesDonnees, exportCsv, ficheOuverte } from '../../src/core/donnees-ouvertes'
import { pageDeBrasserie } from '../../src/core/pages'
import { brasserieSchema, type Brasserie } from '../../src/core/schema'

const SOURCE = 'https://www.exemple.fr/restaurant'
const CUISINE = { extrait: 'burgers et frites maison', source: SOURCE, verifieLe: '2026-12-29' }
const FICHE = {
  id: '69-lyon-essai', n: 'Essai', c: 'Lyon', d: '69', lat: 45.76, lon: 4.83, km: 10, cat: 1, conf: 'solide', note: 'Bar et boutique.',
  addr: '1 rue de l’Essai, 69001 Lyon', src: 'https://exemple.fr/', coordPrecision: 'address', beers: [], verifieLe: '2026-10-18',
  contact: { site: 'https://exemple.fr/', source: 'https://exemple.fr/', verifieLe: '2026-10-18' },
} as Brasserie
const valide = (b: object) => brasserieSchema.safeParse(b).success

describe('S780 : le champ `cuisine`', () => {
  it('CA1 : accepte les mots du site de la brasserie, avec leur page et leur jour', () => {
    expect(valide({ ...FICHE, cuisine: CUISINE })).toBe(true)
    expect(valide({ ...FICHE, cat: 4, cuisine: CUISINE })).toBe(true)
  })

  it('CA1 : refuse un bloc sans mots, sans page ou avec un mot de trop', () => {
    expect(valide({ ...FICHE, cuisine: { ...CUISINE, extrait: ' ' } })).toBe(false)
    expect(valide({ ...FICHE, cuisine: { extrait: CUISINE.extrait, verifieLe: CUISINE.verifieLe } })).toBe(false)
    expect(valide({ ...FICHE, cuisine: { ...CUISINE, oui: true } })).toBe(false)
  })

  it('CA1 : refuse une page qui n’est pas sur le site de la brasserie', () => {
    expect(valide({ ...FICHE, cuisine: { ...CUISINE, source: 'https://annuaire.fr/essai' } })).toBe(false)
    expect(valide({ ...FICHE, contact: undefined, cuisine: CUISINE })).toBe(false)
  })

  it('CA1 : refuse une page d’un réseau partagé, où l’hôte ne dit pas à qui est la page', () => {
    const contact = { ...FICHE.contact, site: 'https://www.facebook.com/essai' }
    expect(valide({ ...FICHE, contact })).toBe(true)
    expect(valide({ ...FICHE, contact, cuisine: { ...CUISINE, source: 'https://www.facebook.com/un-autre' } })).toBe(false)
  })

  it('CA3 : les mots se relisent sur la page', () => {
    expect(extraitSurLaPage(CUISINE.extrait, '<p>Des Burgers et frites maison, tous les soirs.</p>')).toBe(true)
    expect(extraitSurLaPage(CUISINE.extrait, '<p>Un food-truck le samedi.</p>')).toBe(false)
  })

  it('CA1 : refuse là où l’on ne consomme pas', () => {
    expect(valide({ ...FICHE, cat: 2 })).toBe(true)
    for (const cat of [2, 3]) expect(valide({ ...FICHE, cat, cuisine: CUISINE }), String(cat)).toBe(false)
    expect(valide({ ...FICHE, cat: 0, conf: '' })).toBe(true)
    expect(valide({ ...FICHE, cat: 0, conf: '', cuisine: CUISINE })).toBe(false)
  })
})

const lot = (cuisine: object) => lireLot({ lot: 'essai', propositions: [{ n: 'Essai', changements: { cuisine }, verifieLe: '2026-12-29', sources: [SOURCE], extrait: 'burgers et frites maison' }] }, '2026-12-29')

describe('S780 : par un lot', () => {
  it('CA4 : la cuisine entre avec sa date, sans rafraîchir celle de la fiche', () => {
    const l = lot(CUISINE)
    if (!l.ok) throw new Error(l.erreurs.join())
    const r = appliquerLot([FICHE], l.lot, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join())
    expect(r.brasseries[0]).toEqual({ ...FICHE, cuisine: CUISINE })
  })

  it('CA3 : sa source est une des pages lues, sa date celle de la lecture', () => {
    expect(lot({ ...CUISINE, source: 'https://exemple.fr/autre' }).ok).toBe(false)
    expect(lot({ ...CUISINE, verifieLe: '2026-12-01' }).ok).toBe(false)
  })

  it('CA3 : de même pour une fiche nouvelle', () => {
    const nue: Partial<Brasserie> = { ...FICHE }
    delete nue.id
    delete nue.verifieLe
    const contact = { ...FICHE.contact, verifieLe: '2026-12-29' }
    const ajout = (cuisine: object) => ajoutSchema.safeParse({ fiche: { ...nue, contact, cuisine }, verifieLe: '2026-12-29', sources: ['https://exemple.fr/', SOURCE], extrait: 'Bar' }).success
    expect(ajout(CUISINE)).toBe(true)
    expect(ajout({ ...CUISINE, verifieLe: '2026-12-01' })).toBe(false)
  })
})

describe('S780 CA5 : hors de l’application', () => {
  const b = { ...FICHE, cuisine: CUISINE }
  it('les données ouvertes', () => {
    expect(ficheOuverte(b).cuisine).toEqual({ extrait: CUISINE.extrait, source: SOURCE, verifie_le: '2026-12-29' })
    expect(ficheOuverte(FICHE).cuisine).toBeNull()
    expect(exportCsv([b])).toContain('burgers et frites maison')
    expect(dateDesDonnees([b])).toBe('2026-12-29')
  })

  it('la page de la brasserie, sauf fermée', () => {
    expect(pageDeBrasserie(b, '69-lyon-essai')).toContain('<h2>Cuisine sur place</h2>')
    expect(pageDeBrasserie(FICHE, '69-lyon-essai')).not.toContain('Cuisine sur place')
    const fermee = { ...b, fermee: { source: SOURCE, verifieLe: '2026-12-29' } }
    expect(pageDeBrasserie(fermee, '69-lyon-essai')).not.toContain('Cuisine sur place')
  })
})
