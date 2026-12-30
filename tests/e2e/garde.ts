import { type Page } from '@playwright/test'
import { expect } from './position'

/** Ce que l'application a gardé dans IndexedDB, lu tel quel. */
export const lireGarde = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const req = indexedDB.open('mousse-de-poche')
        req.onerror = () => {
          reject(new Error('ouverture'))
        }
        req.onsuccess = () => {
          const db = req.result
          if (!db.objectStoreNames.contains('reglages')) {
            resolve(undefined)
            return
          }
          const get = db.transaction('reglages').objectStore('reglages').get('preferences')
          get.onsuccess = () => {
            resolve(get.result)
          }
        }
      }),
  )

/*
  L'écriture IndexedDB est asynchrone : recharger juste après un geste peut
  partir avant elle. On attend que le stockage dise ce qu'on attend — vu
  échouer au hasard sans cette attente (S9), puis le thème et la couche OSM
  sur le PC fixe sous Windows (S302, 19/10).
*/
export const attendreGarde = (page: Page, attendu: Record<string, unknown>) =>
  expect.poll(() => lireGarde(page)).toMatchObject(attendu)

type FenetrePleine = Window & { faireDeLaPlace?: () => void }

/** Ce que fait un navigateur à court de place : la transaction s'annule après l'écriture. */
export const remplirLAppareil = (page: Page) =>
  page.evaluate(() => {
    const vrai = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'put')?.value as IDBObjectStore['put']
    IDBObjectStore.prototype.put = function (valeur: unknown, cle?: IDBValidKey) {
      const r = vrai.call(this, valeur, cle)
      this.transaction.abort()
      return r
    }
    ;(window as FenetrePleine).faireDeLaPlace = () => {
      IDBObjectStore.prototype.put = vrai
    }
  })

export const faireDeLaPlace = (page: Page) =>
  page.evaluate(() => {
    ;(window as FenetrePleine).faireDeLaPlace?.()
  })
