import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Fiche } from '../../src/Fiche'
import { Horaires } from '../../src/Horaires'
import { choisirLangue } from '../../src/i18n'
import type { Brasserie } from '../../src/core/schema'

/**
 * S308 — la fiche parle comme quelqu'un (Cédric, 20/10 : « personne ne parle
 * comme cela », « trop brouillon »). La fiche de Ninkasi Brignais telle
 * qu'elle était dans `data/breweries.json` le 20/10 : ni adresse, ni
 * téléphone, ni horaires, ni bières, confiance faible, pas de date.
 */
const vide: Brasserie = {
  n: 'Ninkasi Brignais',
  c: 'Brignais',
  d: '69',
  lat: 45.6747,
  lon: 4.75484,
  cat: 1,
  conf: 'faible',
  note: 'Restaurant-bar du réseau Ninkasi ; vente de bouteilles à emporter déduite de la page Ninkasi, non vérifiée pour ce site.',
  addr: 'Brignais',
  src: 'https://www.ninkasi.fr/',
  coordPrecision: 'centre',
  beers: [],
}

/** Une fiche où tout est connu (valeurs d'exemple, pas une brasserie réelle). */
const complete: Brasserie = {
  ...vide,
  n: 'Brasserie Exemple',
  conf: 'solide',
  addr: '1 rue de l’Exemple, 69530 Brignais',
  coordPrecision: 'address',
  verifieLe: '2026-10-01',
  contact: { tel: '04 00 00 00 00', source: 'https://exemple.test/', verifieLe: '2026-10-01' },
  horaires: [{ nature: 'accueil', sam: [['10:00', '18:00']], source: 'https://exemple.test/', verifieLe: '2026-10-01' }],
  beers: [{ type: 'ipa' }],
}

const rendu = (b: Brasserie) =>
  renderToStaticMarkup(
    createElement(Fiche, {
      brasserie: b,
      favori: false,
      onBasculerFavori: () => undefined,
      visite: undefined,
      retiree: undefined,
      onBasculerVisite: () => undefined,
      note: '',
      onEcrireNote: () => undefined,
      onImprimer: () => undefined,
      onRefermer: () => undefined,
    }),
  )

/**
 * Le texte qu'on voit, de la tête de la fiche jusqu'à « Pour moi » (exclu,
 * inchangé) : sans ce qui n'est que pour le lecteur d'écran, ni le contenu
 * d'un repli fermé (§1bis : ce qui est peint, pas le `textContent`).
 */
function texteVu(html: string, { toute = false } = {}): string {
  return (toute ? html.replace(/<summary[^>]*>[\s\S]*?<\/summary>/g, '').replace(/<\/?details[^>]*>/g, '') : html)
    .split(toute ? /$^/ : '<h4 class="fiche-titre">Pour moi</h4>')[0]
    .replace(/<span class="lecteur-seul">[^<]*<\/span>/g, ' ')
    .replace(/<h3 class="lecteur-seul"[^>]*>[^<]*<\/h3>/g, ' ')
    .replace(/(<summary[^>]*>[\s\S]*?<\/summary>)[\s\S]*?<\/details>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, '’')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    // Une balise retirée juste avant une ponctuation laissait une espace.
    .replace(/ ([.,])/g, '$1')
    .trim()
}

