import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { propositionSchema } from '../../src/core/curation'
import {
  ADRESSE_PUBLIQUE,
  donneesStructurees,
  echapper,
  identifiantDAdresse,
  identifiants,
  jsonPourScript,
  pageDeBrasserie,
  pageDeDepartement,
  planDuSite,
  toutesLesPages,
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
  km: 600,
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

  it('deux noms qui donnent la même adresse arrêtent le build, nommés', () => {
    expect(() => identifiants([{ n: 'La Canaille' }, { n: 'La Cânaille' }])).toThrow(/La Canaille.*La Cânaille/)
    expect(() => identifiants([{ n: '???' }])).toThrow(/aucune adresse/)
  })

  it('les fiches de data/ ont chacune la leur, au bon format', () => {
    const ids = identifiants(donnees())
    expect(ids.size).toBe(donnees().length)
    for (const id of ids.values()) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('un lot ne peut pas renommer une fiche : l’adresse publiée tient au nom', () => {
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
    expect(html).toContain('Lu sur <a href="https://www.exemple.fr/venir" rel="noopener nofollow">exemple.fr</a> le 1 décembre 2026.')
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
    expect(html).toContain('<li>IPA</li>')
  })

  it('« À confirmer » : le dit, avec sa raison, sans « Ce que dit la source »', () => {
    const html = pageDeBrasserie(fiche({ cat: 0, conf: '', src: '', note: 'Aucune source fiable lue pour cette brasserie.' }), 'x')
    expect(html).toContain('<strong>À confirmer</strong>')
    expect(html).toContain('<strong>Pourquoi :</strong> Aucune source fiable lue pour cette brasserie.')
    expect(html).not.toContain('Ce que dit la source')
    expect(html).toContain('Aucune source n’a encore été lue')
    expect(html).toContain('reste à confirmer')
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
    expect(html).toContain('href="../../d/29/"')
    expect(html).toContain(`<link rel="canonical" href="${ADRESSE_PUBLIQUE}b/brasserie-de-l-ete/">`)
    expect(html).toContain('<meta property="og:title" content="Brasserie de l’Été, brasserie à Quimper (29) · Mousse de Poche">')
    expect(html).not.toMatch(/<script(?! type="application\/ld\+json")/)
  })
})

describe('données structurées (CA5)', () => {
  it('un Brewery, avec la position seulement quand elle est celle du lieu', () => {
    expect(donneesStructurees(fiche(), 'u')).toMatchObject({ '@type': 'Brewery', name: 'Brasserie de l’Été', geo: { latitude: 47.99, longitude: -4.1 } })
    expect(donneesStructurees(fiche({ coordPrecision: 'osm' }), 'u')).toHaveProperty('geo')
    expect(donneesStructurees(fiche({ coordPrecision: 'centre' }), 'u')).not.toHaveProperty('geo')
    expect(donneesStructurees(fiche({ coordPrecision: 'commune' }), 'u')).not.toHaveProperty('geo')
  })

  it('l’adresse de rue seulement quand la fiche en a une', () => {
    expect(donneesStructurees(fiche(), 'u')?.address).toMatchObject({ streetAddress: '3 rue du Port, 29000 Quimper', addressLocality: 'Quimper' })
    expect(donneesStructurees(fiche({ addr: 'Quimper' }), 'u')?.address).not.toHaveProperty('streetAddress')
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

describe('département, plan du site et ensemble (CA7)', () => {
  it('la page d’un département liste ses fiches par commune, avec ce qu’on peut y faire', () => {
    const a = fiche({ n: 'Zèbre', c: 'Brest' })
    const b = fiche({ n: 'Abeille', c: 'Quimper', cat: 0, conf: '', src: '' })
    const html = pageDeDepartement('29', [b, a], identifiants([a, b]))
    expect(html).toContain('2 brasseries artisanales.')
    expect(html).not.toContain('chacune avec sa source')
    expect(html.indexOf('Zèbre')).toBeLessThan(html.indexOf('Abeille'))
    expect(html).toContain('<a href="../../b/abeille/">Abeille</a>, Quimper : à confirmer')
  })

  it('une fiche fermée reste listée, dite fermée, et ne compte pas parmi les brasseries', () => {
    const a = fiche({ n: 'Ouverte' })
    const f = fiche({ n: 'Partie', fermee: { source: 'https://annuaire.exemple.fr/x', verifieLe: '2026-11-02' } })
    const html = pageDeDepartement('29', [a, f], identifiants([a, f]))
    expect(html).toContain('1 brasserie artisanale, et 1 fermée.')
    expect(html).toContain('>Partie</a>, Quimper : fermée')
  })

  it('aucune description ne promet une source ou une date que la fiche n’a pas', () => {
    const sansDate = fiche()
    delete sansDate.verifieLe
    const html = pageDeBrasserie(sansDate, 'x')
    expect(html).not.toMatch(/date de vérification/)
    expect(html).toContain('acheter et consommer sur place, d’après sa source.')
    expect(html).toContain('>exemple.fr</a>.</p>')
  })

  it('le plan du site liste l’accueil et chaque page, en adresses complètes', () => {
    const xml = planDuSite(['b/x/', 'd/29/'])
    expect(xml).toContain(`<loc>${ADRESSE_PUBLIQUE}</loc>`)
    expect(xml).toContain(`<loc>${ADRESSE_PUBLIQUE}b/x/</loc>`)
    expect(xml.match(/<url>/g)).toHaveLength(3)
  })

  it('data/ : une page par fiche, une par département, le sommaire et le plan', () => {
    const fiches = donnees()
    const { fichiers } = toutesLesPages(fiches)
    const departements = new Set(fiches.map((b) => b.d))
    expect([...fichiers.keys()].filter((f) => f.startsWith('b/'))).toHaveLength(fiches.length)
    expect([...fichiers.keys()].filter((f) => /^d\/[^/]+\/index\.html$/.test(f))).toHaveLength(departements.size)
    expect(fichiers.has('d/index.html')).toBe(true)
    expect(fichiers.get('sitemap.xml')?.match(/<url>/g)).toHaveLength(fiches.length + departements.size + 2)
  })

  it('l’adresse publique est celle qu’index.html annonce', () => {
    expect(readFileSync('index.html', 'utf8')).toContain(`<meta property="og:url" content="${ADRESSE_PUBLIQUE}" />`)
  })
})
