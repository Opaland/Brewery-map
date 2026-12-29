import { describe, expect, it } from 'vitest'
import { CATEGORIES, ORDRE_CATEGORIES, RACCOURCIS, RACCOURCIS_CATEGORIES } from '../../src/core/categories'
import { filtresActifs, phraseCarnetCacheParOsm, phraseOuvertesAuMoment, phraseToutesFermeesAuMoment, resumeDesFiltres, unFiltreSeCache } from '../../src/core/filtres'
import { choisirLangue } from '../../src/i18n'

describe('« Consommer sur place seulement » (S368, demande de Cédric du 28/10)', () => {
  it('vient juste après « Acheter et consommer sur place », et chaque catégorie a sa case', () => {
    expect(ORDRE_CATEGORIES).toEqual([1, 4, 2, 3, 0])
    expect(CATEGORIES[4]).toBe('Consommer sur place seulement')
    expect([...ORDRE_CATEGORIES].sort()).toEqual(Object.keys(CATEGORIES).map(Number).sort())
  })

  it('décocher la seule 4 est un filtre actif', () => {
    expect(filtresActifs({ categories: [1, 2, 3, 0], favorisSeulement: false, sansOsm: false })).toEqual(['sans « Consommer sur place seulement »'])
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

  it('S487 CA8 : le moment choisi se nomme (à la place d’« ouvertes ce week-end », S70, et d’« ouvertes maintenant », S436)', () => {
    expect(filtresActifs({ ...aucun, quand: 'sam' })).toEqual(['quand : samedi'])
    expect(filtresActifs({ ...aucun, quand: 'dim' })).toEqual(['quand : dimanche'])
    expect(filtresActifs({ ...aucun, quand: 'soir' })).toEqual(['quand : ce soir'])
    expect(filtresActifs({ ...aucun, quand: 'maintenant' })).toEqual(['quand : maintenant'])
    // « Peu importe » n'est pas un filtre.
    expect(filtresActifs(aucun)).toEqual([])
    expect(resumeDesFiltres({ ...aucun, quand: 'sam' }, 0)).toBe('Plus de filtres et mes favoris · 1 filtre actif : quand : samedi')
  })

  it('S487 CA8 : le compte dit le moment', () => {
    const dit = (n: number, quand: 'maintenant' | 'soir' | 'sam' | 'dim', aConfirmer = 0, accueilSeul = false) => phraseOuvertesAuMoment(n, quand, { aConfirmer, accueilSeul })
    expect(dit(4, 'sam')).toBe('dont 4 ouvertes samedi')
    expect(dit(1, 'soir')).toBe('dont 1 ouverte ce soir')
    expect(dit(12, 'maintenant')).toBe('dont 12 ouvertes maintenant')
    // À zéro : celles qui restent ne disent rien du moment, elles ne sont pas dites fermées.
    expect(dit(0, 'dim')).toBe('aucune annoncée ouverte dimanche')
  })

  it('relectures S487 : le compte ne contredit pas la ligne d’un « À confirmer » qui annonce ouvrir', () => {
    const dit = (n: number, aConfirmer: number, accueilSeul = false) => phraseOuvertesAuMoment(n, 'sam', { aConfirmer, accueilSeul })
    expect(dit(0, 1)).toBe('dont 1 à confirmer qui annonce ouvrir samedi')
    expect(dit(0, 3)).toBe('dont 3 à confirmer qui annoncent ouvrir samedi')
    expect(dit(4, 1)).toBe('dont 4 ouvertes samedi, et 1 à confirmer qui annonce ouvrir')
    expect(dit(1, 2)).toBe('dont 1 ouverte samedi, et 2 à confirmer qui annoncent ouvrir')
  })

  it('relectures S487 : jugé sur l’accueil seul (S468), le compte parle d’accueil, pas de la brasserie', () => {
    const dit = (n: number, aConfirmer = 0) => phraseOuvertesAuMoment(n, 'sam', { aConfirmer, accueilSeul: true })
    // La Rochoise : la vente du samedi se lit sur sa ligne, le compte ne dit pas « aucune ouverte ».
    expect(dit(0)).toBe('aucun accueil annoncé ouvert samedi')
    expect(dit(1)).toBe('dont 1 accueil ouvert samedi')
    expect(dit(4)).toBe('dont 4 accueils ouverts samedi')
    expect(dit(4, 2)).toBe('dont 4 accueils ouverts samedi, et 2 à confirmer qui annoncent ouvrir')
    expect(dit(0, 1)).toBe('dont 1 à confirmer qui annonce ouvrir samedi')
  })

  it('S487 CA8 : quand le moment écarte tout, le compte dit pourquoi et comment en sortir, sans « Décochez »', () => {
    const phrase = phraseToutesFermeesAuMoment('sam', false)
    expect(phrase).toBe('Toutes ces brasseries sont dites fermées samedi par leurs horaires publiés. Choisissez « Peu importe » sous « Quand ? » pour les revoir.')
    // Jugé sur l'accueil seul (S468) : la phrase ne dit pas la brasserie fermée.
    expect(phraseToutesFermeesAuMoment('soir', true)).toBe('L’accueil de toutes ces brasseries est dit fermé ce soir par leurs horaires publiés. Choisissez « Peu importe » sous « Quand ? » pour les revoir.')
    for (const quand of ['maintenant', 'soir', 'sam', 'dim'] as const)
      for (const seul of [true, false]) expect(phraseToutesFermeesAuMoment(quand, seul)).not.toMatch(/Décochez|week-end/)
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

describe('seulement visitées ou avec ma note (S350)', () => {
  it('se nomme parmi les filtres actifs', () => {
    expect(
      filtresActifs({ categories: [...ORDRE_CATEGORIES], favorisSeulement: false, sansOsm: false, carnetSeulement: true }),
    ).toEqual(['seulement visitées ou avec ma note'])
  })
})

describe('carnet en partie caché par la couche OSM (S385, Bernard)', () => {
  it('dit combien de brasseries du carnet la case OSM décochée cache, et rien quand aucune', () => {
    expect(phraseCarnetCacheParOsm(0)).toBe('(visitées ou avec ma note)')
    expect(phraseCarnetCacheParOsm(1)).toBe('(visitées ou avec ma note, plus 1 cachée : cochez OpenStreetMap dans « Plus de filtres »)')
    expect(phraseCarnetCacheParOsm(3)).toBe('(visitées ou avec ma note, plus 3 cachées : cochez OpenStreetMap dans « Plus de filtres »)')
  })
  it('en anglais', () => {
    choisirLangue('en')
    try {
      expect(phraseCarnetCacheParOsm(1)).toBe('(visited or with a note, plus 1 hidden: tick OpenStreetMap in “More filters”)')
      expect(phraseCarnetCacheParOsm(3)).toBe('(visited or with a note, plus 3 hidden: tick OpenStreetMap in “More filters”)')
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

/** S776 (#588) : le repli s'ouvre à l'arrivée selon la règle de `filtresActifs`, sans la recopier. */
describe('unFiltreSeCache', () => {
  const aucun = { categories: [...ORDRE_CATEGORIES], favorisSeulement: false, sansOsm: false }

  it('rien de réglé : rien ne se cache', () => {
    expect(unFiltreSeCache(aucun)).toBe(false)
  })

  it.each([
    ['favoris', { favorisSeulement: true }],
    ['OpenStreetMap décochée', { sansOsm: true }],
    ['pas encore visitées', { pasVisitees: true }],
    ['carnet', { carnetSeulement: true }],
    ['type', { type: 'ipa' as const }],
    ['une catégorie décochée', { categories: ORDRE_CATEGORIES.slice(1) }],
    ['aucune catégorie', { categories: [] }],
  ])('%s : se cache', (_, regle) => {
    expect(unFiltreSeCache({ ...aucun, ...regle })).toBe(true)
  })

  it.each(RACCOURCIS)('le raccourci « %s » se voit déjà, pressé ; un autre filtre avec lui se cache', (r) => {
    const presse = { ...aucun, categories: RACCOURCIS_CATEGORIES[r] }
    expect(unFiltreSeCache(presse)).toBe(false)
    expect(unFiltreSeCache({ ...presse, pasVisitees: true })).toBe(true)
  })
})