const mots = (texte: string) => texte.split(/[\s’']+/).filter((w) => /[\p{L}\d]/u.test(w)).length

describe('la fiche (S308)', () => {
  it('CA1 : ce qui manque se dit une fois, sans jargon de fichier', () => {
    const html = rendu(vide)
    expect(html.match(/data-testid="fiche-manque"/g)).toHaveLength(1)
    expect(texteVu(html)).toContain('Pas encore dans la fiche : son adresse, son téléphone, ses horaires et ses bières. Chercher sur Google Maps Ses bières sur Untappd Google Maps cherche par le nom et la commune : vérifiez que c’est la bonne brasserie.')
    expect(texteVu(html)).not.toMatch(/non renseigné|non référencé|pas de page à lier|non connue/i)
  })

  it('CA2 : une partie sans contenu disparaît ; avec du contenu, elle est là', () => {
    const html = rendu(vide)
    expect(html).not.toContain('data-testid="fiche-contact"')
    expect(html).not.toContain('data-testid="fiche-horaires"')
    expect(html).not.toContain('data-testid="fiche-bieres"')
    const plein = rendu(complete)
    // Le téléphone vérifié est dans la rangée d'actions (S399) ; « Joindre »
    // n'a alors rien d'autre à dire, et se tait.
    expect(plein).toMatch(/data-testid="fiche-actions"[\s\S]*Appeler le 04 00 00 00 00/)
    expect(plein).not.toContain('data-testid="fiche-contact"')
    expect(rendu({ ...complete, contact: { ...complete.contact, untappd: 'https://untappd.com/b/x/1' } } as Brasserie)).toContain(
      'data-testid="fiche-contact"',
    )
    expect(plein).toContain('data-testid="fiche-horaires"')
    expect(plein).toContain('data-testid="fiche-bieres"')
    expect(plein).not.toContain('data-testid="fiche-manque"')
  })

  it('CA3 : la fiche de Ninkasi Brignais dit moins de la moitié des mots d’avant (341, compté le 20/10)', () => {
    // Sans l'invitation à la brasserie, ajoutée ensuite par Cédric (S808) : une phrase et un lien.
    const vu = texteVu(rendu(vide))
    const invitation = /Vous êtes cette brasserie \?.*?Corriger cette fiche/.exec(vu)?.[0] ?? ''
    expect(mots(invitation)).toBeGreaterThan(0)
    expect(mots(invitation)).toBeLessThan(25)
    expect(mots(vu) - mots(invitation)).toBeLessThan(341 / 2)
  })

  it('revue adverse S308 : seules les bières manquent, la phrase reste entière', () => {
    const html = rendu({ ...complete, beers: [] })
    expect(texteVu(html)).toContain('Pas encore dans la fiche : ses bières. Ses bières sur Untappd')
    // Pas de recherche Google Maps (l'itinéraire, lui, en a un lien).
    expect(html).not.toContain('data-testid="telephone-google-maps"')
  })

  it('l’avertissement sur les horaires se voit quand il y en a, et seulement alors (revues S308)', () => {
    // Visible, pas dans le repli : texteVu retire le contenu d'un repli fermé.
    expect(texteVu(rendu(complete))).toContain('Les horaires ne sont pas garantis')
    expect(rendu(vide)).not.toContain('Les horaires ne sont pas garantis')
  })

  it('S312 CA1, CA3 : un site, trois dates : une phrase, le site une fois ; ni « Lu le » ni « Lus le » ailleurs', () => {
    const SITE = 'https://exemple.test/'
    const riche = {
      ...complete,
      src: SITE,
      verifieLe: '2026-10-17',
      contact: { tel: '04 00 00 00 00', site: SITE, source: `${SITE}contact`, verifieLe: '2026-10-16' },
      horaires: [{ nature: 'accueil', sam: [['10:00', '18:00']], source: `${SITE}horaires`, verifieLe: '2026-10-18' }],
    } as Brasserie
    const html = rendu(riche)
    const provenance = /<p[^>]*data-testid="fiche-provenance"[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[0] ?? ''
    expect(texteVu(provenance)).toMatch(
      /^Lu sur exemple\.test : la fiche le 17 octobre 2026, les coordonnées le 16 octobre 2026, les horaires le 18 octobre 2026\./,
    )
    // Toute la fiche, repli final compris (S399 : la provenance y est).
    expect(texteVu(html, { toute: true }).split('exemple.test').length - 1).toBe(1)
    expect(texteVu(html, { toute: true }).replace(texteVu(provenance), '')).not.toMatch(/Lus? le /)
  })

  it('CA4 : la provenance tient en un paragraphe ; la confiance est une phrase, sans volet (S320)', () => {
    const html = rendu(vide)
    const provenance = /<p[^>]*data-testid="fiche-provenance"[^>]*>([\s\S]*?)<\/p>/.exec(html)
    expect(provenance).not.toBeNull()
    expect(texteVu(provenance?.[0] ?? '')).toMatch(/^Source : ninkasi\.fr\b/)
    expect(html).not.toContain('fiche-sens-confiance')
    expect(texteVu(rendu(complete))).not.toMatch(/confiance/i)
    expect(texteVu(html)).not.toMatch(/confiance/i)
  })

  it('sans adresse, où mène l’itinéraire se dit en une phrase, avec la commune', () => {
    expect(texteVu(rendu(vide))).toContain('L’itinéraire mène au centre de Brignais, pas à la brasserie.')
  })
})

describe('code review du 03/12 : une fiche fermée le dit avant ses actions', () => {
  it('« Fermée » vient avant « Y aller »', () => {
    const html = rendu({ ...complete, fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } })
    const fermee = html.indexOf('data-testid="fiche-fermee"')
    const actions = html.indexOf('data-testid="fiche-actions"')
    expect(fermee).toBeGreaterThan(-1)
    expect(fermee).toBeLessThan(actions)
  })
})

describe('S424 (#413) : une fiche fermée ne dit plus qu’elle est ouverte', () => {
  const fermee: Brasserie = {
    ...complete,
    note: 'Numéro publié par la brasserie : 04 11 22 33 44.',
    horaires: [{ nature: 'accueil', lun: [['00:00', '00:00']], mar: [['00:00', '00:00']], mer: [['00:00', '00:00']], jeu: [['00:00', '00:00']], ven: [['00:00', '00:00']], sam: [['00:00', '00:00']], dim: [['00:00', '00:00']], source: 'https://exemple.test/', verifieLe: '2026-10-01' }],
    fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' },
  }

  it('ni état, ni tableau des horaires, ni avertissement, ni « Appeler » ; « Fermée » reste', () => {
    const html = rendu(fermee)
    expect(html).toContain('data-testid="fiche-fermee"')
    expect(html).not.toContain('href="tel:')
    expect(html).not.toContain('data-testid="fiche-avertissement"')
    for (const id of ['en-bref-maintenant', 'fiche-horaires', 'horaires-maintenant']) expect(html).not.toContain(`data-testid="${id}"`)
    // Le recours « Elle est ouverte ? Dites-le » (S600) n'affirme rien.
    expect(texteVu(html).replace('Elle est ouverte ? Dites-le', '')).not.toMatch(/ouvert|Appeler|horaires ne sont pas garantis/i)
    // L'adresse reste dans « En bref ».
    expect(html).toContain('data-testid="en-bref-ou"')
  })

  it('la même fiche, ouverte, les montre (le test peut échouer)', () => {
    const html = rendu({ ...fermee, fermee: undefined })
    expect(html).toContain('href="tel:')
    expect(html).toContain('data-testid="fiche-avertissement"')
    for (const id of ['en-bref-maintenant', 'fiche-horaires']) expect(html).toContain(`data-testid="${id}"`)
  })
})

describe('S426 (#429) : le tableau dit jusqu’à quand valent les horaires', () => {
  const avecDate: Brasserie = { ...complete, horaires: [{ nature: 'accueil', sam: [['10:00', '18:00']], jusquau: '2026-12-31', source: 'https://exemple.test/', verifieLe: '2026-10-01' }] }
  const tableau = (b: Brasserie, iso: string) => renderToStaticMarkup(createElement(Horaires, { brasserie: b, maintenant: new Date(iso) }))
  const validite = (b: Brasserie, iso: string) => /data-testid="horaires-validite"[^>]*>([^<]*)</.exec(tableau(b, iso))?.[1]
  /** Au-dessus du tableau : la fin proche (S774), puis la grille finie (S806). */
  const enTete = (b: Brasserie, iso: string) => /data-testid="horaires-fin-proche"[^>]*><strong>([^<]*)</.exec(tableau(b, iso))?.[1]

  it('avant la date, le jour même, puis le lendemain ; sans date, la phrase d’avant', () => {
    expect(validite(avecDate, '2026-12-16T10:00:00Z')).toBe('D’après la source, ils valent jusqu’au 31 décembre 2026.')
    // Dans la dernière semaine, la date passe au-dessus du tableau (S774).
    expect(validite(avecDate, '2026-12-31T22:30:00Z')).toBeUndefined()
    expect(enTete(avecDate, '2026-12-31T22:30:00Z')).toBe('Ces horaires s’arrêtent le 31 décembre 2026.')
    expect(enTete(avecDate, '2026-12-31T23:30:00Z')).toBe('La source les donnait jusqu’au 31 décembre 2026 : ils ne valent peut-être plus.')
    expect(validite(complete, '2027-01-02T10:00:00Z')).toBe('Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.')
  })

  it('S578 : une fermeture en cours a déjà dit sa période ; passée et seule, elle dit son année', () => {
    const F = { lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [] }
    const seule: Brasserie = { ...complete, horaires: [{ nature: 'accueil', ...F, periode: { du: '12-24', au: '01-03' }, jusquau: '2027-01-03', source: 'https://exemple.test/', verifieLe: '2026-12-27' }] }
    expect(validite(seule, '2027-01-03T10:00:00Z')).toBeUndefined()
    expect(validite(seule, '2027-01-04T10:00:00Z')).toContain('3 janvier 2027')
  })

  it('en anglais aussi', () => {
    choisirLangue('en')
    try {
      expect(validite(avecDate, '2026-12-16T10:00:00Z')).toBe('According to the source, they apply until 31 December 2026.')
      expect(enTete(avecDate, '2027-01-02T10:00:00Z')).toBe('The source gave them until 31 December 2026: they may no longer apply.')
    } finally {
      choisirLangue('fr')
    }
  })
})
