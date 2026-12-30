import { type Page } from '@playwright/test'
import { attendreGarde, lireGarde } from './garde'
import { DEPART_DES_TESTS, expect, test } from './position'
import { ouvrirFiltres, sansTuiles, versLeCarnet } from './reseau'

/** S333 — ce qu'on garde sur l'appareil, sans perte (revue globale du 19/10). */
const OSM = /brasseries-osm-.*\.js$/

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

/** Écrit la garde telle quelle, comme une version de l'application l'aurait fait. */
const ecrireGarde = (page: Page, valeur: unknown) =>
  page.evaluate(
    (v) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('mousse-de-poche', 1)
        req.onerror = () => {
          reject(new Error('ouverture'))
        }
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

test('A15 : deux onglets, l’un change le rayon, l’autre le thème : la garde garde les deux', async ({ page, context }) => {
  await page.goto('/')
  await page.getByTestId('rayon').fill('40')
  await attendreGarde(page, { rayonKm: 40 })
  const autre = await context.newPage()
  await sansTuiles(autre)
  await autre.goto('/')
  await expect(autre.getByTestId('compte')).toContainText('40 km')
  // Le premier onglet change le rayon ; le second, ouvert avant, le thème.
  await page.getByTestId('rayon').fill('80')
  await attendreGarde(page, { rayonKm: 80 })
  await ouvrirFiltres(autre)
  await autre.getByTestId('theme-sombre').check()
  await attendreGarde(page, { theme: 'sombre' })
  expect(await lireGarde(page)).toMatchObject({ rayonKm: 80, theme: 'sombre' })
})

test('A16 : une visite et une note sur une brasserie disparue sont dites, et retirables', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await ecrireGarde(page, {
    version: 1,
    depart: DEPART_DES_TESTS,
    visites: [{ nom: 'Brasserie disparue', date: '2026-10-01' }],
    notes: [{ nom: 'Brasserie disparue', texte: 'Fermée ?' }],
  })
  await page.reload()
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-orphelins')).toContainText('Brasserie disparue')
  // Ce qui va se perdre se lit, et un toucher seul n'efface rien (S790, #605).
  await expect(page.getByTestId('carnet-orphelins')).toContainText('Visitée le 1 octobre 2026')
  await expect(page.getByTestId('carnet-orphelins')).toContainText('Fermée ?')
  await page.getByTestId('retirer-carnet-orphelins').click()
  await expect(page.getByTestId('annuler-carnet-orphelins')).toBeFocused()
  expect(await lireGarde(page)).toMatchObject({ notes: [{ nom: 'Brasserie disparue', texte: 'Fermée ?' }] })
  await page.getByTestId('confirmer-carnet-orphelins').click()
  await expect(page.getByTestId('carnet-orphelins')).toHaveCount(0)
  await expect(page.getByTestId('carnet-orphelins-dit')).toBeFocused()
  await attendreGarde(page, { visites: [], notes: [] })
})

test('A14 : la couche OSM arrivée après l’attente est prise sans recharger', async ({ page }) => {
  await page.route(OSM, async (route) => {
    // La réponse retardée au-delà des 3 s qu'attend `main.tsx` : c'est le cas mesuré, pas une attente du test.
    await new Promise((ok) => setTimeout(ok, 4500))
    await route.continue()
  })
  // Sans attendre l'événement `load` : WebKit le retient jusqu'à cette réponse.
  await page.goto('/', { waitUntil: 'commit' })
  // En attendant : elle arrive, pas « n'a pas pu se charger » (revue Bernard S333).
  await expect(page.getByTestId('osm-attente')).toBeVisible()
  await expect(page.getByTestId('osm-absente')).toHaveCount(0)
  await page.getByTestId('recherche').fill('Beerserk')
  await expect(page.locator('button.ligne[data-nom="Beerserk"]')).toHaveCount(1, { timeout: 15000 })
  await expect(page.getByTestId('osm-attente')).toHaveCount(0)
})

test('A19 : une base d’une version plus récente donne « version plus récente », pas « navigation privée »', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('mousse-de-poche', 2)
        req.onerror = () => {
          reject(new Error('ouverture en version 2'))
        }
        req.onsuccess = () => {
          req.result.close()
          resolve()
        }
      }),
  )
  await page.reload()
  // Le départ gardé n'est pas lu non plus : la raison se dit dès l'accueil (S488).
  await page.getByTestId('accueil-carnet').locator('summary').first().click()
  await expect(page.getByTestId('stockage-texte')).toBeVisible()
  await expect(page.getByTestId('stockage-texte')).toContainText('Une version plus récente')
  await expect(page.getByTestId('stockage-texte')).not.toContainText('navigation privée')
})

test('S809 (#642) : sans stockage, un favori et une visite s’annoncent oubliés à la fermeture ; avec, non', async ({ page }) => {
  const poser = async () => {
    await page.getByTestId('recherche').fill('Ninkasi Brignais')
    await page.locator('button.ligne[data-nom="Ninkasi Brignais"]').click()
    await page.getByTestId('bouton-favori').click()
    await expect(page.getByTestId('annonce')).toContainText('ajoutée à vos favoris.')
  }
  await page.goto('/')
  await poser()
  await expect(page.getByTestId('annonce')).not.toContainText('oubliée')
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: { open: () => { throw new DOMException('refusé', 'SecurityError') } } })
  })
  await page.reload()
  await poser()
  await expect(page.getByTestId('annonce')).toContainText('Elle sera oubliée en fermant la page.')
  await page.getByTestId('bouton-visite').click()
  await expect(page.getByTestId('annonce')).toContainText('marquée comme visitée. Elle sera oubliée en fermant la page.')
})
