import { type Page } from '@playwright/test'
import { VERSION_PREFERENCES } from '../../src/core/preferences'
import { attendreGarde, lireGarde } from './garde'
import { DEPART_DES_TESTS, expect, test } from './position'
import { ouvrirGardes, sansTuiles, versLeCarnet } from './reseau'

/** S790 (#605) : reprendre une sauvegarde sur un carnet qui a vécu. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
})

const etat = (page: Page) => page.getByTestId('sauvegarde-etat')

/** La phrase d'avant se retire au geste : sans cela, on lirait celle de la première ouverture. */
async function ouvrir(page: Page, preferences: unknown) {
  await page.getByTestId('fichier-sauvegarde').setInputFiles({
    name: 's.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ application: 'mousse-de-poche', version: 1, enregistreeLe: '2026-10-17', preferences })),
  })
  await expect(etat(page)).toContainText('Sauvegarde du 17 octobre 2026.')
}

const carnet = (texte: string) => ({ version: VERSION_PREFERENCES, favoris: ['Caribrew'], notes: [{ nom: 'Caribrew', texte }] })

test('CA2, CA3 : la note du fichier rejoint celle de l’appareil ; rouvrir ne double rien', async ({ page }) => {
  await ouvrirGardes(page)
  await ouvrir(page, carnet('octobre'))
  await expect(etat(page)).toContainText('1 favori(s), 0 visite(s) et 1 note(s) en plus')
  await ouvrir(page, carnet('novembre'))
  await expect(etat(page)).toContainText('Notes réunies, celle de cet appareil et celle du fichier : Caribrew.')
  await attendreGarde(page, { favoris: ['Caribrew'], notes: [{ nom: 'Caribrew', texte: 'novembre\noctobre' }] })
  await ouvrir(page, carnet('novembre'))
  await expect(etat(page)).toContainText('rien de nouveau')
  await attendreGarde(page, { notes: [{ nom: 'Caribrew', texte: 'novembre\noctobre' }] })
  await expect(page.getByTestId('carnet-note')).toHaveText(/novembre\s+octobre/)
})

test('CA1 : l’écriture échoue : jamais « ajoutée » ; rouverte une fois la place faite, elle est gardée', async ({ page }) => {
  await ouvrirGardes(page)
  const avant = await lireGarde(page)
  // Ce que fait un navigateur à court de place : la transaction s'annule après l'écriture.
  await page.evaluate(() => {
    const vrai = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'put')?.value as IDBObjectStore['put']
    IDBObjectStore.prototype.put = function (valeur: unknown, cle?: IDBValidKey) {
      const r = vrai.call(this, valeur, cle)
      this.transaction.abort()
      return r
    }
    ;(window as unknown as { faireDeLaPlace: () => void }).faireDeLaPlace = () => {
      IDBObjectStore.prototype.put = vrai
    }
  })
  await ouvrir(page, carnet('octobre'))
  await expect(etat(page)).toContainText('n’a pas pu la garder')
  await expect(etat(page)).not.toContainText('ajoutée')
  expect(await lireGarde(page)).toEqual(avant)
  await page.evaluate(() => {
    ;(window as unknown as { faireDeLaPlace: () => void }).faireDeLaPlace()
  })
  await ouvrir(page, carnet('octobre'))
  await expect(etat(page)).toContainText('rien de nouveau')
  await attendreGarde(page, { notes: [{ nom: 'Caribrew', texte: 'octobre' }] })
})

test('CA1 : une version plus récente a gardé entre-temps : rien n’est réécrit, et l’écran le dit', async ({ page }) => {
  await ouvrirGardes(page)
  const futur = { version: VERSION_PREFERENCES + 1, favoris: [], depart: DEPART_DES_TESTS }
  await page.evaluate(
    (v) =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('mousse-de-poche', 1)
        req.onsuccess = () => {
          const tx = req.result.transaction('reglages', 'readwrite')
          tx.objectStore('reglages').put(v, 'preferences')
          tx.oncomplete = () => {
            req.result.close()
            resolve()
          }
        }
      }),
    futur,
  )
  await ouvrir(page, carnet('octobre'))
  await expect(etat(page)).toContainText('n’a pas pu la garder')
  expect(await lireGarde(page)).toEqual(futur)
})

test('CA9 : du carnet vide au bouton qui ouvre un fichier', async ({ page }) => {
  await versLeCarnet(page)
  await page.getByTestId('carnet-vers-sauvegarde').click()
  const bouton = page.getByTestId('ouvrir-sauvegarde')
  await expect(bouton).toBeFocused()
  // Peint, pas seulement « visible » (AGENTS.md §1bis) : ni replié, ni sous la barre du bas.
  await expect
    .poll(() =>
      bouton.evaluate((b) => {
        const r = b.getBoundingClientRect()
        return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      }),
    )
    .toBe(true)
})
