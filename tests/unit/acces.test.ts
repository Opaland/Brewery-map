import { describe, expect, it } from 'vitest'
import { accesSurLaPage, phraseAcces } from '../../src/core/acces'
import { appliquerLot, lireLot } from '../../src/core/curation'
import { dateDesDonnees, exportCsv, ficheOuverte } from '../../src/core/donnees-ouvertes'
import { pageDeBrasserie } from '../../src/core/pages'
import { accesSchema, brasserieSchema, type Brasserie } from '../../src/core/schema'

const SOURCE = 'https://acceslibre.beta.gouv.fr/app/69-lyon/a/cafeteria/erp/essai/'
const preuve = { source: SOURCE, verifieLe: '2026-12-27' }
const PLAIN_PIED = { entree: 'plain-pied' as const, toilettes: 'adaptees' as const, ...preuve }

describe('S701 : le champ `acces`', () => {
  it('CA1 : accepte ce qu’une source dit ; refuse une contradiction, un bloc sans source, un mot de trop', () => {
    expect(accesSchema.safeParse(PLAIN_PIED).success).toBe(true)
    expect(accesSchema.safeParse({ entree: 'marches', marches: 3, rampe: 'fixe', ...preuve }).success).toBe(true)
    expect(accesSchema.safeParse({ entree: 'plain-pied', marches: 1, ...preuve }).success).toBe(false)
    expect(accesSchema.safeParse({ entree: 'plain-pied', rampe: 'fixe', ...preuve }).success).toBe(false)
    expect(accesSchema.safeParse({ entree: 'plain-pied', verifieLe: '2026-12-27' }).success).toBe(false)
    expect(accesSchema.safeParse({ entree: 'marches', marches: 0, ...preuve }).success).toBe(false)
    expect(accesSchema.safeParse({ ...PLAIN_PIED, source: 'https://www.exemple.fr/acces' }).success).toBe(false)
    expect(accesSchema.safeParse({ ...PLAIN_PIED, accessible: true }).success).toBe(false)
  })

  it('CA2 : la phrase décrit, sans promettre', () => {
    expect(phraseAcces(PLAIN_PIED)).toBe('Entrée de plain-pied. Toilettes adaptées.')
    expect(phraseAcces({ entree: 'marches', marches: 3, rampe: 'fixe', ...preuve })).toBe('3 marches à l’entrée, une rampe. Toilettes : à confirmer.')
    expect(phraseAcces({ entree: 'marches', marches: 1, rampe: 'amovible', ...preuve })).toBe('1 marche à l’entrée, une rampe amovible, à demander. Toilettes : à confirmer.')
    expect(phraseAcces({ entree: 'marches', marches: 1, ...preuve })).toBe('1 marche à l’entrée. Toilettes : à confirmer.')
    expect(phraseAcces({ entree: 'marches', ...preuve })).toBe('Des marches à l’entrée. Toilettes : à confirmer.')
    expect(phraseAcces({ ...PLAIN_PIED, toilettes: 'aucune' })).toBe('Entrée de plain-pied. Pas de toilettes.')
    expect(phraseAcces({ ...PLAIN_PIED, toilettes: 'classiques' })).toBe('Entrée de plain-pied. Toilettes classiques, pas dites adaptées.')
  })

  it('CA3 : chaque chose affirmée se relit sur la page', () => {
    const page = 'Entrée\nLargeur d’au moins 80 cm\nEntrée de plain pied\nToilettes adaptées'
    expect(accesSurLaPage(PLAIN_PIED, page)).toEqual([])
    expect(accesSurLaPage(PLAIN_PIED, 'Chemin extérieur de plain pied')).toEqual(['entrée', 'toilettes'])
    const marches = 'Présence de 13 marches montantes pour atteindre l’entrée Présence d&#x27;une rampe fixe'
    expect(accesSurLaPage({ entree: 'marches', marches: 13, rampe: 'fixe', ...preuve }, marches)).toEqual([])
    expect(accesSurLaPage({ entree: 'marches', marches: 3, ...preuve }, marches)).toEqual(['nombre de marches', 'rampe tue'])
    expect(accesSurLaPage({ entree: 'marches', marches: 3, rampe: 'fixe', ...preuve }, 'Présence de 3 marches montantes pour atteindre l’entrée. Pas de rampe')).toEqual(['rampe'])
  })

  it('CA3 : ce que la page dit de défavorable ne se tait pas (revue adverse)', () => {
    const page = 'Entrée de plain pied. Toilettes adaptées.'
    for (const suite of ['Présence d&#x27;une ou plusieurs marches pour atteindre l&#x27;accueil', 'Présence de 2 marches montantes sur le chemin', 'Présence de 1 marche descendante pour atteindre l’accueil', 'Présence d’une pente légère', 'Revêtement non adapté au passage d’un fauteuil roulant'])
      expect(accesSurLaPage(PLAIN_PIED, `${page} ${suite}`), suite).toEqual(['obstacle tu'])
    expect(accesSurLaPage({ entree: 'plain-pied', ...preuve }, 'Entrée de plain pied. Pas de toilettes')).toEqual(['toilettes tues'])
    expect(accesSurLaPage({ entree: 'marches', rampe: 'fixe', ...preuve }, 'Présence d’une ou plusieurs marches pour atteindre l’entrée. Présence d’une rampe amovible')).toEqual(['rampe'])
    // Des marches vers l'accueil ne sont pas celles de l'entrée.
    expect(accesSurLaPage({ entree: 'marches', ...preuve }, 'Présence d’une ou plusieurs marches pour atteindre l’accueil')).toContain('entrée')
  })
})

