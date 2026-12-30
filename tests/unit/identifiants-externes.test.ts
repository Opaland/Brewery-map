import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appliquerLot, lireLot, revuesDuLot } from '../../src/core/curation'
import type { CommuneFrance, Rectangle } from '../../src/core/communes'
import { clesDesLots, defautDeLIdentifiant, objetsDeLExtraction, rapprocher, type ObjetOsm } from '../../src/core/identifiants-externes'
import { urlObjetOsm } from '../../src/core/position-osm'
import { validerBrasseries, type Brasserie } from '../../src/core/schema'
import { lireNoeudsParPaquets } from '../../outils/noeuds-osm'

/** S412 (#381) : le lien d'une fiche vers OpenStreetMap et Wikidata, seulement quand il est sûr. */
const FICHE = {
  id: '64-saint-palais-brasserie-luma',
  n: 'Brasserie Luma',
  c: 'Saint-Palais',
  d: '64',
  lat: 43.33,
  lon: -1.03,
  cat: 0,
  conf: '',
  note: 'Essai.',
  addr: '95 Ainaren Karrika, 64120 Saint-Palais',
  src: '',
  coordPrecision: 'address',
  beers: [],
} as Brasserie
const MARCOUSSIS = {
  ...FICHE,
  id: '91-marcoussis-brasserie-artisanale-de-marcoussis-ox',
  n: 'Brasserie artisanale de Marcoussis (OX)',
  c: 'Marcoussis',
  d: '91',
  lat: 48.6593,
  lon: 2.2077,
  addr: "50 route d'Orsay, 91460 Marcoussis",
  contact: { site: 'https://brasserie-ox.fr/', source: 'https://brasserie-ox.fr/', verifieLe: '2026-12-01' },
} as Brasserie
const COMMUNES: CommuneFrance[] = [['Saint-Palais', '64', 43.33, -1.03], ['Garris', '64', 43.36, -1.06]]
const RECTANGLES: Record<string, Rectangle> = { '64': [43, -2, 44, 0] }
const avecSite = (site: string): Partial<Brasserie> => ({ contact: { site, source: site, verifieLe: '2026-12-01' } })
const objet = (o: Partial<ObjetOsm> = {}): ObjetOsm => ({ osm: 'node/1', nom: 'Luma', commune: 'Saint-Palais', lat: 43.331, lon: -1.03, ...o })
const LOIN = { lat: 43.36 }
const SANS_CLE = new Map<string, string>()
const seul = (b: Partial<Brasserie>, objets: ObjetOsm[], cles: ReadonlyMap<string, string> = SANS_CLE, autres: Brasserie[] = []) => {
  const r = rapprocher([{ ...FICHE, ...b }, ...autres], objets, cles)
  return r.surs.find((s) => s.n === FICHE.n)?.osm ?? r.ecartees.find((e) => e.n === FICHE.n)?.raison
}

describe('CA1 : le schéma', () => {
  const valide = (b: object) => validerBrasseries([{ ...FICHE, ...b }]).ok
  it('la forme des deux champs', () => {
    for (const osm of ['node/12', 'way/3', 'relation/45']) expect(valide({ osm }), osm).toBe(true)
    for (const osm of ['12', 'node/', 'node/012', 'node/1 ', 'https://www.openstreetmap.org/node/1', 'area/1']) expect(valide({ osm }), osm).toBe(false)
    expect(valide({ wikidata: 'Q10939' })).toBe(true)
    for (const wikidata of ['10939', 'Q', 'Q0', 'q1', 'P1', 'Q1;Q2']) expect(valide({ wikidata }), wikidata).toBe(false)
  })
  it('un objet n’est qu’à une fiche', () => {
    const deux = validerBrasseries([{ ...FICHE, osm: 'node/1' }, { ...FICHE, id: '64-saint-palais-autre', n: 'Autre', osm: 'node/1' }])
    expect(deux.ok ? '' : deux.erreurs.join()).toContain('objet OpenStreetMap déjà pris')
  })
})

