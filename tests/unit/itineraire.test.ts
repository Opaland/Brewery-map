import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { destination, liensItineraire, plateformeDe, TRAJETS, type Trajet } from '../../src/core/itineraire'
import { normaliser } from '../../src/core/recherche'
import type { Brasserie } from '../../src/core/schema'
import { lienTournee } from '../../src/core/tournee'
import { LIGNES_REELLES } from './lignes-reelles'

const TOUTES = LIGNES_REELLES as unknown as Brasserie[]
const base = TOUTES[0]
const avecAdresse: Brasserie = {
  ...base,
  n: 'Caribrew',
  c: 'Soucieu-en-Jarrest',
  addr: "4 Parc d'Activités d'Arbora, 69510 Soucieu-en-Jarrest",
}
const communeSeule: Brasserie = { ...base, n: 'Bulles d’Orge', c: 'Oullins', addr: 'Oullins', lat: 45.71, lon: 4.81 }

describe('la destination', () => {
  it('est l’adresse écrite quand elle porte un code postal', () => {
    expect(destination(avecAdresse)).toEqual({
      mode: 'adresse',
      adresse: "4 Parc d'Activités d'Arbora, 69510 Soucieu-en-Jarrest",
    })
  })

  it('sinon, le point de la fiche — jamais présenté comme l’adresse', () => {
    expect(destination(communeSeule)).toEqual({ mode: 'commune', lat: 45.71, lon: 4.81 })
  })

  it('une rue sans code postal est une adresse (4 fiches réelles, revue code S19)', () => {
    for (const [c, addr] of [
      ['Montrond-les-Bains', 'Casino JOA, Montrond-les-Bains'],
      ['Saint-Agrève', '15 chemin de Pontardieu, Saint-Agrève'],
    ] as const) {
      expect(destination({ ...base, c, addr })).toEqual({ mode: 'adresse', adresse: addr })
    }
  })

  it('S788 (#603) : une rue sans commune ni code postal reçoit la commune de la fiche', () => {
    const adresse = (c: string, addr: string) => {
      const d = destination({ ...base, c, addr })
      return d.mode === 'adresse' ? d.adresse : d.mode
    }
    expect(adresse('Val-de-Moder', '5 rue du Cerf')).toBe('5 rue du Cerf, Val-de-Moder')
    // Le nom dans la rue ne dit pas la ville ; une commune déléguée est suivie de la sienne.
    expect(adresse('Nice', '5 rue de Nice')).toBe('5 rue de Nice, Nice')
    expect(adresse('Miramas', 'Domaine de Sulauze, Chemin du vieux Sulauze')).toBe('Domaine de Sulauze, Chemin du vieux Sulauze, Miramas')
    expect(adresse('Chabanière', '520 route de Combe Boiron, Saint-Maurice-sur-Dargoire')).toBe('520 route de Combe Boiron, Saint-Maurice-sur-Dargoire, Chabanière')
  })

  it('S788 (#603) : sur toutes les fiches réelles, chaque adresse envoyée porte un code postal ou finit par la commune', () => {
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
    const adresses = fiches.flatMap((b) => {
      const d = destination(b)
      return d.mode === 'adresse' ? [{ b, adresse: d.adresse }] : []
    })
    expect(adresses.length).toBeGreaterThan(500)
    const sansVille = adresses.filter(({ b, adresse }) => !/\b\d{5}\b/.test(adresse) && normaliser(adresse.split(',').at(-1) ?? '') !== normaliser(b.c))
    expect(sansVille.map(({ b }) => b.n)).toEqual([])
    // La tournée lit la même destination.
    const uberach = fiches.filter((b) => b.n === 'Brasserie Uberach')
    expect(new URL(lienTournee(uberach)).searchParams.get('destination')).toBe('5 rue du Cerf, Val-de-Moder')
  })
  it('le code postal et la commune seuls ne sont pas une adresse (S295 : Brasserie du Bugey)', () => {
    const bugey = { ...base, c: 'Hauteville-Lompnes', addr: '01110 Hauteville-Lompnes', lat: 45.97, lon: 5.6, coordPrecision: 'commune' as const }
    expect(destination(bugey)).toEqual({ mode: 'commune', lat: 45.97, lon: 5.6 })
  })
})

