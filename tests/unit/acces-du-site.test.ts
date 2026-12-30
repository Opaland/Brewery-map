import { describe, expect, it } from 'vitest'
import { defautsDeLExtrait } from '../../src/core/acces-du-site'
import { pageDeBrasserie } from '../../src/core/pages'
import { accesSchema, brasserieSchema, type Brasserie } from '../../src/core/schema'

/** S805 (#613) : l'accès lu sur le site de la brasserie, ses mots cités. */
const SOURCE = 'https://www.exemple.fr/venir'
const SITE = { entree: 'plain-pied' as const, extrait: 'Entrée de plain-pied', source: SOURCE, verifieLe: '2026-12-30' }
const ACCESLIBRE = 'https://acceslibre.beta.gouv.fr/app/69-lyon/a/cafeteria/erp/essai/'
const FICHE = {
  id: '69-lyon-essai', n: 'Essai', c: 'Lyon', d: '69', lat: 45.76, lon: 4.83, cat: 1, conf: 'solide', note: 'Bar et boutique.',
  addr: '1 rue de l’Essai, 69001 Lyon', src: 'https://exemple.fr/', coordPrecision: 'address', beers: [], verifieLe: '2026-10-18',
  contact: { site: 'https://exemple.fr/', source: 'https://exemple.fr/', verifieLe: '2026-10-18' },
} as Brasserie
const valide = (b: object) => brasserieSchema.safeParse(b).success

describe('CA1 : la source', () => {
  it('accepte le site de la brasserie avec ses mots, et acceslibre sans', () => {
    expect(valide({ ...FICHE, acces: SITE })).toBe(true)
    const { extrait, ...sans } = SITE
    expect(extrait).not.toBe('')
    expect(valide({ ...FICHE, acces: { ...sans, source: ACCESLIBRE } })).toBe(true)
  })

  it('refuse le site sans ses mots, et des mots prêtés à acceslibre', () => {
    const { extrait, ...sans } = SITE
    expect(accesSchema.safeParse(sans).success).toBe(false)
    expect(accesSchema.safeParse({ ...sans, extrait: ' ' }).success).toBe(false)
    expect(accesSchema.safeParse({ ...sans, extrait, source: ACCESLIBRE }).success).toBe(false)
  })

  it('S809 (#642) : une source qui n’est pas une adresse donne un message, pas une exception', () => {
    for (const source of ['', 'acceslibre', 'www.exemple.fr']) {
      const lu = accesSchema.safeParse({ ...SITE, source })
      expect(lu.error?.issues.map((i) => i.message), source).toEqual(['lien http(s) attendu'])
      expect(valide({ ...FICHE, acces: { ...SITE, source } }), source).toBe(false)
    }
  })

  it('refuse une page qui n’est pas sur le site de la brasserie, et un réseau partagé', () => {
    expect(valide({ ...FICHE, acces: { ...SITE, source: 'https://annuaire.fr/essai' } })).toBe(false)
    expect(valide({ ...FICHE, contact: undefined, acces: SITE })).toBe(false)
    const contact = { ...FICHE.contact, site: 'https://www.facebook.com/essai' }
    expect(valide({ ...FICHE, contact })).toBe(true)
    expect(valide({ ...FICHE, contact, acces: { ...SITE, source: 'https://www.facebook.com/un-autre' } })).toBe(false)
  })
})

