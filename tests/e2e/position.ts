import { test as base, expect } from '@playwright/test'

/**
 * La position ne quitte jamais le navigateur (CLAUDE.md §0), vérifié par
 * chaque test de bout en bout (S232, revue d'architecture). Tous les specs
 * importent `test` d'ici ; la fixture relève la position donnée au
 * navigateur et échoue si une requête de la page la contient, dans son URL
 * ou son corps, à trois décimales.
 */
export { expect }

type Coordonnees = { latitude: number; longitude: number }

/** Les écritures d'un nombre qu'une requête pourrait porter : arrondi et tronqué à 3 décimales. */
function ecritures(x: number): string[] {
  const tronque = Math.trunc(x * 1000) / 1000
  return [...new Set([x.toFixed(3), tronque.toFixed(3)])]
}

/**
 * Le départ que la fixture pose avant chaque test (S488). Depuis S488, sans
 * départ choisi, l'écran ne montre que « Par où commencer ? » : les tests
 * qui regardent la liste, la carte ou les filtres partent de Brignais,
 * **choisi** comme une commune, ce que fait le bouton « Partir de Brignais
 * (69) ». Mêmes valeurs que `DEPART_BRIGNAIS` (`src/core/origine.ts`),
 * tenues d'accord par `tests/unit/e2e-fixture.test.ts` (§4ter).
 */
export const DEPART_DES_TESTS = { type: 'commune', cle: 'Brignais|69', nom: 'Brignais', lat: 45.6745, lon: 4.7545 } as const

export const CLE_LANGUE_DES_TESTS = 'mousse-de-poche-langue'

export const test = base.extend<{ gardePosition: undefined; depart: 'brignais' | 'aucun'; langue: 'fr' | 'en'; languePosee: undefined; departPose: undefined }>({
  /** `test.use({ depart: 'aucun' })` : la première visite, sans départ choisi. */
  depart: ['brignais', { option: true }],
  /**
   * `test.use({ langue: 'en' })` (S777) : l'anglais déjà choisi. Posé une fois
   * par onglet : un test qui revient au français n'est pas contredit au
   * rechargement. La clé est celle de `src/langue.ts`, tenue d'accord par
   * `tests/unit/e2e-fixture.test.ts` (§4ter).
   */
  langue: ['fr', { option: true }],
  languePosee: [
    async ({ page, langue }, use) => {
      if (langue === 'en') {
        await page.addInitScript((cle) => {
          if (sessionStorage.getItem('langue-posee') !== null) return
          sessionStorage.setItem('langue-posee', '1')
          localStorage.setItem(cle, 'en')
        }, CLE_LANGUE_DES_TESTS)
      }
      await use(undefined)
    },
    { auto: true },
  ],
  departPose: [
    async ({ page, depart }, use) => {
      if (depart === 'brignais') {
        // Posé à la création de la base seulement, dans sa transaction de
        // création : avant que la page ne l'ouvre, et jamais par-dessus ce
        // qu'un test a gardé ensuite (un rechargement ne le réécrit pas).
        await page.addInitScript((garde) => {
          const req = indexedDB.open('mousse-de-poche', 1)
          req.onupgradeneeded = () => {
            req.result.createObjectStore('reglages').put(garde, 'preferences')
          }
          req.onsuccess = () => {
            req.result.close()
          }
        }, { version: 2, depart: DEPART_DES_TESTS })
      }
      await use(undefined)
    },
    { auto: true },
  ],
  gardePosition: [
    async ({ page, geolocation }, use) => {
      const positions: Coordonnees[] = geolocation === undefined ? [] : [geolocation]
      const contexte = page.context()
      const poser = contexte.setGeolocation.bind(contexte)
      contexte.setGeolocation = async (g) => {
        if (g !== null) positions.push(g)
        await poser(g)
      }
      const requetes: string[] = []
      page.on('request', (r) => {
        requetes.push(`${r.url()} ${r.postData() ?? ''}`)
      })
      await use(undefined)
      for (const p of positions) {
        const lat = ecritures(p.latitude)
        const lon = ecritures(p.longitude)
        const fautives = requetes.filter((q) => lat.some((l) => q.includes(l)) || lon.some((l) => q.includes(l)))
        expect(fautives, 'une requête emporte la position de la personne (CLAUDE.md §0)').toEqual([])
      }
    },
    { auto: true },
  ],
})
