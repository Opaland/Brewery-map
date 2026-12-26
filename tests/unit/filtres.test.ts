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
    expect(filtresActifs({ categories: [1, 2, 3, 0], favorisSeulement: false, sansOsm: false })).toEqual(['ce qu’on peut y faire (4 sur 5)'])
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
    ).toEqual([
      '73 · Savoie',
      'ce qu’on peut y faire (1 sur 5)',
      'type de bière : IPA',
      'seulement mes favoris',
      'sans OpenStreetMap',
    ])
  })

  it('S70 : « ouvertes ce week-end » se nomme', () => {
    expect(filtresActifs({ ...aucun, ceWeekEnd: true })).toEqual(['ouvertes ce week-end'])
  })

  it('S435 : « ouvertes maintenant » se nomme', () => {
    expect(filtresActifs({ ...aucun, ouvertesMaintenant: true })).toEqual(['ouvertes maintenant'])
  })

  it('le résumé compte les filtres actifs et les favoris', () => {
    expect(resumeDesFiltres({ ...aucun, departement: '73' }, 0)).toBe(
      'Plus de filtres et mes favoris · 1 filtre actif : 73 · Savoie',
    )
    expect(resumeDesFiltres({ ...aucun, departement: '73', favorisSeulement: true }, 3)).toBe(
      'Plus de filtres et mes favoris · 2 filtres actifs : 73 · Savoie, seulement mes favoris · 3 favoris',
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

/** S393 (#335) : le résumé replié nomme ce qui filtre, avec ce qui le précise. */
describe('les filtres actifs se nomment (S393)', () => {
  const aucun = { categories: [...ORDRE_CATEGORIES], favorisSeulement: false, sansOsm: false }

  it('le résumé compte puis nomme les filtres', () => {
    expect(resumeDesFiltres({ ...aucun, departement: '73', categories: [1, 4] }, 0)).toBe(
      'Plus de filtres et mes favoris · 2 filtres actifs : 73 · Savoie, ce qu’on peut y faire (2 sur 5)',
    )
    expect(resumeDesFiltres({ ...aucun, favorisSeulement: true }, 3)).toBe(
      'Plus de filtres et mes favoris · 1 filtre actif : seulement mes favoris · 3 favoris',
    )
  })

  it('au-delà de trois, les premiers puis « et n autres »', () => {
    expect(
      resumeDesFiltres({ ...aucun, departement: '73', categories: [1], favorisSeulement: true, sansOsm: true }, 0),
    ).toBe('Plus de filtres et mes favoris · 4 filtres actifs : 73 · Savoie, ce qu’on peut y faire (1 sur 5) et 2 autres')
  })

  it('le type de bière dit lequel', () => {
    expect(filtresActifs({ ...aucun, type: 'ipa' })).toEqual(['type de bière : IPA'])
  })

  it('en anglais, la même phrase', () => {
    choisirLangue('en')
    try {
      expect(resumeDesFiltres({ ...aucun, departement: '73', categories: [1, 4] }, 0)).toBe(
        'More filters and my favourites · 2 active filters: 73 · Savoie, what you can do there (2 of 5)',
      )
    } finally {
      choisirLangue('fr')
    }
  })
})
