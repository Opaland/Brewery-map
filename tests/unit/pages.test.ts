import { gabaritDePage } from '../../src/core/pages'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pagesDepartements } from '../../build/pages-departements'
import { propositionSchema } from '../../src/core/curation'
import {
  ADRESSE_PUBLIQUE,
  donneesStructurees,
  echapper,
  identifiantDAdresse,
  jsonPourScript,
  pageDeBrasserie,
  pageHorsLigne, pageIntrouvable,
  pastilleDeCategorie,
  cheminDeBrasserie,
  pagesDeBrasseries,
  pagesReunies,
} from '../../src/core/pages'
import { MENTION_SANITAIRE } from '../../src/core/registre-evin'
import { validerBrasseries, type Brasserie } from '../../src/core/schema'

/**
 * S411 (#380) : une page statique par brasserie et par département. Ce
 * qu'elles disent vient de la fiche, et de rien d'autre (§0).
 */
const fiche = (plus: Partial<Brasserie> = {}): Brasserie => ({
  n: 'Brasserie de l’Été',
  c: 'Quimper',
  d: '29',
  lat: 47.99,
  lon: -4.1,
  cat: 1,
  conf: 'solide',
  note: 'Bar sur place et vente à emporter.',
  addr: '3 rue du Port, 29000 Quimper',
  src: 'https://www.exemple.fr/venir',
  coordPrecision: 'address',
  beers: [],
  verifieLe: '2026-12-01',
  ...plus,
})

const grille = (plus: object = {}) => ({
  nature: 'accueil' as const,
  lun: [],
  mar: [],
  mer: [],
  jeu: [['17:00', '22:00']],
  ven: [['17:00', '23:00']],
  sam: [['15:00', '23:00']],
  dim: [],
  source: 'https://www.exemple.fr/venir',
  verifieLe: '2026-12-01',
  ...plus,
}) as NonNullable<Brasserie['horaires']>[number]

const donnees = () => {
  const r = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
  if (!r.ok) throw new Error('data/ invalide')
  return r.brasseries
}

describe('identifiant d’adresse (CA1, CA2)', () => {
  it('minuscules sans accent, chiffres et tirets', () => {
    expect(identifiantDAdresse('Brasserie de l’Été')).toBe('brasserie-de-l-ete')
    expect(identifiantDAdresse('3 Brasseurs (Poitiers)')).toBe('3-brasseurs-poitiers')
    expect(identifiantDAdresse('Cœur & Malt')).toBe('coeur-et-malt')
  })

  // S492 : l'adresse d'une page est l'`id` figé de sa fiche, plus son nom.
  it('une fiche sans identifiant arrête le build, nommée', () => {
    expect(() => cheminDeBrasserie({ n: 'Sans Nom Fixe' })).toThrow(/Sans Nom Fixe.*identifiant/)
    expect(() => pagesDeBrasseries([{ ...donnees()[0], id: undefined }])).toThrow(/identifiant/)
  })

  it('un lot ne peut pas renommer une fiche ; l’adresse publiée tient à l’identifiant (S492)', () => {
    const proposition = (changements: object) => ({ n: 'Ninkasi Brignais', verifieLe: '2026-12-26', sources: ['https://www.exemple.fr/'], extrait: 'x', changements })
    // Témoin : la même proposition passe quand elle change autre chose (revue adverse S411).
    expect(propositionSchema.safeParse(proposition({ note: 'Autre note.' })).success).toBe(true)
    const r = propositionSchema.safeParse(proposition({ n: 'Autre nom' }))
    expect(r.success).toBe(false)
    expect(r.error?.issues).toContainEqual(expect.objectContaining({ code: 'unrecognized_keys', path: ['changements'], keys: ['n'] }))
  })
})

