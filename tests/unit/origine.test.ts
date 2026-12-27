import { describe, expect, it } from 'vitest'
import { BRIGNAIS } from '../../src/core/distance'
import { communeExacte, communesConnues, DEPART_BRIGNAIS, libelleOrigine, ORIGINE_DEFAUT, origineDeCommune, libellePartirDe, pointDeDepart, sansDepart } from '../../src/core/origine'
import type { Brasserie } from '../../src/core/schema'
import { LIGNES_REELLES } from './lignes-reelles'

const TOUTES = LIGNES_REELLES as unknown as Brasserie[]

describe('les communes de départ', () => {
  it('une par commune, triées, sans doublon', () => {
    const lot = [...TOUTES, { ...TOUTES[1], n: 'Autre à Lyon 1er' }]
    const c = communesConnues(lot)
    expect(c.map((x) => x.nom)).toEqual(['Lyon 1er', 'Oullins', 'Soucieu-en-Jarrest'])
  })

  it('deux communes homonymes de départements différents restent deux', () => {
    const lot = [
      { ...TOUTES[0], c: 'Saint-Martin', d: '69' },
      { ...TOUTES[1], c: 'Saint-Martin', d: '42' },
    ]
    expect(communesConnues(lot).map((x) => x.cle)).toEqual(['Saint-Martin|42', 'Saint-Martin|69'])
  })

  it('la position d’une commune est la moyenne de ses brasseries — approchée, et dit comme tel', () => {
    const lot = [
      { ...TOUTES[1], lat: 45.0, lon: 4.0 },
      { ...TOUTES[2], lat: 45.2, lon: 4.2 },
    ]
    const o = origineDeCommune(communesConnues(lot)[0])
    expect(o.point.lat).toBeCloseTo(45.1, 6)
    expect(o.point.lon).toBeCloseTo(4.1, 6)
    // Le département départage les homonymes (« Château (71) », S21).
    expect(libelleOrigine(o)).toBe('Lyon 1er (69)')
  })
})

describe('libelleOrigine', () => {
  it('nomme le point de départ', () => {
    expect(libelleOrigine({ type: 'brignais', point: BRIGNAIS })).toBe('Brignais')
    expect(libelleOrigine({ type: 'position', point: { lat: 45, lon: 4 } })).toBe('votre position')
  })
})

describe('« votre position », près de quelle commune (S21)', () => {
  it('nomme la commune la plus proche quand elle est connue', async () => {
    const { libelleOrigine } = await import('../../src/core/origine')
    const point = { lat: 45.76, lon: 4.78 }
    expect(libelleOrigine({ type: 'position', point })).toBe('votre position')
    expect(libelleOrigine({ type: 'position', point, pres: 'Tassin-la-Demi-Lune' })).toBe(
      'votre position (près de Tassin-la-Demi-Lune)',
    )
  })
})

describe('la commune au nom exact (S441, Chloé)', () => {
  const p = { lat: 0, lon: 0 }
  const communes = [
    { cle: 'Lille|59', nom: 'Lille', point: p },
    { cle: 'Lillebonne|76', nom: 'Lillebonne', point: p },
    { cle: 'Saint-Étienne|42', nom: 'Saint-Étienne', point: p },
    { cle: 'Château|71', nom: 'Château', point: p },
    { cle: 'Château|01', nom: 'Château', point: p },
  ]

  it('rend la seule commune qui porte ce nom, casse, accents et tirets ignorés', () => {
    expect(communeExacte(communes, 'lille')?.cle).toBe('Lille|59')
    expect(communeExacte(communes, '  Saint etienne ')?.cle).toBe('Saint-Étienne|42')
  })

  it('un préfixe ne suffit pas : « lil » ne désigne ni Lille ni Lillebonne', () => {
    expect(communeExacte(communes, 'lil')).toBeUndefined()
    expect(communeExacte(communes, '')).toBeUndefined()
  })

  it('deux communes de même nom : aucune, sauf si le département tapé les départage', () => {
    expect(communeExacte(communes, 'Château')).toBeUndefined()
    expect(communeExacte(communes, 'Château 71')?.cle).toBe('Château|71')
  })
})

describe('S488 : aucun départ choisi', () => {
  it('l’état par défaut n’est pas un départ : ni point, ni distance à en tirer', () => {
    expect(sansDepart(ORIGINE_DEFAUT)).toBe(true)
    expect(pointDeDepart(ORIGINE_DEFAUT)).toBeUndefined()
  })

  it('CA3 : Brignais proposé est une commune comme une autre', () => {
    expect(DEPART_BRIGNAIS.type).toBe('commune')
    expect(sansDepart(DEPART_BRIGNAIS)).toBe(false)
    expect(pointDeDepart(DEPART_BRIGNAIS)).toEqual(BRIGNAIS)
    expect(libelleOrigine(DEPART_BRIGNAIS)).toBe('Brignais (69)')
  })

  it('une position est un départ', () => {
    const o = { type: 'position' as const, point: { lat: 50.6, lon: 3.06 } }
    expect(sansDepart(o)).toBe(false)
    expect(pointDeDepart(o)).toEqual(o.point)
  })
})

describe('« Partir de… » dans un français juste (S622, Marie)', () => {
  it.each([
    ['Lyon', 'Partir de Lyon (01)'],
    ['Annecy', 'Partir d’Annecy (01)'],
    ['Épinal', 'Partir d’Épinal (01)'],
    ['Le Mans', 'Partir du Mans (01)'],
    ["Les Sables-d'Olonne", "Partir des Sables-d'Olonne (01)"],
    ['La Rochelle', 'Partir de La Rochelle (01)'],
    ["L'Isle-Adam", "Partir de L'Isle-Adam (01)"],
    ['Haguenau', 'Partir de Haguenau (01)'],
  ])('%s', (nom, attendu) => {
    expect(libellePartirDe({ type: 'commune', cle: `${nom}|01`, nom, point: { lat: 0, lon: 0 } })).toBe(attendu)
  })
})
