import { readFileSync } from 'node:fs'
import { type Page } from '@playwright/test'
import { appliquerLot, type Lot } from '../../src/core/curation'
import { retraitsAcceptes, suivreRetraits } from '../../src/core/noms-de-data'
import { nomsActuels } from '../../src/core/noms-devenus'
import type { Brasserie } from '../../src/core/schema'
import { attendreGarde } from './garde'
import { DEPART_DES_TESTS, expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/** S553 (#192) — « Météor », point OpenStreetMap, est devenu la fiche « Brasserie Meteor » (67). */
const AVANT = 'Météor'
const APRES = 'Brasserie Meteor'

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

const garder = (page: Page, valeur: unknown) =>
  page.evaluate(
    (v) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('mousse-de-poche', 1)
        req.onerror = () => { reject(new Error('ouverture')) }
        req.onsuccess = () => {
          const tx = req.result.transaction('reglages', 'readwrite')
          tx.objectStore('reglages').put(v, 'preferences')
          tx.oncomplete = () => {
            req.result.close()
            resolve()
          }
        }
      }),
    valeur,
  )

test('CA1 : un favori, une visite et une note d’avant sont sur la fiche d’aujourd’hui', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await garder(page, {
    version: 1,
    // Sans départ choisi, la liste et ses filtres ne sont pas là (S488).
    depart: DEPART_DES_TESTS,
    favoris: [AVANT],
    visites: [{ nom: AVANT, date: '2026-10-01' }],
    notes: [{ nom: AVANT, texte: 'La pils à la pression' }],
  })
  await page.reload()
  await attendreGarde(page, {
    favoris: [APRES],
    visites: [{ nom: APRES, date: '2026-10-01' }],
    notes: [{ nom: APRES, texte: 'La pils à la pression' }],
  })
  await ouvrirFiltres(page)
  await expect(page.getByTestId('favoris-orphelins')).toHaveCount(0)
  await expect(page.getByTestId('carnet-orphelins')).toHaveCount(0)
})

test('CA4 : un lien partagé avant ouvre la fiche d’aujourd’hui', async ({ page }) => {
  await page.goto(`/#fiche=${encodeURIComponent(AVANT)}`)
  const ligne = page.locator('li.ouverte')
  await expect(ligne).toContainText(APRES)
  await expect(page.getByTestId('recherche')).toHaveValue(APRES)
  // Un lien collé dans la page ouverte suit aussi.
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await page.evaluate((nom) => { window.location.hash = `#fiche=${encodeURIComponent(nom)}` }, AVANT)
  await expect(ligne).toContainText(APRES)
})

/**
 * S811 (#192) — Aucune fiche n'a encore été renommée : on rejoue le lot qui
 * l'aurait fait. Hier, la fiche d'aujourd'hui portait `HIER` ; un lot la
 * renomme ; la table qu'il écrit est jointe à la couche, comme par le build.
 */
const HIER = 'Un nom d’avant (essai)'
function tableDuRenommage(): Record<string, string> {
  const aujourdhui = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
  const vraie = aujourdhui.find((b) => b.n === APRES)
  if (vraie === undefined) throw new Error(`${APRES} attendue dans data/`)
  const { id, verifieLe = '2026-12-01', ...reste } = vraie
  // Une fiche qui entre par un lot est placée au centre IGN ou à son adresse.
  const fiche = { ...reste, coordPrecision: 'centre' as const }
  const hier = aujourdhui.map((b) => (b.n === APRES ? { ...b, n: HIER } : b))
  const lot: Lot = {
    lot: 'essai',
    propositions: [],
    ajouts: [{ fiche, verifieLe, sources: [fiche.src], extrait: 'x' }],
    retraits: [{ n: HIER, devient: APRES, raison: 'essai', sources: [fiche.src], verifieLe }],
  }
  const r = appliquerLot(hier, lot, new Set([1, 2]))
  if (!r.ok) throw new Error(r.erreurs.join(' ; '))
  expect(r.brasseries.find((b) => b.n === APRES)?.id).toBe(id)
  return nomsActuels(suivreRetraits({}, retraitsAcceptes(lot, new Set([1, 2])), hier, r.brasseries), r.brasseries, [])
}

for (const { quoi, avant, apres, lot } of [
  { quoi: 'une fiche renommée par un lot', avant: HIER, apres: APRES, lot: true },
  { quoi: '« 3 Brasseurs (Poitiers) », renommé le 21/10', avant: '3 Brasseurs (Poitiers)', apres: '3 Brasseurs', lot: false },
]) {
  test(`S811 CA6 : ${quoi} garde favori, visite, note et lien`, async ({ page }) => {
    if (lot) {
      const ajout = JSON.stringify(tableDuRenommage()).slice(1, -1)
      await page.route(/brasseries-osm-[^/]*\.js$/, async (route) => {
        const reponse = await route.fetch()
        const code = await reponse.text()
        const body = code.replace(/(["']?devenus["']?:\{)/, (d) => `${d}${ajout},`)
        expect(body).not.toBe(code)
        await route.fulfill({ response: reponse, body })
      })
    }
    // Le lien d'abord, sur un carnet vide.
    await page.goto(`/#fiche=${encodeURIComponent(avant)}`)
    await expect(page.locator('li.ouverte')).toContainText(apres)
    await expect(page.getByTestId('recherche')).toHaveValue(apres)
    await garder(page, {
      version: 1,
      depart: DEPART_DES_TESTS,
      favoris: [avant],
      visites: [{ nom: avant, date: '2026-10-01' }],
      notes: [{ nom: avant, texte: 'La pils à la pression' }],
    })
    await page.goto('/')
    await page.reload()
    await attendreGarde(page, {
      favoris: [apres],
      visites: [{ nom: apres, date: '2026-10-01' }],
      notes: [{ nom: apres, texte: 'La pils à la pression' }],
    })
    await ouvrirFiltres(page)
    await expect(page.getByTestId('favoris-orphelins')).toHaveCount(0)
    await expect(page.getByTestId('carnet-orphelins')).toHaveCount(0)
  })
}