describe('page d’une brasserie (CA3 à CA6)', () => {
  it('dit le nom, la commune, la catégorie en mots, la note, l’adresse, la source et sa date', () => {
    const html = pageDeBrasserie(fiche(), 'brasserie-de-l-ete')
    expect(html).toContain('<h1>Brasserie de l’Été</h1>')
    expect(html).toContain('Quimper')
    expect(html).toContain('Finistère (29)')
    expect(html).toContain('<strong>Acheter et consommer sur place</strong>')
    expect(html).toContain('Bar sur place et vente à emporter.')
    expect(html).toContain('3 rue du Port, 29000 Quimper')
    expect(html).toContain('Lu sur <a href="https://www.exemple.fr/venir" rel="noopener nofollow">exemple.fr</a> le 1er décembre 2026.')
  })

  it('n’écrit rien de ce que la fiche ne porte pas', () => {
    const html = pageDeBrasserie(fiche({ addr: 'Quimper' }), 'x')
    for (const titre of ['Adresse', 'Téléphone', 'Horaires', 'Bières', 'Site']) expect(html).not.toContain(`<h2>${titre}</h2>`)
  })

  it('montre le téléphone, le site, les horaires et les bières quand ils y sont', () => {
    const html = pageDeBrasserie(
      fiche({
        contact: { tel: '02 98 00 00 00', site: 'https://www.exemple.fr/', source: 'https://www.exemple.fr/', verifieLe: '2026-12-01' },
        horaires: [grille({ remarque: 'Fermée en janvier.', jusquau: '2026-12-31' })],
        beers: [{ type: 'blonde', libelle: 'La Dorée', url: 'https://www.exemple.fr/doree' }, { type: 'ipa' }],
      }),
      'x',
    )
    expect(html).toContain('<a href="tel:+33298000000">02 98 00 00 00</a>')
    expect(html).toContain('<caption>Horaires d’accueil du public</caption>')
    expect(html).toContain('<th scope="row">Samedi</th><td>15 h – 23 h</td>')
    expect(html).toContain('<th scope="row">Lundi</th><td>fermé</td>')
    expect(html).toContain('Fermée en janvier.')
    expect(html).toContain('La source les donne jusqu’au 31 décembre 2026.')
    expect(html).toContain('>La Dorée (Blonde)</a>')
    expect(html).toContain('<li>IPA <span class="aide">(pas de page à lier)</span></li>')
  })

  it('S578 CA4 : une fermeture datée dit son année', () => {
    const F = { lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [] }
    const fermeture = grille({ ...F, periode: { du: '12-24', au: '01-03' } })
    const annee = 'Fermeture annoncée jusqu’au 3 janvier 2027.'
    expect(pageDeBrasserie(fiche({ horaires: [{ ...fermeture, jusquau: '2027-01-03' }] }), 'x')).toContain(annee)
    expect(pageDeBrasserie(fiche({ horaires: [{ ...fermeture, periode: { du: '01-01', au: '01-01' }, jusquau: '2027-01-01' }] }), 'x')).toContain('Fermeture annoncée jusqu’au 1er janvier 2027.')
    expect(pageDeBrasserie(fiche({ horaires: [fermeture] }), 'x')).not.toContain('Fermeture annoncée')
  })

  it('S578 CA4 : une fermeture passée quitte la page, et lui rend ses heures structurées', () => {
    const F = { lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [] }
    const b = fiche({ horaires: [grille({ ...F, periode: { du: '12-24', au: '01-03' }, jusquau: '2027-01-03' }), grille()] })
    const pendant = pageDeBrasserie(b, 'x', new Date('2027-01-03T12:00:00Z'))
    const apres = pageDeBrasserie(b, 'x', new Date('2027-01-04T12:00:00Z'))
    expect(pendant).toContain('Fermé au public')
    expect(pendant).not.toContain('OpeningHoursSpecification')
    expect(apres).not.toContain('Fermé au public')
    expect(apres).toContain('OpeningHoursSpecification')
  })

  it('« À confirmer » : le dit, avec sa raison, sans « Ce que dit la source »', () => {
    const html = pageDeBrasserie(fiche({ cat: 0, conf: '', src: '', note: 'Aucune source fiable lue pour cette brasserie.' }), 'x')
    expect(html).toContain('<strong>À confirmer</strong>')
    expect(html).toContain('<strong>Pourquoi :</strong> Aucune source fiable lue pour cette brasserie.')
    expect(html).not.toContain('Ce que dit la source')
    expect(html).toContain('Aucune source n’a encore été lue')
    expect(html).toContain('reste à confirmer')
  })

  it('S485 : la pastille de la catégorie devant son libellé ; aucune sur une brasserie fermée', () => {
    expect(pageDeBrasserie(fiche({ cat: 2 }), 'x')).toContain('<p class="etat"><span class="pastille cat-2" aria-hidden="true"></span>Ce qu’on peut y faire : <strong>')
    expect(pageDeBrasserie(fiche({ cat: 0, conf: 'faible' }), 'x')).toContain('<p class="etat"><span class="pastille cat-0" aria-hidden="true"></span><strong>')
    const fermee = pageDeBrasserie(fiche({ fermee: { source: 'https://annuaire.exemple.fr/x', verifieLe: '2026-11-02' } }), 'x')
    expect(fermee).not.toContain('class="pastille')
    expect(pastilleDeCategorie(4)).toBe('<span class="pastille cat-4" aria-hidden="true"></span>')
  })

  it('fermée : le dit, sans horaires ni téléphone, dans la page comme dans les données structurées', () => {
    const b = fiche({
      fermee: { source: 'https://annuaire.exemple.fr/x', verifieLe: '2026-11-02' },
      contact: { tel: '02 98 00 00 00', source: 'https://www.exemple.fr/', verifieLe: '2026-12-01' },
      horaires: [grille()],
    })
    const html = pageDeBrasserie(b, 'x')
    expect(html).toContain('<strong>Fermée</strong>, d’après')
    expect(html).not.toContain('<h2>Horaires</h2>')
    expect(html).not.toContain('tel:')
    expect(html).not.toContain('Ce qu’on peut y faire : <strong>')
    expect(html).not.toContain('ouvert maintenant')
    expect(html).not.toContain('application/ld+json')
    expect(donneesStructurees(b, 'x')).toBeUndefined()
  })

  it('fermée, « À confirmer » et sans source : la fermeture a sa source, la note reste dite, rien ne se contredit', () => {
    const html = pageDeBrasserie(
      fiche({ cat: 0, conf: '', src: '', note: 'Cessation d’activité enregistrée.', fermee: { source: 'https://annuaire.exemple.fr/x', verifieLe: '2026-11-02' } }),
      'x',
    )
    expect(html).toContain('Cessation d’activité enregistrée.')
    expect(html).not.toContain('Aucune source n’a encore été lue')
    expect(html).toContain('Sa fermeture est lue sur')
  })

  it('échappe tout texte venu de data/, dans le HTML et dans le JSON-LD', () => {
    const mechant = '</script><img src=x onerror="alert(1)"> & <b>'
    const html = pageDeBrasserie(fiche({ n: mechant, note: mechant, addr: `1 rue ${mechant}` }), 'x')
    expect(html).not.toContain('<img src=x')
    expect(html).not.toContain('<b>')
    expect(html.match(/<\/script>/g)).toHaveLength(1)
    expect(echapper(`<a href="x">'`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;')
    expect(jsonPourScript({ a: '</script>&' })).toBe('{"a":"\\u003c/script\\u003e\\u0026"}')
    expect(JSON.parse(jsonPourScript({ a: '</script>&' }))).toEqual({ a: '</script>&' })
  })

  it('un lien qui n’est pas http(s) n’est jamais un lien', () => {
    const b = { ...fiche(), src: 'javascript:alert(1)#https://x' }
    expect(pageDeBrasserie(b, 'x')).not.toContain('href="javascript:')
  })

  it('porte la mention sanitaire, le lien vers l’application, son département, l’adresse canonique et Open Graph', () => {
    const html = pageDeBrasserie(fiche(), 'brasserie-de-l-ete')
    expect(html).toContain(MENTION_SANITAIRE)
    expect(html).toContain('href="../../#fiche=Brasserie%20de%20l%E2%80%99%C3%89t%C3%A9"')
    expect(html).toContain('href="../../departements/29/"')
    expect(html).toContain(`<link rel="canonical" href="${ADRESSE_PUBLIQUE}brasseries/brasserie-de-l-ete/">`)
    expect(html).toContain('<meta property="og:title" content="Brasserie de l’Été, brasserie à Quimper (29) · Mousse de Poche">')
    expect(html).not.toMatch(/<script(?! type="application\/ld\+json")/)
  })
})

describe('S412 (#381) : la même brasserie sur OpenStreetMap', () => {
  it('le lien quand la fiche a son objet, et rien sinon', () => {
    const html = pageDeBrasserie(fiche({ osm: 'way/12' }), 'x')
    expect(html).toContain('href="https://www.openstreetmap.org/way/12"')
    expect(html).toContain('Voir et corriger sur OpenStreetMap')
    expect(pageDeBrasserie(fiche(), 'x')).not.toContain('Voir et corriger')
  })
})

describe('données structurées (CA5)', () => {
  it('un Brewery, avec la position seulement à l’adresse vérifiée', () => {
    expect(donneesStructurees(fiche(), 'u')).toMatchObject({ '@type': 'Brewery', name: 'Brasserie de l’Été', geo: { latitude: 47.99, longitude: -4.1 } })
    expect(donneesStructurees(fiche({ coordPrecision: 'osm' }), 'u')).not.toHaveProperty('geo')
    expect(donneesStructurees(fiche({ coordPrecision: 'centre' }), 'u')).not.toHaveProperty('geo')
    expect(donneesStructurees(fiche({ coordPrecision: 'commune' }), 'u')).not.toHaveProperty('geo')
  })

  it('S814 (#654) : sameAs porte la fiche OpenStreetMap et l’élément Wikidata', () => {
    expect(donneesStructurees(fiche({ osm: 'way/12', wikidata: 'Q42' }), 'u')?.sameAs).toEqual(expect.arrayContaining(['https://www.openstreetmap.org/way/12', 'https://www.wikidata.org/wiki/Q42']))
  })

  it('l’adresse de rue seulement quand la fiche en a une', () => {
    expect(donneesStructurees(fiche(), 'u')?.address).toMatchObject({ streetAddress: '3 rue du Port', postalCode: '29000', addressLocality: 'Quimper' })
    expect(donneesStructurees(fiche({ addr: 'Quimper' }), 'u')?.address).not.toHaveProperty('streetAddress')
    // S728 (#466) : le code seul, sans voie, n'en invente pas une ; sans code postal, l'adresse reste entière.
    // La commune de l'adresse l'emporte sur celle de la fiche (revue adverse S728).
    expect(donneesStructurees(fiche({ addr: '1 rue X, 01130 Nantua' }), 'u')?.address).toMatchObject({ postalCode: '01130', addressLocality: 'Nantua' })
    expect(donneesStructurees(fiche({ addr: '29000 Quimper' }), 'u')?.address).toEqual({ '@type': 'PostalAddress', postalCode: '29000', addressLocality: 'Quimper', addressCountry: 'FR' })
    expect(donneesStructurees(fiche({ addr: 'Lieu-dit Kerveguen' }), 'u')?.address).toEqual({ '@type': 'PostalAddress', streetAddress: 'Lieu-dit Kerveguen', addressLocality: 'Quimper', addressCountry: 'FR' })
  })

  it('les heures d’un bloc d’accueil unique, sans saison ni remarque', () => {
    const d = donneesStructurees(fiche({ horaires: [grille()] }), 'u')
    expect(d?.['openingHoursSpecification']).toHaveLength(3)
    expect(d?.['openingHoursSpecification']).toContainEqual({ '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Saturday', opens: '15:00', closes: '23:00' })
    expect(donneesStructurees(fiche({ horaires: [grille({ remarque: 'Sur rendez-vous.' })] }), 'u')).not.toHaveProperty('openingHoursSpecification')
    expect(donneesStructurees(fiche({ horaires: [grille({ periode: { du: '07-01', au: '08-31' } })] }), 'u')).not.toHaveProperty('openingHoursSpecification')
    expect(donneesStructurees(fiche({ horaires: [grille({ nature: 'vente' })] }), 'u')).not.toHaveProperty('openingHoursSpecification')
  })

  it('la fin de validité dite par la source accompagne chaque créneau', () => {
    const d = donneesStructurees(fiche({ horaires: [grille({ jusquau: '2026-12-31' })] }), 'u')
    expect(d?.['openingHoursSpecification']).toContainEqual(expect.objectContaining({ validThrough: '2026-12-31' }))
  })
})

describe('l’ensemble des pages (CA7)', () => {
  it('aucune description ne promet une source ou une date que la fiche n’a pas', () => {
    const sansDate = fiche()
    delete sansDate.verifieLe
    const html = pageDeBrasserie(sansDate, 'x')
    expect(html).not.toMatch(/date de vérification/)
    expect(html).toContain('acheter et consommer sur place, d’après sa source.')
    expect(html).toContain('>exemple.fr</a>.</p>')
  })

  it('data/ : une page par fiche, fermées comprises, chacune à son adresse', () => {
    const fiches = donnees()
    const pages = pagesDeBrasseries(fiches)
    expect(pages).toHaveLength(fiches.length)
    expect(new Set(pages.map((p) => p.chemin)).size).toBe(fiches.length)
    expect(pages.map((p) => p.chemin)).toContain('brasseries/69-brignais-ninkasi-brignais/index.html')
    // L'adresse ne suit ni le nom ni la commune (S492, #192) : elle tient à l'`id`.
    expect(cheminDeBrasserie({ id: '69-brignais-ninkasi-brignais', n: 'Ninkasi, nouveau nom' })).toBe('brasseries/69-brignais-ninkasi-brignais/')
  })

  // §4ter : le plan du site et les pages par département (S432) nomment ces pages ; ils doivent les nommer toutes, à leur adresse.
  it('le plan du site nomme chaque page de brasserie, et la page d’un département y renvoie', () => {
    const fiches = donnees()
    const ecrites = pagesDepartements(fiches)
    const plan = ecrites.find((p) => p.chemin === 'sitemap.xml')?.contenu ?? ''
    for (const p of pagesDeBrasseries(fiches)) expect(plan).toContain(`<loc>${ADRESSE_PUBLIQUE}${p.chemin.replace(/index\.html$/, '')}</loc>`)
    const rhone = ecrites.find((p) => p.chemin === 'departements/69/index.html')?.contenu ?? ''
    expect(rhone).toContain('<a href="../../brasseries/69-brignais-ninkasi-brignais/">Sa page</a>')
    expect(rhone).toContain(`"url":"${ADRESSE_PUBLIQUE}brasseries/69-brignais-ninkasi-brignais/"`)
  })

  it('l’adresse publique est celle qu’index.html annonce', () => {
    expect(readFileSync('index.html', 'utf8')).toContain(`<meta property="og:url" content="${ADRESSE_PUBLIQUE}" />`)
  })
})

describe('S648 : la page 404', () => {
  const { chemin, contenu } = pageIntrouvable()

  it('CA1 : servie par Pages sous ce nom, elle ramène à l’application et aux départements, en deux langues', () => {
    expect(chemin).toBe('404.html')
    expect(contenu).toContain('<h1>Cette page n’existe pas</h1>')
    expect(contenu).toContain(`<a class="bouton" href="${ADRESSE_PUBLIQUE}">Ouvrir l’application</a>`)
    expect(contenu).toContain('lang="en">This page does not exist.')
    expect(contenu).toContain(MENTION_SANITAIRE)
  })

  it('CA2 : aucun lien relatif, elle est servie à toute profondeur', () => {
    const liens = [...contenu.matchAll(/(?:href|src)="([^"]*)"/g)].map((m) => m[1])
    expect(liens.length).toBeGreaterThan(6)
    expect(liens.filter((l) => !l.startsWith('https://'))).toEqual([])
  })

  it('CA3 : ni indexée, ni d’adresse à elle, ni au plan du site', () => {
    expect(contenu).toContain('<meta name="robots" content="noindex">')
    expect(contenu).not.toMatch(/rel="canonical"|og:url/)
    expect(pagesDepartements([fiche({ id: '29-quimper-essai' })]).find((p) => p.chemin === 'sitemap.xml')?.contenu).not.toContain('404')
    // Les autres pages gardent la leur.
    expect(pageDeBrasserie(fiche(), 'x')).toMatch(/rel="canonical"[\s\S]*og:url/)
    expect(pageDeBrasserie(fiche(), 'x')).not.toContain('noindex')
  })
})

describe('S720 : le pied des pages statiques', () => {
  it('CA4 : il mène aux nouveautés (#549)', () => {
    const html = gabaritDePage({ chemin: 'departements/', racine: '../', titre: 'T', description: 'D', corps: '' })
    expect(html.slice(html.indexOf('<footer>'))).toContain('href="../nouveautes/"')
  })
})

describe('S803 : la page de repli hors ligne', () => {
  const { chemin, contenu } = pageHorsLigne()

  it('CA6 : elle mène à l’application, réessaie l’adresse demandée, en deux langues, sans être indexée', () => {
    expect(chemin).toBe('hors-ligne.html')
    expect(contenu).toContain('<h1>Cette page demande une connexion</h1>')
    expect(contenu).toContain('<a class="bouton" href="./">Ouvrir l’application</a>')
    expect(contenu).toContain('<a href="">Réessayer</a>')
    expect(contenu).toContain('lang="en">This page needs a connection.')
    expect(contenu).toContain('<meta name="robots" content="noindex">')
  })

  it('CA6 : chaque lien interne commence par « ./ », que le service worker ramène à la racine', () => {
    const liens = [...contenu.matchAll(/(?:href|src)="([^"]*)"/g)].map((m) => m[1])
    expect(liens.length).toBeGreaterThan(8)
    expect(liens.filter((l) => l !== '' && !l.startsWith('./') && !l.startsWith('https://'))).toEqual([])
  })
})

/** S816 CA1 (#654) : l'adresse d'une fiche réunie à une autre mène à la nouvelle, sans script. */
describe('les pages des fiches réunies (S816 CA1)', () => {
  const nouvelle = fiche({ id: '29-quimper-nouvelle', n: 'Nouvelle & Co' })

  it('une page à l’ancienne adresse, qui renvoie à la nouvelle sans script', () => {
    const [page, ...autres] = pagesReunies({ '29-quimper-ancienne': '29-quimper-nouvelle' }, [nouvelle])
    expect(autres).toEqual([])
    expect(page.chemin).toBe('brasseries/29-quimper-ancienne/index.html')
    expect(page.contenu).toContain('<meta http-equiv="refresh" content="0; url=../29-quimper-nouvelle/">')
    expect(page.contenu).toContain(`<link rel="canonical" href="${ADRESSE_PUBLIQUE}brasseries/29-quimper-nouvelle/">`)
    expect(page.contenu).toContain('<a href="../29-quimper-nouvelle/">Nouvelle &amp; Co</a>')
    expect(page.contenu).toContain('lang="en"')
    expect(page.contenu).not.toContain('<script')
  })

  it('une table qui ne mène à aucune fiche, ou qui écraserait une page, arrête le build', () => {
    expect(() => pagesReunies({ ancienne: 'absente' }, [nouvelle])).toThrow(/absente/)
    expect(() => pagesReunies({ '29-quimper-nouvelle': '29-quimper-nouvelle' }, [nouvelle])).toThrow(/29-quimper-nouvelle/)
  })
})