describe('CA2 : l’extrait porte ce que le bloc affirme', () => {
  it.each([
    [{ entree: 'plain-pied' }, 'La boutique est de plain-pied, sans aucune marche.'],
    [{ entree: 'plain-pied', toilettes: 'adaptees' }, 'Entrée de plain-pied, toilettes adaptées'],
    [{ entree: 'plain-pied', toilettes: 'adaptees' }, 'Plain-pied. WC pour personnes à mobilité réduite'],
    [{ entree: 'plain-pied', toilettes: 'aucune' }, 'De plain-pied, mais pas de toilettes.'],
    [{ entree: 'marches', marches: 3, rampe: 'amovible' }, 'Il y a trois marches à l’entrée, et une rampe amovible.'],
    [{ entree: 'marches', marches: 2, toilettes: 'classiques' }, '2 petites marches ; toilettes non adaptées'],
    [{ entree: 'marches', toilettes: 'classiques' }, 'Quelques marches. Pas de toilettes adaptées.'],
    [{ entree: 'marches' }, 'Des marches et une rampe'],
  ] as const)('%o se lit dans « %s »', (a, extrait) => {
    expect(defautsDeLExtrait(a, extrait)).toEqual([])
  })

  it.each([
    [{ entree: 'plain-pied' }, 'L’entrée n’est pas de plain-pied', 'plain-pied'],
    [{ entree: 'plain-pied' }, 'Entrée facile pour tous', 'plain-pied'],
    [{ entree: 'plain-pied' }, 'De plain-pied, puis deux marches vers le bar', 'marches tues'],
    [{ entree: 'marches' }, 'Entrée sans marche', 'marches'],
    [{ entree: 'marches' }, 'Entrée côté marché', 'marches'],
    [{ entree: 'marches', marches: 2 }, 'Trois marches', 'nombre de marches'],
    [{ entree: 'marches', rampe: 'fixe' }, 'Des marches et une rampe', 'rampe'],
    [{ entree: 'plain-pied', toilettes: 'adaptees' }, 'Plain-pied, toilettes non adaptées', 'toilettes'],
    [{ entree: 'plain-pied', toilettes: 'adaptees' }, 'Plain-pied, pas de toilettes adaptées', 'toilettes'],
    [{ entree: 'plain-pied', toilettes: 'adaptees' }, 'Plain-pied, toilettes inadaptées', 'toilettes'],
    [{ entree: 'plain-pied', toilettes: 'classiques' }, 'Plain-pied', 'toilettes'],
    [{ entree: 'plain-pied' }, 'Plain-pied, sans toilettes', 'toilettes tues'],
  ] as const)('%o ne se lit pas dans « %s » : %s', (a, extrait, defaut) => {
    expect(defautsDeLExtrait(a, extrait)).toContain(defaut)
  })

  it.each([
    'De plain-pied. Toilettes, parking PMR',
    'De plain-pied. Toilettes : aucune adaptée',
    'De plain-pied. Toilettes bientôt adaptées',
  ])('ne promet pas de toilettes adaptées sur « %s »', (extrait) => {
    expect(defautsDeLExtrait({ entree: 'plain-pied', toilettes: 'adaptees' }, extrait)).not.toEqual([])
  })

  it.each([
    'L’entrée n’est pas tout à fait de plain-pied',
    'L’entrée n’est pas vraiment de plain-pied',
    'La boutique n’est plus de plain-pied',
    'Bientôt de plain-pied après travaux',
    'Terrasse de plain-pied',
    'Salle de plain-pied, entrée par un escalier',
    'De plain-pied, passé le seuil de 15 cm',
  ])('ne promet pas le plain-pied sur « %s »', (extrait) => {
    expect(defautsDeLExtrait({ entree: 'plain-pied' }, extrait)).not.toEqual([])
  })

  it('« à cinq minutes de marche » n’est pas une marche', () => {
    expect(defautsDeLExtrait({ entree: 'marches' }, 'À cinq minutes de marche de la gare')).not.toEqual([])
  })

  it('« pas de toilettes pour les visiteurs » : aucune, et rien d’autre', () => {
    const e = 'De plain-pied. Pas de toilettes pour les visiteurs.'
    expect(defautsDeLExtrait({ entree: 'plain-pied', toilettes: 'aucune' }, e)).toEqual([])
    expect(defautsDeLExtrait({ entree: 'plain-pied', toilettes: 'classiques' }, e)).toEqual(['toilettes'])
  })

  it('« accessible » est refusé, et le schéma applique la règle', () => {
    expect(defautsDeLExtrait({ entree: 'plain-pied' }, 'Accessible, de plain-pied')).toContain('« accessible » ne décrit pas l’entrée')
    expect(accesSchema.safeParse({ ...SITE, extrait: 'Accessible, de plain-pied' }).success).toBe(false)
    expect(accesSchema.safeParse({ ...SITE, toilettes: 'adaptees' }).success).toBe(false)
  })
})

it('CA3 : la page web cite le site, sans créditer acceslibre', () => {
  const page = pageDeBrasserie({ ...FICHE, acces: SITE }, '69-lyon-essai')
  expect(page).toContain('<p>Entrée de plain-pied. Toilettes : à confirmer.</p><p>« Entrée de plain-pied »</p>')
  expect(page).toContain(`D’après <a href="${SOURCE}"`)
  expect(page).toContain('>exemple.fr</a>, lu le 30 décembre 2026. C’est la brasserie qui l’écrit, et nous ne l’avons pas vérifié sur place : en cas de doute, demandez-lui.')
  expect(page).not.toMatch(/acceslibre|accessible/i)
})
