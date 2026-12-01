import { describe, expect, it } from 'vitest'
import { CATEGORIES, ORDRE_CATEGORIES } from '../../src/core/categories'
import { filtresActifs, phraseCarnetCacheParOsm, resumeDesFiltres } from '../../src/core/filtres'
import { choisirLangue } from '../../src/i18n'

describe('« Consommer sur place seulement » (S368, demande de Cédric du 28/10)', () => {
  it('vient juste après « Acheter et consommer sur place », et chaque catégorie a sa case', () => {
    expect(ORDRE_CATEGORIES).toEqual([1, 4, 2, 3, 0])
    expect(CATEGORIES[4]).toBe('Consommer sur place seulement')
    expect([...ORDRE_CATEGORIES].sort()).toEqual(Object.keys(CATEGORIES).map(Number).sort())
  })

  it('décocher la seule 4 est un filtre actif', () => {
    expect(filtresActifs({ categories: [1, 2, 3, 0], favorisSeulement: false, sansOsm: false })).toEqual(['ce qu’on peut y faire'])
  })
})

/** S29 : les filtres repliés sur téléphone disent ce qu'ils cachent. */
describe('filtres repliés (S29)', () => {
  const aucun = { categories: [...ORDRE_CATEGORIES], favorisSeulement: false, sansOsm: false }

  it('rien d’actif par défaut', () => {
    expect(filtresActifs(aucun)).toEqual([])
    expect(resumeDesFiltres(aucun, 0)).toBe('Plus de filtres et mes favoris')
  })

  it('chaque filtre réglé se nomme', () => {
    expect(
      filtresActifs({
        departement: '73',
        categories: [1],
        type: 'ipa',
        favorisSeulement: true,
        sansOsm: true,
      }),
    ).toEqual(['département', 'ce qu’on peut y faire', 'type de bière', 'seulement mes favoris', 'sans OpenStreetMap'])
  })

  it('S70 : « ouvertes ce week-end » se nomme', () => {
    expect(filtresActifs({ ...aucun, ceWeekEnd: true })).toEqual(['ouvertes ce week-end'])
  })

  it('le résumé compte les filtres actifs et les favoris', () => {
    expect(resumeDesFiltres({ ...aucun, departement: '73' }, 0)).toBe('Plus de filtres et mes favoris · 1 filtre actif')
    expect(resumeDesFiltres({ ...aucun, departement: '73', favorisSeulement: true }, 3)).toBe(
      'Plus de filtres et mes favoris · 2 filtres actifs · 3 favoris',
    )
    expect(resumeDesFiltres(aucun, 1)).toBe('Plus de filtres et mes favoris · 1 favori')
  })

  it('l’ordre des catégories cochées ne compte pas', () => {
    expect(filtresActifs({ ...aucun, categories: [...ORDRE_CATEGORIES].reverse() })).toEqual([])
  })
})

describe('pas encore visitées (S35)', () => {
  it('se nomme parmi les filtres actifs', () => {
    expect(
      filtresActifs({ categories: [...ORDRE_CATEGORIES], favorisSeulement: false, sansOsm: false, pasVisitees: true }),
    ).toEqual(['pas encore visitées'])
  })
})

describe('seulement mon carnet (S350)', () => {
  it('se nomme parmi les filtres actifs', () => {
    expect(
      filtresActifs({ categories: [...ORDRE_CATEGORIES], favorisSeulement: false, sansOsm: false, carnetSeulement: true }),
    ).toEqual(['seulement mon carnet'])
  })
})

describe('carnet en partie caché par la couche OSM (S385, Bernard)', () => {
  it('dit combien de brasseries du carnet la case OSM décochée cache, et rien quand aucune', () => {
    expect(phraseCarnetCacheParOsm(0)).toBe('(de votre carnet)')
    expect(phraseCarnetCacheParOsm(1)).toBe('(de votre carnet, plus 1 cachée : cochez OpenStreetMap dans « Plus de filtres »)')
    expect(phraseCarnetCacheParOsm(3)).toBe('(de votre carnet, plus 3 cachées : cochez OpenStreetMap dans « Plus de filtres »)')
  })
  it('en anglais', () => {
    choisirLangue('en')
    try {
      expect(phraseCarnetCacheParOsm(1)).toBe('(from your logbook, plus 1 hidden: tick OpenStreetMap in “More filters”)')
      expect(phraseCarnetCacheParOsm(3)).toBe('(from your logbook, plus 3 hidden: tick OpenStreetMap in “More filters”)')
    } finally {
      choisirLangue('fr')
    }
  })
})
