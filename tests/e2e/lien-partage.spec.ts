import { type Page } from '@playwright/test'
import { attendreGarde } from './garde'
import { DEPART_DES_TESTS, expect, test } from './position'
import { sansTuiles } from './reseau'

/** S787 (#602, Nora) : un lien partagé dit vrai, que sa fiche soit là, cachée ou absente. */
const NOM = 'Tom & Co'
const lien = (nom: string) => `/#fiche=${encodeURIComponent(nom)}`
const ABSENTE = 'La fiche de ce lien n’est pas dans votre version de l’application : elle a pu être retirée, renommée, ou ajoutée depuis.'

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

/** Des réglages d'une visite d'avant, posés sans repasser par les écrans. */
async function garder(page: Page, reglages: Record<string, unknown>): Promise<void> {
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await page.evaluate(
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
    { version: 2, depart: DEPART_DES_TESTS, ...reglages },
  )
  // Une vraie arrivée : sans cela, passer de « / » à « /#fiche=… » ne recharge pas.
  await page.goto('about:blank')
}

test('fiche absente : l’écran le dit, et « Chercher » rend un champ vide', async ({ page }) => {
  await page.goto(lien('Nexistepas'))
  const aide = page.getByTestId('lien-partage-aide')
  await expect(aide).toContainText(ABSENTE)
  await expect(aide).not.toContainText('Fiche ouverte')
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  const chercher = page.getByTestId('effacer-recherche')
  await expect(chercher).toHaveText('Chercher une autre brasserie')
  await chercher.click()
  await expect(page.getByTestId('recherche')).toHaveValue('')
  await expect(page.getByTestId('recherche')).toBeFocused()
  await expect(aide).toHaveCount(0)
  await expect(page.locator('button.ligne').first()).toBeVisible()
  expect(await page.evaluate(() => window.location.hash)).toBe('')
})

test.describe('première visite', () => {
  test.use({ depart: 'aucun' })
  test('fiche absente, sans départ choisi : le même message, le champ garde le focus', async ({ page }) => {
    await page.goto(lien('Nexistepas'))
    await expect(page.getByTestId('lien-partage-aide')).toContainText(ABSENTE)
    await page.getByTestId('effacer-recherche').click()
    await expect(page.getByTestId('recherche')).toBeFocused()
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Par où commencer ?')
  })
})

test.describe('en anglais', () => {
  test.use({ langue: 'en' })
  test('fiche absente : le message est traduit', async ({ page }) => {
    await page.goto(lien('Nexistepas'))
    await expect(page.getByTestId('lien-partage-aide')).toContainText('not in your version of the app')
  })
})

for (const [quoi, fichier] of [['la suite des fiches', /\/assets\/breweries-[^/]+\.js$/], ['la couche OpenStreetMap', /\/assets\/brasseries-osm-[^/]+\.js$/]] as const) {
  test(`${quoi} arrive encore : la fiche n’est pas dite absente avant`, async ({ page }) => {
    let laisser: () => void = () => undefined
    const feu = new Promise<void>((ok) => (laisser = ok))
    await page.route(fichier, async (r) => {
      await feu
      await r.continue()
    })
    await page.goto(lien('Nexistepas'), { waitUntil: 'commit' })
    const aide = page.getByTestId('lien-partage-aide')
    await expect(aide).toContainText('La fiche du lien partagé arrive…')
    await expect(aide).not.toContainText('Fiche ouverte')
    laisser()
    await expect(aide).toContainText(ABSENTE)
  })

  test(`${quoi} ne vient pas : l’écran ne dit pas la fiche absente`, async ({ page }) => {
    await page.route(fichier, (r) => r.abort())
    await page.goto(lien('Nexistepas'))
    const aide = page.getByTestId('lien-partage-aide')
    await expect(aide).toContainText('La fiche de ce lien n’est pas parmi celles qui ont pu se charger.')
    await expect(aide).not.toContainText('votre version')
  })
}

const CAS = [
  ['déjà visitée', { pasVisitees: true, visites: [{ nom: NOM, date: '2026-10-01' }] }, 'déjà visitée'],
  ['pas un favori', { favorisSeulement: true, favoris: ['Ninkasi Brignais'] }, 'pas dans vos favoris'],
  ['catégorie décochée', { categories: [] }, 'sa catégorie est décochée'],
  ['type de bière absent', { type: 'sans-alcool' }, 'aucune bière connue du type choisi'],
] as const

for (const [cas, reglages, raison] of CAS) {
  test(`fiche que les filtres gardés écartent (${cas}) : elle s’ouvre, avec la raison`, async ({ page }) => {
    await garder(page, reglages)
    await page.goto(lien(NOM))
    await expect(page.locator(`button.ligne[data-nom="${NOM}"]`)).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByTestId('fiche')).toBeVisible()
    await expect(page.locator('button.ligne')).toHaveCount(1)
    await expect(page.getByTestId('lien-partage-aide')).toContainText(`Fiche ouverte depuis un lien partagé. Vos filtres l’auraient cachée : ${raison}.`)
    await expect(page.getByTestId('compte')).toContainText('Une seule fiche, ouverte depuis un lien partagé.')
    await expect(page.getByTestId('type-actif')).toHaveCount(0)
    await expect(page.getByTestId('favoris-caches')).toHaveCount(0)
    // Les filtres sont restés : la liste d'après les suit.
    await attendreGarde(page, reglages)
    await page.getByTestId('effacer-recherche').click()
    await expect(page.locator(`button.ligne[data-nom="${NOM}"]`)).toHaveCount(0)
  })
}

test('une fiche que rien n’écarte : aucune raison n’est donnée', async ({ page }) => {
  await page.goto(lien(NOM))
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(page.getByTestId('lien-partage-aide')).toContainText('Fiche ouverte depuis un lien partagé.')
  await expect(page.getByTestId('lien-partage-aide')).not.toContainText('Vos filtres')
  await expect(page.getByTestId('compte')).not.toContainText('Une seule fiche')
})

test('un favori retiré depuis son lien, favoris seuls : la fiche reste, le focus aussi', async ({ page }) => {
  await garder(page, { favorisSeulement: true, favoris: [NOM] })
  await page.goto(lien(NOM))
  await page.getByTestId('bouton-favori').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(page.getByTestId('lien-partage-aide')).toContainText('pas dans vos favoris')
  await expect(page.getByTestId('bouton-favori')).toBeFocused()
})

test('la page d’une brasserie mène à sa fiche ouverte', async ({ page }) => {
  await page.goto('/brasseries/69-brignais-ninkasi-brignais/')
  await page.locator('main a[href*="#fiche="]').first().click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(page.getByTestId('lien-partage-aide')).toContainText('Fiche ouverte depuis un lien partagé.')
})