describe('CA2 : ce qui est sûr, et ce qui ne l’est pas', () => {
  it('le même nom au même endroit', () => {
    expect(seul({}, [objet()])).toBe('node/1')
    expect(seul({ coordPrecision: 'osm' }, [objet()])).toBe('node/1')
    expect(seul({}, [objet({ lat: 43.3334 })])).toContain('sans preuve')
    expect(seul({}, [objet({ nom: 'Autre' })])).toBeUndefined()
  })
  it('un nom seulement contenu ne suffit pas sans le site', () => {
    const nom = 'Luma et ses mousses'
    expect(seul({}, [objet({ nom })])).toContain('sans preuve')
    expect(seul(avecSite('https://luma.fr/contact'), [objet({ nom, site: 'http://www.luma.fr' })])).toBe('node/1')
    expect(seul(avecSite('https://luma.fr'), [objet({ nom, site: 'https://luma.fr', ...LOIN })])).toContain('sans preuve')
  })
  it('au centre de la commune : le nom ne suffit pas, le site le confirme', () => {
    const centre = { coordPrecision: 'centre' as const }
    expect(seul(centre, [objet()])).toContain('sans preuve')
    expect(seul({ ...centre, ...avecSite('https://luma.fr') }, [objet({ site: 'https://luma.fr', ...LOIN })])).toBe('node/1')
    expect(seul({ ...centre, ...avecSite('https://luma.fr') }, [objet({ site: 'https://luma.fr', commune: 'Garris', ...LOIN })])).toContain('à Garris')
    // Un réseau partagé n'est pas le site d'une brasserie.
    expect(seul({ ...centre, ...avecSite('https://www.facebook.com/luma') }, [objet({ site: 'https://www.facebook.com/autre' })])).toContain('sans preuve')
    // Ni l'une ni l'autre n'a de site : ce n'est pas « le même ».
    expect(seul(centre, [objet({ ...LOIN })])).toContain('sans preuve')
  })
  it('deux objets, ou deux fiches : aucun', () => {
    expect(seul({}, [objet(), objet({ osm: 'way/2' })])).toContain('2 objets la désignent (node/1, way/2)')
    const autre = { ...FICHE, id: '64-saint-palais-luma-bar', n: 'Luma Bar', lat: 43.34 }
    expect(seul({}, [objet()], SANS_CLE, [autre])).toContain('node/1 désigne aussi « Luma Bar »')
  })
  it('la clé d’une campagne choisit l’objet, s’il confirme encore la fiche', () => {
    const cle = new Map([['way/2', FICHE.n]])
    expect(seul({}, [objet(), objet({ osm: 'way/2' })], cle)).toBe('way/2')
    expect(seul({ coordPrecision: 'centre' }, [objet({ osm: 'way/2', ...LOIN })], cle)).toBe('way/2')
    expect(seul({}, [objet({ osm: 'way/2', nom: 'Le Franc' })], cle)).toBe('way/2')
    expect(seul({ coordPrecision: 'centre' }, [objet({ osm: 'way/2', nom: 'Le Franc', ...LOIN })], cle)).toContain('ne la confirme plus')
    // L'objet que la campagne a donné à une autre fiche n'est pas celui de celle-ci.
    expect(seul({}, [objet()], new Map([['node/1', 'Autre']]))).toContain('« Autre » par un lot')
    // La clé vise un objet qui n'est plus une brasserie : rien n'est repris à sa place.
    expect(seul({}, [objet()], cle)).toContain('way/2')
  })
  it('deux objets donnés à la même fiche par les lots : aucun', () => {
    expect(seul({}, [objet(), objet({ osm: 'way/2' })], new Map([['node/1', FICHE.n], ['way/2', FICHE.n]]))).toContain('2 objets')
  })
  it('un objet noté ailleurs que la fiche n’est pas gardé sur son nom', () => {
    const cle = new Map([['way/2', FICHE.n]])
    const note = (b: Partial<Brasserie>, o: Partial<ObjetOsm>) => seul(b, [objet({ osm: 'way/2', ...o })], cle)
    const centre = { coordPrecision: 'centre' as const, addr: 'Saint-Palais' }
    expect(note({}, { lat: 43.3334 })).toContain('à 0,4 km de son adresse')
    expect(note(avecSite('https://luma.fr'), { site: 'https://luma.fr', ...LOIN })).toContain('à 3,3 km de son adresse')
    expect(note(centre, { ...LOIN, commune: 'Garris' })).toContain('à Garris, pas à Saint-Palais')
    // 95 % des fiches à l'adresse sont à 4 km au plus du centre de leur commune.
    expect(note(centre, { lat: 43.3658 })).toBe('way/2')
    expect(note(centre, { lat: 43.3664 })).toContain('à 4,0 km de sa commune')
    expect(note({ ...centre, addr: '3 rue du Pont, 64120 Saint-Palais' }, { ...LOIN, rue: 'Route de Garris' })).toContain('rue « Route de Garris »')
  })
  it('la même rue, loin du point : gardée dans la commune, pas dans une autre', () => {
    const cle = new Map([['way/2', FICHE.n]])
    const note = (o: Partial<ObjetOsm>) => seul({}, [objet({ osm: 'way/2', ...o })], cle)
    expect(note({ ...LOIN, rue: 'Ainaren Karrika' })).toBe('way/2')
    expect(note({ ...LOIN, rue: 'Ainaren Karrika', commune: 'Garris' })).toContain('à Garris')
    expect(note({ lat: 43.38, rue: 'Ainaren Karrika' })).toContain('de son adresse')
    expect(note({ ...LOIN, rue: 'Bixta Eder Karrika' })).toContain('de son adresse')
    expect(note({ ...LOIN, rue: 'Rue de Saint-Palais' })).toContain('de son adresse')
  })
  it('un autre objet est à l’adresse : le noté est laissé, l’autre fait sa propre preuve', () => {
    const cle = new Map([['way/2', FICHE.n]])
    const loin = objet({ osm: 'way/2', rue: 'Ainaren Karrika', ...LOIN })
    expect(seul({}, [loin, objet()], cle)).toBe('node/1')
    expect(seul(avecSite('https://luma.fr'), [loin, objet({ nom: 'Autre', site: 'https://luma.fr' })], cle)).toContain('node/1 est à son adresse')
    expect(seul({}, [loin, objet({ nom: 'Autre' })], cle)).toBe('way/2')
  })
  it('un objet dit disparu n’est pas gardé', () => {
    expect(seul({}, [objet({ disparu: true })])).toContain('dit disparu')
    expect(seul({}, [objet({ disparu: true })], new Map([['node/1', FICHE.n]]))).toContain('dit disparu')
  })
  it('Marcoussis : le lot notait un point au nom proche ; l’objet à l’adresse est l’autre', () => {
    const fiches = [{ ...MARCOUSSIS }]
    const note = { osm: 'node/11987264719', nom: 'Brasserie de Marcoussis', commune: 'Marcoussis', lat: 48.6438, lon: 2.2246 }
    const ox = { osm: 'way/146093848', nom: 'Brasserie Ox', commune: 'Marcoussis', lat: 48.65929, lon: 2.20768, site: 'https://brasserie-ox.fr/', rue: 'Route d\'Orsay' }
    const cle = new Map([[note.osm, MARCOUSSIS.n]])
    expect(rapprocher(fiches, [note, ox], cle).surs.map((s) => [s.osm, s.preuve])).toEqual([[ox.osm, 'même site, au même endroit']])
    expect(rapprocher(fiches, [note], cle).surs).toEqual([])
    const reponse = { elements: [{ type: 'node', id: 11987264719, lat: note.lat, lon: note.lon, tags: { craft: 'brewery', name: note.nom } }] }
    expect(defautDeLIdentifiant(MARCOUSSIS, { osm: note.osm }, reponse, [['Marcoussis', '91', 48.6463, 2.2196]], { '91': [48.2, 1.9, 48.8, 2.6] })).toContain('de son adresse')
  })
  it('Wikidata : l’étiquette de l’objet, si elle n’est qu’à lui', () => {
    const wikidata = (objets: ObjetOsm[]) => rapprocher([FICHE], objets, SANS_CLE).surs[0]?.wikidata
    expect(wikidata([objet({ wikidata: 'Q5' })])).toBe('Q5')
    expect(wikidata([objet()])).toBeUndefined()
    expect(wikidata([objet({ wikidata: 'Q5;Q6' })])).toBeUndefined()
    expect(wikidata([objet({ wikidata: 'Q5' }), objet({ osm: 'node/9', nom: 'Ailleurs', wikidata: 'Q5' })])).toBeUndefined()
  })
})