/**
 * Les seuls paramètres permis, par application : la destination et ce qui
 * lance la navigation. Aucun départ (`saddr`, `origin`, `from`…) ne peut
 * s'y glisser sans faire échouer ce test (CLAUDE.md §0 : la position ne
 * quitte pas le navigateur ; Hugo la donne lui-même à l'application qu'il
 * choisit).
 */
const PERMIS: Record<string, readonly string[]> = {
  'www.google.com': ['api', 'destination', 'travelmode'],
  'maps.apple.com': ['daddr', 'dirflg'],
  'waze.com': ['q', 'll', 'navigate'],
}

describe('les liens « Y aller »', () => {
  it('proposent quatre applications, dans cet ordre, quand l’appareil est inconnu', () => {
    expect(liensItineraire(avecAdresse).map((l) => l.appli)).toEqual([
      'Google Maps',
      'Plans (Apple)',
      'Waze',
      'Autre application (Android)',
    ])
  })

  it('sur un ordinateur, ne proposent pas l’application d’Android (S725, #474)', () => {
    expect(liensItineraire(avecAdresse, 'ordinateur').map((l) => l.appli)).toEqual(['Google Maps', 'Plans (Apple)', 'Waze'])
    const linux = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'
    expect(plateformeDe(linux, 0)).toBe('ordinateur')
    // Dans le doute (écran tactile, iPad qui se dit Mac, rien de connu) : les quatre.
    expect(plateformeDe('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('autre')
    expect(plateformeDe(linux)).toBe('autre')
    expect(plateformeDe('Mozilla/5.0 (Linux; Android 14)', 0)).toBe('android')
  })

  it('ne montrent pas un lien qui ne marche pas sur ce téléphone (revue Hugo S19)', () => {
    // iPhone : pas de `geo:` ; Android : Plans (Apple) n'est qu'une page web.
    expect(liensItineraire(avecAdresse, 'ios').map((l) => l.appli)).toEqual([
      'Plans (Apple)',
      'Google Maps',
      'Waze',
    ])
    expect(liensItineraire(avecAdresse, 'android').map((l) => l.appli)).toEqual([
      'Google Maps',
      'Waze',
      'Autre application',
    ])
  })

  it('reconnaît le téléphone à son agent, sans rien envoyer', () => {
    expect(plateformeDe('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('ios')
    expect(plateformeDe('Mozilla/5.0 (Linux; Android 14; Pixel 7)')).toBe('android')
    expect(plateformeDe('Mozilla/5.0 (X11; Linux x86_64)')).toBe('autre')
  })

  it('ne portent que la destination, pour chaque fiche réelle', () => {
    for (const b of [...TOUTES, avecAdresse, communeSeule]) {
      const tous = [undefined, ...TRAJETS.map((x) => x.trajet)].flatMap((trajet) => liensItineraire(b, 'autre', trajet))
      for (const { url } of tous) {
        const u = new URL(url)
        if (u.protocol === 'geo:') {
          expect([...u.searchParams.keys()]).toEqual(['q'])
          continue
        }
        expect(u.protocol).toBe('https:')
        const permis = PERMIS[u.hostname]
        expect(permis, u.hostname).toBeDefined()
        for (const cle of u.searchParams.keys()) expect(permis).toContain(cle)
      }
    }
  })

  it('mènent à l’adresse écrite', () => {
    const [google, apple, waze, geo] = liensItineraire(avecAdresse).map((l) => new URL(l.url))
    const adresse = avecAdresse.addr
    expect(google.searchParams.get('destination')).toBe(adresse)
    expect(google.searchParams.get('api')).toBe('1')
    expect(apple.searchParams.get('daddr')).toBe(adresse)
    expect(waze.searchParams.get('q')).toBe(adresse)
    expect(waze.searchParams.get('navigate')).toBe('yes')
    expect(geo.href.startsWith('geo:0,0?q=')).toBe(true)
    expect(geo.searchParams.get('q')).toBe(adresse)
  })

  it('ou au point de la commune, en coordonnées : un nom de commune seul a des homonymes', () => {
    const [google, apple, waze, geo] = liensItineraire(communeSeule).map((l) => new URL(l.url))
    expect(google.searchParams.get('destination')).toBe('45.71,4.81')
    expect(apple.searchParams.get('daddr')).toBe('45.71,4.81')
    expect(waze.searchParams.get('ll')).toBe('45.71,4.81')
    // Sans libellé : un nom à parenthèses (« La Gaudine (Brasserie de la
    // Semène) ») cassait le `q=lat,lon(nom)` (revue code S19).
    expect(geo.href).toBe('geo:45.71,4.81?q=45.71,4.81')
  })
})

describe('une fiche OpenStreetMap (revue persona S25)', () => {
  const osm: Brasserie = {
    ...base,
    n: 'Karnotzet',
    c: 'Brignais',
    addr: '80 rue des moulins',
    lat: 45.649,
    lon: 4.73051,
    coordPrecision: 'osm',
  }

  it('va toujours au point posé sur OSM, jamais à une adresse sans commune', () => {
    expect(destination(osm)).toEqual({ mode: 'osm', lat: 45.649, lon: 4.73051 })
    const google = liensItineraire(osm, 'android').find((l) => l.appli === 'Google Maps')
    expect(google?.url).toContain('destination=45.649,4.73051')
  })
})

describe('S405 (#374) : le mode de trajet', () => {
  const params = (trajet?: Trajet) =>
    Object.fromEntries(
      liensItineraire(avecAdresse, 'autre', trajet).map((l) => {
        const u = new URL(l.url)
        return [l.appli, u.searchParams.get('travelmode') ?? u.searchParams.get('dirflg')]
      }),
    )

  it('CA1 : sans choix, les liens d’avant, sans mode', () => {
    expect(liensItineraire(avecAdresse).map((l) => l.url)).toEqual([
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(avecAdresse.addr)}`,
      `https://maps.apple.com/?daddr=${encodeURIComponent(avecAdresse.addr)}`,
      `https://waze.com/ul?q=${encodeURIComponent(avecAdresse.addr)}&navigate=yes`,
      `geo:0,0?q=${encodeURIComponent(avecAdresse.addr)}`,
    ])
    expect(liensItineraire(avecAdresse).some((l) => l.sansTrajet === true)).toBe(false)
  })

  it('CA2, CA3 : les valeurs documentées ; Waze en voiture seulement', () => {
    const autre = 'Autre application (Android)'
    expect(params('pied')).toEqual({ 'Google Maps': 'walking', 'Plans (Apple)': 'w', [autre]: null })
    expect(params('velo')).toEqual({ 'Google Maps': 'bicycling', 'Plans (Apple)': null, [autre]: null })
    expect(params('transports')).toEqual({ 'Google Maps': 'transit', 'Plans (Apple)': 'r', [autre]: null })
    expect(params('voiture')).toEqual({ 'Google Maps': 'driving', 'Plans (Apple)': 'd', Waze: null, [autre]: null })
  })

  it('CA4 : un lien qui ne porte pas le mode choisi le dit ; Waze n’a pas à le dire, il ne guide qu’en voiture', () => {
    const muets = (p: 'ios' | 'android', trajet: Trajet) => liensItineraire(avecAdresse, p, trajet).filter((l) => l.sansTrajet).map((l) => l.appli)
    expect(muets('ios', 'velo')).toEqual(['Plans (Apple)'])
    expect(muets('ios', 'pied')).toEqual([])
    expect(muets('android', 'pied')).toEqual(['Autre application'])
    expect(muets('android', 'voiture')).toEqual(['Autre application'])
  })
})
