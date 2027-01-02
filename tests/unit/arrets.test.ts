import { describe, expect, it } from 'vitest'
import { arretDeLaFiche, arretsLesPlusProches, champsCsv, dateDeLExport, lecteurDArrets, metresAffiches, nomLisible } from '../../src/core/arrets'

const ICI = { n: 'Ici', lat: 45, lon: 4, coordPrecision: 'address' as const }
/** 0,001° de latitude ≈ 111 m. */
const arret = (nom: string, degres: number) => ({ nom, lat: 45 + degres, lon: 4 })

describe('S819, revue adverse : après une abréviation', () => {
  it('l’article garde sa majuscule', () => {
    expect(nomLisible('CAPESTANG - BV. LA FAYETTE')).toBe('Capestang - BV. La Fayette')
  })
})

describe('le fichier des arrêts (S419)', () => {
  it('CA1 : le plus proche à 500 m ou moins, avec sa distance et le point de la fiche', () => {
    const rendu = arretsLesPlusProches([ICI], [arret('Loin', 0.003), arret('Près', 0.001), arret('Autre', 0.002)])
    expect(rendu).toEqual({ Ici: ['Près', 111, 45, 4] })
  })

  it('CA1 : au-delà de 500 m, rien', () => {
    // 0,00449° ≈ 499 m ; 0,00451° ≈ 501 m.
    expect(arretsLesPlusProches([ICI], [arret('Juste', 0.00449)])).toEqual({ Ici: ['Juste', 499, 45, 4] })
    expect(arretsLesPlusProches([ICI], [arret('Trop', 0.00451)])).toEqual({})
  })

  it('CA1 : un arrêt de la case voisine compte, à l’est comme au nord', () => {
    const b = { ...ICI, lon: 4.00999 }
    expect(Object.values(arretsLesPlusProches([b], [{ nom: 'Est', lat: 45, lon: 4.0141 }])).map(([nom]) => nom)).toEqual(['Est'])
  })

  it('CA2 : une fiche qui n’est pas placée à son adresse n’a pas d’arrêt', () => {
    for (const coordPrecision of ['centre', 'commune'] as const) {
      expect(arretsLesPlusProches([{ ...ICI, coordPrecision }], [arret('Près', 0.001)])).toEqual({})
    }
  })

  it('CA1 : une fiche fermée n’a pas d’arrêt', () => {
    const fermee = { ...ICI, fermee: { source: 'https://exemple.fr', verifieLe: '2026-12-01' } }
    expect(arretsLesPlusProches([fermee], [arret('Près', 0.001)])).toEqual({})
  })

  it('la page ne dit rien d’une fiche déplacée, replacée au centre ou fermée depuis', () => {
    const fiches = { Ici: ['Près', 111, 45, 4] as const }
    expect(arretDeLaFiche(fiches, ICI)).toEqual({ nom: 'Près', metres: 111 })
    expect(arretDeLaFiche(fiches, { ...ICI, lat: 45.01 })).toBeUndefined()
    expect(arretDeLaFiche(fiches, { ...ICI, coordPrecision: 'centre' })).toBeUndefined()
    expect(arretDeLaFiche(fiches, { ...ICI, fermee: { source: 'https://exemple.fr', verifieLe: '2026-12-01' } })).toBeUndefined()
    expect(arretDeLaFiche(fiches, { ...ICI, n: 'Ailleurs' })).toBeUndefined()
    expect(arretDeLaFiche(fiches, { ...ICI, n: 'constructor' })).toBeUndefined()
  })

  it('la distance s’affiche à la dizaine, jamais « 0 m »', () => {
    expect([2, 111, 496].map(metresAffiches)).toEqual([10, 110, 500])
  })

  it('CA5 : lit un CSV, guillemets compris', () => {
    expect(champsCsv('a,"Gare, ""quai"" 2",,3')).toEqual(['a', 'Gare, "quai" 2', '', '3'])
  })

  it('CA5 : garde les arrêts (location_type 0 ou vide), pas les zones ni les entrées', () => {
    const lire = lecteurDArrets('stop_id,stop_name,stop_lat,stop_lon,location_type')
    expect(lire('1,Gare,45,4,0')).toEqual({ nom: 'Gare', lat: 45, lon: 4 })
    expect(lire('2,Gare,45,4,')).toEqual({ nom: 'Gare', lat: 45, lon: 4 })
    expect(lire('3,Zone,45,4,1')).toBeUndefined()
    expect(lire('4,Entrée,45,4,2')).toBeUndefined()
    expect(lire('5,,45,4,0')).toBeUndefined()
    expect(lire('6,Sans point,,,0')).toBeUndefined()
  })

  it('CA5 : un export sans une colonne attendue est refusé', () => {
    expect(() => lecteurDArrets('stop_id,stop_name,stop_lat,stop_lon')).toThrow('location_type')
  })

  it('CA5 : la date de l’export se lit dans le nom du fichier, jamais devinée', () => {
    expect(dateDeLExport('/tmp/gtfs-stops-france-export-2026-01-13.csv')).toBe('2026-01-13')
    expect(() => dateDeLExport('/tmp/stops.csv')).toThrow('date')
  })
})