describe('ce que les lots et Overpass ont écrit', () => {
  it('les clés de lecture et les « Même brasserie que le point OSM »', () => {
    const cles = clesDesLots(
      [[{ cle: 'node/7', n: 'A' }, { cle: 'sirene:1', n: 'B' }, { cle: 'node/8', n: 'Partie' }]],
      [{ ajouts: [{ fiche: { n: 'C' }, choix: 'Même brasserie que le point OSM way/9.' }] }],
      new Set(['A', 'B', 'C']),
    )
    expect([...cles]).toEqual([['node/7', 'A'], ['way/9', 'C']])
  })
  it('un objet sans nom, ou écarté à la main, n’est pas comparé', () => {
    const e = (id: number, tags: Record<string, string>) => ({ type: 'node', id, lat: 43.33, lon: -1.03, tags })
    const lus = objetsDeLExtraction([e(1, { name: 'Luma', website: 'https://luma.fr', wikidata: 'Q5', 'brand:wikidata': 'Q6' }), e(2, {}), e(13098373138, { name: 'Luma' })], COMMUNES, RECTANGLES)
    expect(lus).toEqual([{ osm: 'node/1', nom: 'Luma', commune: 'Saint-Palais', lat: 43.33, lon: -1.03, site: 'https://luma.fr', wikidata: 'Q5' }])
  })
})

