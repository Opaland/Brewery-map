import { readFileSync } from 'node:fs'
import { type Page } from '@playwright/test'
import { nomLisible } from '../../src/core/arrets'
import { expect, test } from './position'
import { sansTuiles, TUILE_OSM } from './reseau'

/** S419 (#388) : l'arrêt de transport le plus proche, dit sur la fiche. */
const lire = (chemin: string): unknown => JSON.parse(readFileSync(chemin, 'utf8'))
const arrets = (lire('src/donnees-transport/arrets.json') as { fiches: Partial<Record<string, [string, number, number, number]>> }).fiches
const fiches = lire('data/breweries.json') as { n: string; coordPrecision: string; fermee?: unknown }[]
// Des données, pas des noms en dur : un nouvel export ou une fiche déplacée les change.
const avec = fiches.find((b) => b.n === 'Brasserie Georges' && arrets[b.n] !== undefined) ?? fiches.find((b) => b.fermee === undefined && arrets[b.n] !== undefined)
const sans = fiches.find((b) => b.fermee === undefined && b.coordPrecision === 'address' && arrets[b.n] === undefined)
const [source, metres] = arrets[avec?.n ?? ''] ?? ['', 0]
const arret = nomLisible(source)
const environ = String(Math.max(10, Math.round(metres / 10) * 10))

const ouvrir = async (page: Page, nom: string | undefined) => {
  await page.goto(`/#fiche=${encodeURIComponent(nom ?? '')}`)
  await expect(page.getByTestId('fiche')).toBeVisible()
}

test('CA3 : la fiche dit l’arrêt, sa distance, la source et sa date', async ({ page }) => {
  await sansTuiles(page)
  await ouvrir(page, avec?.n)
  const bloc = page.getByTestId('fiche-arret')
  await expect(bloc).toContainText(`Arrêt « ${arret} » à environ ${environ} m à vol d’oiseau.`)
  await expect(bloc).toContainText('Licence Ouverte 2.0')
  await expect(bloc).toContainText('13 janvier 2026')
  await expect(bloc.getByRole('link')).toHaveAttribute('href', 'https://www.data.gouv.fr/datasets/arrets-de-transport-en-france')
  await expect(bloc).toBeVisible()
})

test('CA3 : sans arrêt retenu, la fiche n’en dit rien', async ({ page }) => {
  await sansTuiles(page)
  // Le fichier des arrêts arrivé, sinon « rien » ne prouverait rien.
  const arrive = page.waitForResponse(/\/assets\/ArretProche-[^/]+\.js$/)
  await ouvrir(page, sans?.n)
  await (await arrive).finished()
  await expect(page.getByTestId('fiche-y-aller')).toBeVisible()
  await expect(page.getByTestId('fiche-arret')).toHaveCount(0)
  await expect(page.getByTestId('fiche')).not.toContainText(/aucun (arrêt|transport)/i)
})

test.describe('en anglais', () => {
  test.use({ langue: 'en' })

  test('CA3 : la phrase, la source et la date sont traduites', async ({ page }) => {
    await sansTuiles(page)
    await ouvrir(page, avec?.n)
    const bloc = page.getByTestId('fiche-arret')
    await expect(bloc).toContainText(`“${arret}” stop about ${environ} m away as the crow flies.`)
    await expect(bloc).toContainText('Open Licence 2.0')
    await expect(bloc).toContainText('Check your way back')
    await expect(bloc).toContainText('13 January 2026')
  })
})

test('CA4 : le fichier est servi avec l’application, demandé à l’ouverture d’une fiche seulement', async ({ page, baseURL }) => {
  await sansTuiles(page)
  const requetes: string[] = []
  page.on('request', (r) => {
    requetes.push(r.url())
  })
  const demandes = () => requetes.filter((u) => /\/ArretProche-/.test(u))
  await page.goto('/')
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
  await page.waitForLoadState('networkidle')
  expect(demandes()).toEqual([])
  await page.getByTestId('recherche').fill('georges')
  await page.locator('button.ligne[data-nom="Brasserie Georges"]').click()
  await expect(page.getByTestId('fiche-arret')).toBeVisible()
  expect(demandes()).toHaveLength(1)
  const tiers = requetes.filter((u) => !u.startsWith(baseURL ?? '?') && !u.startsWith('data:') && !u.startsWith('blob:') && !TUILE_OSM.test(u))
  expect(tiers).toEqual([])
})

test('CA4 : hors ligne, le fichier est dans le précache', () => {
  expect(readFileSync('dist/sw.js', 'utf8')).toMatch(/"\.\/assets\/ArretProche-[^"]+\.js"/)
})