describe('une fiche placée sur son point OpenStreetMap', () => {
  it('est mesurable : le point est celui du lieu', () => {
    const f = { n: 'Là', lat: 45, lon: 4, coordPrecision: 'osm' as const }
    expect(arretsLesPlusProches([f], [{ nom: 'Mairie', lat: 45, lon: 4 }])).toHaveProperty(['Là', 0], 'Mairie')
  })
})

describe('un arrêt provisoire', () => {
  it('n’est pas retenu : il peut avoir disparu', () => {
    const lire = lecteurDArrets('stop_name,stop_lat,stop_lon,location_type')
    expect(lire('ARRET PROVISOIRE 5,45,4,0')).toBeUndefined()
    expect(lire('Mairie (provisoire),45,4,0')).toBeUndefined()
    expect(lire('Mairie,45,4,0')?.nom).toBe('Mairie')
  })
})

describe('S819 : le nom d’un arrêt, lisible', () => {
  it.each([
    ['CARPENTRAS_DURBESSON1', 'Carpentras Durbesson1'],
    ['LOUIS MALBÈTE', 'Louis Malbète'],
    ['CENTRE BOURG', 'Centre Bourg'],
    ['PLACE DE LA POSTE', 'Place de la Poste'],
    ['CHAPELLE - LA ROCHE', 'Chapelle - La Roche'],
    ['LA VACQUERIE-ET-SAINT-MARTIN-DE-CASTRIES - CENTRE', 'La Vacquerie-et-Saint-Martin-de-Castries - Centre'],
    ["CHEMIN DU CHATEU D'EAU", "Chemin du Chateu d'Eau"],
    ["L'ERMITAGE 2", "L'Ermitage 2"],
    ['CLUSES - ZI FOLLEREAU', 'Cluses - ZI Follereau'],
    ['BEAUVAIS-SUR-TESCOU - D999', 'Beauvais-sur-Tescou - D999'],
    ['PMA1 (ARQUES)', 'PMA1 (Arques)'],
    ['PONT NEUF (R)', 'Pont Neuf (R)'],
    ["LYCEE H.D'URFE", "Lycee H.D'Urfe"],
  ])('%s se lit %s', (source, lu) => {
    expect(nomLisible(source)).toBe(lu)
  })

  it.each(['CFA', 'CAT', 'RD900', 'ROYAN - 5 Janvier', 'Rte de Beaune D970 -', 'LR BERGERAC-Coll. J. Prévert (2)', 'Gare SNCF'])(
    'douteux, laissé tel quel : %s',
    (nom) => {
      expect(nomLisible(nom)).toBe(nom)
    },
  )

  it('la fiche dit le nom lisible, le fichier garde celui de la source', () => {
    const fiche = { n: 'A', lat: 45, lon: 4, coordPrecision: 'address' } as const
    expect(arretDeLaFiche({ A: ['GRAND PRE', 100, 45, 4] }, fiche)).toEqual({ nom: 'Grand Pre', metres: 100 })
  })
})