describe('ce qu’OpenStreetMap dit d’un lieu disparu', () => {
  const lu = (tags: Record<string, string>) => objetsDeLExtraction([{ type: 'node', id: 1, lat: 43.33, lon: -1.03, tags: { name: 'Luma', craft: 'brewery', ...tags } }], COMMUNES, RECTANGLES).at(0)
  it('ses étiquettes, et la question d’un « fixme »', () => {
    for (const tags of [{ fixme: 'Cette brasserie a apparemment disparu' }, { FIXME: 'Est-ce que ça existe encore ?' }, { 'disused:craft': 'brewery' }, { closed: 'yes' }, { end_date: '2024' }] as Record<string, string>[]) expect(lu(tags)?.disparu, JSON.stringify(tags)).toBe(true)
  })
  it('pas ce qu’était le lieu avant, ni une position à préciser', () => {
    for (const tags of [{}, { 'disused:shop': 'yes' }, { 'was:amenity': 'bar' }, { 'disused:craft': 'hvac' }, { fixme: 'position brasserie' }, { note: 'Fermé le dimanche.' }, { disused: 'no' }] as Record<string, string>[]) expect(lu(tags)?.disparu, JSON.stringify(tags)).toBeUndefined()
  })
  it('sa rue, sous l’une ou l’autre écriture', () => {
    expect(lu({ 'addr:street': 'Rue A' })?.rue).toBe('Rue A')
    expect(lu({ 'contact:street': 'Rue B' })?.rue).toBe('Rue B')
  })
})

const J = '2026-12-30'
const proposer = (changements: object, source = urlObjetOsm('node/1')) => ({ n: FICHE.n, changements, verifieLe: J, sources: [source], extrait: '« Luma »' })

describe('CA3 : par un lot', () => {
  const lu = (p: object) => lireLot({ lot: 'x', propositions: [p] }, J)
  it('seuls, et sur l’objet lui-même', () => {
    expect(lu(proposer({ osm: 'node/1', wikidata: 'Q5' })).ok).toBe(true)
    expect(lu(proposer({ osm: 'node/1', note: 'Autre.' })).ok).toBe(false)
    expect(lu(proposer({ wikidata: 'Q5' })).ok).toBe(false)
    expect(lu(proposer({ osm: 'node/1' }, urlObjetOsm('node/2'))).ok).toBe(false)
    expect(lu(proposer({ osm: 'node/1' }, 'https://www.openstreetmap.org/node/1')).ok).toBe(false)
  })
  it('ni la date de la fiche ni les fiches revues ne bougent', () => {
    const l = lu(proposer({ osm: 'node/1' }))
    if (!l.ok) throw new Error(l.erreurs.join())
    const r = appliquerLot([FICHE], l.lot, new Set([1]))
    expect(r.ok && r.brasseries).toEqual([{ ...FICHE, osm: 'node/1' }])
    expect(revuesDuLot(l.lot)).toEqual([])
  })
  it('une fiche nouvelle n’en porte pas', () => {
    const fiche: Partial<Brasserie> = { ...FICHE }
    delete fiche.id
    const ajout = (f: object) => lireLot({ lot: 'x', propositions: [], ajouts: [{ fiche: f, verifieLe: J, sources: ['https://exemple.fr/'], extrait: 'x' }] }, J)
    expect(ajout(fiche).ok).toBe(true)
    expect(ajout({ ...fiche, osm: 'node/1' }).ok).toBe(false)
    expect(ajout({ ...fiche, wikidata: 'Q5' }).ok).toBe(false)
  })
})