const FICHE = {
  id: '69-lyon-essai', n: 'Essai', c: 'Lyon', d: '69', lat: 45.76, lon: 4.83, km: 10, cat: 1, conf: 'solide', note: 'Bar et boutique.',
  addr: '1 rue de l’Essai, 69001 Lyon', src: 'https://exemple.fr/', coordPrecision: 'address', beers: [], verifieLe: '2026-10-18',
} as Brasserie
const lot = (acces: object) => lireLot({ lot: 'essai', propositions: [{ n: 'Essai', changements: { acces }, verifieLe: '2026-12-27', sources: [SOURCE], extrait: 'Entrée de plain pied' }] }, '2026-12-27')

describe('S701 : par un lot', () => {
  it('CA4 : l’accès entre avec sa date, sans rafraîchir celle de la fiche', () => {
    const l = lot(PLAIN_PIED)
    if (!l.ok) throw new Error(l.erreurs.join())
    const r = appliquerLot([FICHE], l.lot, new Set([1]))
    if (!r.ok) throw new Error(r.erreurs.join())
    expect(r.brasseries[0]).toEqual({ ...FICHE, acces: PLAIN_PIED })
    expect(brasserieSchema.safeParse(r.brasseries[0]).success).toBe(true)
  })

  it('CA1 : sa source est une des pages lues, sa date celle de la lecture', () => {
    expect(lot({ ...PLAIN_PIED, source: 'https://ailleurs.fr/' }).ok).toBe(false)
    expect(lot({ ...PLAIN_PIED, verifieLe: '2026-12-01' }).ok).toBe(false)
  })
})

it('les données ouvertes portent l’accès, sa source et sa date', () => {
  const { verifieLe, ...reste } = PLAIN_PIED
  const b = { ...FICHE, acces: PLAIN_PIED }
  expect(ficheOuverte(b).acces).toEqual({ ...reste, verifie_le: verifieLe })
  expect(ficheOuverte(FICHE).acces).toBeNull()
  expect(dateDesDonnees([b])).toBe('2026-12-27')
  // Une adresse sans virgule : la ligne se découpe comme son en-tête.
  const [entetes = '', ligne = ''] = exportCsv([{ ...b, addr: 'Lyon' }]).split('\r\n')
  expect(ligne.split(',')[entetes.split(',').indexOf('acces_entree')]).toBe('plain-pied')
})

it('CA5 : la page de la brasserie le dit, avec sa source ; pas celle d’une fermée', () => {
  const page = pageDeBrasserie({ ...FICHE, acces: PLAIN_PIED }, '69-lyon-essai')
  expect(page).toContain('Entrée de plain-pied. Toilettes adaptées.')
  expect(page).toContain(`href="${SOURCE}"`)
  expect(page).toContain('ne l’avons pas vérifié sur place')
  expect(pageDeBrasserie(FICHE, '69-lyon-essai')).not.toContain('<h2>L’entrée et les toilettes</h2>')
  expect(pageDeBrasserie({ ...FICHE, acces: PLAIN_PIED, fermee: { source: SOURCE, verifieLe: '2026-12-27' } }, '69-lyon-essai')).not.toContain('plain-pied')
})
