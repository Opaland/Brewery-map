import { type Page } from '@playwright/test'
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