describe('CA4 : l’objet relu', () => {
  const reponse = (tags: Record<string, string>, lat = 43.331) => ({ elements: [{ type: 'node', id: 1, lat, lon: -1.03, tags: { craft: 'brewery', ...tags } }] })
  const defaut = (r: unknown, wikidata?: string) => defautDeLIdentifiant(FICHE, { osm: 'node/1', wikidata }, r, COMMUNES, RECTANGLES)
  it('il existe, brasse encore et confirme la fiche', () => {
    expect(defaut(reponse({ name: 'Luma' }))).toBeUndefined()
    expect(defaut(reponse({ name: 'Le Franc' }))).toBeUndefined()
    expect(defaut(reponse({ name: 'Le Franc' }, 43.36))).toContain('ne confirme pas')
    expect(defaut(reponse({ name: 'Luma', craft: 'winery' }))).toContain('plus une brasserie')
    expect(defaut(reponse({ name: 'Luma', craft: 'winery', microbrewery: 'yes' }))).toBeUndefined()
    expect(defaut(null)).toContain('introuvable')
  })
  it('il est encore là où est la fiche, et pas dit disparu', () => {
    expect(defaut(reponse({ name: 'Luma' }, 43.345))).toContain('de son adresse')
    expect(defaut(reponse({ name: 'Luma', 'addr:street': 'Ainaren Karrika' }, 43.345))).toBeUndefined()
    expect(defaut(reponse({ name: 'Luma', 'addr:street': 'Ainaren Karrika', 'addr:city': 'Garris' }, 43.345))).toContain('à Garris')
    expect(defaut(reponse({ name: 'Luma', fixme: 'a disparu' }))).toContain('dit disparu')
  })
  it('il porte l’élément Wikidata proposé', () => {
    expect(defaut(reponse({ name: 'Luma', wikidata: 'Q5' }), 'Q5')).toBeUndefined()
    expect(defaut(reponse({ name: 'Luma', wikidata: 'Q6' }), 'Q5')).toContain('Q5')
  })
})

describe('CA4 : les nœuds se lisent par paquets', () => {
  const urls = Array.from({ length: 101 }, (_, i) => urlObjetOsm(`node/${String(i + 1)}`))
  it('cent par requête ; un bâtiment et un nœud supprimé se liront seuls', async () => {
    const demandes: string[] = []
    const lus = await lireNoeudsParPaquets([...urls, urlObjetOsm('way/5')], (url) => {
      demandes.push(url)
      const elements = (url.split('=')[1] ?? '').split(',').map((id) => ({ type: 'node', id: Number(id), visible: id !== '7' }))
      return Promise.resolve({ status: 200, ok: true, texte: JSON.stringify({ elements }) })
    })
    expect(demandes).toHaveLength(2)
    expect(lus.size).toBe(100)
    expect(lus.has(urlObjetOsm('node/7'))).toBe(false)
    expect(JSON.parse(lus.get(urlObjetOsm('node/101'))?.texte ?? '')).toEqual({ elements: [{ type: 'node', id: 101, visible: true }] })
  })
  it('un paquet refusé ne rend rien : chaque nœud se lira seul', async () => {
    expect((await lireNoeudsParPaquets(urls, () => Promise.resolve({ status: 404, ok: false, texte: '' }))).size).toBe(0)
  })
})

describe('data/', () => {
  it('chaque élément Wikidata vient avec son objet OpenStreetMap', () => {
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
    expect(fiches.filter((b) => b.wikidata !== undefined && b.osm === undefined).map((b) => b.n)).toEqual([])
    expect(fiches.filter((b) => b.osm !== undefined).length).toBeGreaterThan(0)
  })
})
