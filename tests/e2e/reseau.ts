import { readFileSync } from 'node:fs'
import { type Locator, type Page } from '@playwright/test'
import { distanceKm } from '../../src/core/distance'
import { expect, test } from './position'

/** Seul hôte tiers autorisé : les tuiles OpenStreetMap. */
export const TUILE_OSM = /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/

/**
 * Coupe les tuiles : les tests ne dépendent pas du réseau ni d'un serveur
 * tiers, et l'application doit rester utilisable sans fond de carte.
 */
export async function sansTuiles(page: Page): Promise<void> {
  await page.route(TUILE_OSM, (route) => route.abort())
}

/** Des tuiles vides, comme en connexion : sans elles, le message « Fond de carte incomplet » prend de la place sous la carte. */
export async function avecTuiles(page: Page): Promise<void> {
  const vide = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
  await page.route(TUILE_OSM, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: vide }))
}

/**
 * La carte ne se charge qu'à l'approche de l'écran (S20) : un test qui en a
 * besoin y va, comme la personne qui fait défiler. Attend la carte montée, ou
 * son repli sans WebGL.
 */
/**
 * Va à un écran par la barre du bas (S495), une fois la page rendue : avant,
 * la barre n'existe pas encore et passerait pour absente. Sur ordinateur, il
 * n'y a pas de barre : rien à faire.
 */
async function versEcran(page: Page, onglet: Locator): Promise<void> {
  await page.locator('.page').waitFor()
  if ((await onglet.count()) > 0 && (await onglet.getAttribute('aria-current')) !== 'page') await onglet.click()
}

export async function versLaCarte(page: Page, options: { sansWebGLAttendu?: boolean } = {}): Promise<void> {
  const carte = page.locator('[data-testid="carte"], [data-testid="carte-absente"]')
  // Sur téléphone, la carte est un écran de la barre du bas (S495) : on y va
  // comme la personne, d'un geste. Sur ordinateur, la barre n'existe pas.
  const onglet = page.getByTestId('ecran-carte')
  await versEcran(page, onglet)
  // On boucle sur l'état voulu (CLAUDE.md §6ter) : l'attente peut ne pas être
  // encore rendue, ou déjà remplacée (grand écran) ; « compter puis faire
  // défiler » tombait entre les deux (échecs intermittents, S20).
  await expect
    .poll(async () => {
      await page.evaluate(() => {
        document.querySelector('[data-testid="carte-en-attente"]')?.scrollIntoView()
      })
      return carte.count()
    }, {
      // Le morceau de la carte (≈ 1 Mo) arrive plus lentement sous WebKit en
      // CI : 5 s par défaut ne suffisaient pas (S234). Attente de test, pas
      // un seuil de l'application.
      timeout: 15_000,
    })
    .toBeGreaterThan(0)
  await expect(carte).toBeVisible()
  // S234 : sans WebGL (Firefox sans écran en CI), la carte dit qu'elle ne
  // peut pas s'afficher — c'est le bon comportement, vérifié par
  // carte-moteurs.spec.ts. Les tests qui ont besoin de la carte dessinée ne
  // portent alors pas sur ce moteur. Le saut se décide sur WebGL lui-même,
  // pas sur le message : `carte-absente` s'affiche sur toute erreur de
  // MapLibre, et un vrai échec de la carte devenait un saut vert (revue
  // adverse S234).
  if (options.sansWebGLAttendu !== true && (await page.getByTestId('carte-absente').count()) > 0) {
    const moteur = page.context().browser()?.browserType().name() ?? '?'
    if (await pageAWebGL(page)) throw new Error(`carte absente sous ${moteur} alors que WebGL y est`)
    if (moteur === 'chromium') throw new Error('carte absente sous Chromium : WebGL devrait y être')
    test.skip(true, `pas de WebGL sous ${moteur} en CI : la carte dit qu'elle ne peut pas s'afficher`)
  }
}

/** La page peut-elle dessiner en WebGL (ce dont MapLibre a besoin) ? */
export function pageAWebGL(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const c = document.createElement('canvas')
    return c.getContext('webgl2') !== null || c.getContext('webgl') !== null
  })
}

/**
 * Attendre la suite des fiches (S294), qui arrive après le premier rendu.
 * Un test qui lit la liste avant elle la voit changer sous lui : `.last()`
 * se résolvait de nouveau au clic, sur une fiche arrivée entre-temps.
 */
export async function attendreSuite(page: Page): Promise<void> {
  await expect(page.locator('.page')).toHaveAttribute('data-suite', 'pret')
}

/**
 * Choisir une commune de départ (S21) : la taper dans « Où ? Quoi ? » (S765),
 * puis toucher la ligne proposée.
 */
export async function choisirCommune(page: Page, texte: string, libelle: string): Promise<void> {
  await page.getByTestId('recherche').fill(texte)
  await page.getByRole('option', { name: libelle, exact: true }).click()
}

/**
 * Ouvre le repli final de la fiche ouverte (S399, #343) : la provenance, le
 * signalement, la correction sur OpenStreetMap et l'affichette y sont.
 */
export async function ouvrirRepliFinal(page: Page): Promise<void> {
  const repli = page.getByTestId('fiche-repli-final')
  await expect
    .poll(async () => {
      if (!(await repli.evaluate((d) => (d as HTMLDetailsElement).open))) {
        await repli.locator('summary').click()
      }
      return repli.evaluate((d) => (d as HTMLDetailsElement).open)
    })
    .toBe(true)
}

/** L'écran « Mon carnet » (S495) : par la barre du bas sur téléphone ; sur ordinateur, il est déjà dans la page. */
export async function versLeCarnet(page: Page): Promise<void> {
  const onglet = page.getByTestId('ecran-carnet')
  await versEcran(page, onglet)
  await expect(page.getByTestId('mon-carnet')).toBeVisible()
}

/**
 * « Gardés sur cet appareil seulement », déplié : la phrase, l'effacement et
 * la sauvegarde. Dans l'écran « Mon carnet » depuis S495.
 */
export async function ouvrirGardes(page: Page): Promise<void> {
  await versLeCarnet(page)
  const repli = page.getByTestId('stockage-details')
  await expect
    .poll(async () => {
      if (!(await repli.evaluate((d) => (d as HTMLDetailsElement).open))) await repli.locator('summary').click()
      return repli.evaluate((d) => (d as HTMLDetailsElement).open)
    })
    .toBe(true)
}

/** L'écran de la liste et des filtres (S495). */
export async function versLaListe(page: Page): Promise<void> {
  const onglet = page.getByTestId('ecran-liste')
  await versEcran(page, onglet)
}

/**
 * Déplier « Plus de filtres et mes favoris » (S29 : replié sur téléphone).
 * Ne fait rien s'il est déjà ouvert : on boucle sur l'état voulu (§6ter).
 */
export async function ouvrirFiltres(page: Page): Promise<void> {
  const repli = page.getByTestId('plus-de-filtres')
  await expect
    .poll(async () => {
      if (!(await repli.evaluate((d) => (d as HTMLDetailsElement).open))) {
        await page.getByTestId('plus-de-filtres-resume').click()
      }
      return repli.evaluate((d) => (d as HTMLDetailsElement).open)
    })
    .toBe(true)
}

/**
 * Ce que l'application copie (S234) : relevé à l'appel de
 * `navigator.clipboard.writeText`, sans lire le presse-papiers — WebKit ne
 * connaît pas la permission `clipboard-write`. On vérifie ce qui part, pas
 * le presse-papiers du système.
 */
export async function releverCopies(page: Page): Promise<void> {
  await page.evaluate(() => {
    const copies: string[] = []
    ;(window as unknown as { copies: string[] }).copies = copies
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (texte: string) => {
          copies.push(texte)
          return Promise.resolve()
        },
      },
    })
  })
}

export const derniereCopie = (page: Page) =>
  page.evaluate(() => (window as unknown as { copies: string[] }).copies.at(-1) ?? '')

/**
 * Une commune sans fiche à moins de 35 km, mais avec un point OpenStreetMap à
 * moins de 25 km : le cas de Cédric du 16/10 (« Aucune brasserie à moins de
 * 30 km »), auquel la couche OSM répond. Calculée sur les données plutôt
 * qu'écrite en dur : Porcelette, puis Perpignan, ont reçu des fiches et ont
 * fait rougir les tests à leur tour (S346, puis les Pyrénées-Orientales le
 * 24/11). La première commune de métropole de la liste (les plus peuplées
 * d'abord) dont le nom est unique ; les marges de 5 km gardent le compte loin de la limite de
 * 30 km.
 */
export function communeSeulementOsm(): { texte: string; libelle: string } {
  const lire = (chemin: string): unknown => JSON.parse(readFileSync(chemin, 'utf8'))
  const fiches = (lire('data/breweries.json') as { lat: number; lon: number }[]).map((b) => ({ lat: b.lat, lon: b.lon }))
  const osm = (lire('src/donnees-osm/brasseries-osm.json') as { brasseries: unknown[][] }).brasseries.map((p) => ({
    lat: Number(p[4]),
    lon: Number(p[5]),
  }))
  const communes = lire('public/communes-france.json') as [string, string, number, number][]
  const fois = new Map<string, number>()
  for (const [nom] of communes) fois.set(nom.toLowerCase(), (fois.get(nom.toLowerCase()) ?? 0) + 1)
  for (const [nom, dep, lat, lon] of communes) {
    // La métropole seulement : le cas de Cédric était en Moselle, et l'outre-mer,
    // en tête du fichier et sans fiche, aurait toujours répondu (persona Hugo, 24/11).
    if (dep.startsWith('97') || fois.get(nom.toLowerCase()) !== 1) continue
    const ici = { lat, lon }
    if (fiches.some((f) => distanceKm(ici, f) < 35)) continue
    if (!osm.some((p) => distanceKm(ici, p) < 25)) continue
    return { texte: nom.toLowerCase(), libelle: `${nom} (${dep})` }
  }
  throw new Error('Aucune commune sans fiche avec un point OpenStreetMap proche : le test n’a plus de cas à montrer.')
}

/**
 * Ferme la liste du champ « Où ? Quoi ? » (S765) par Échap, une fois qu'elle
 * est là : les boutons qu'elle remplace reviennent dessous.
 */
export async function fermerLaListe(page: Page): Promise<void> {
  const champ = page.getByTestId('recherche')
  await expect(champ).toHaveAttribute('aria-expanded', 'true')
  await champ.press('Escape')
  await expect(champ).toHaveAttribute('aria-expanded', 'false')
}

/**
 * Déplie les façons de changer de départ (S401, S642) : « Autour de moi » à
 * côté du champ, « Effacer ce départ ». Boucle sur l'état voulu (§6ter) :
 * déjà déplié, on n'y touche pas.
 */
export async function ouvrirDepart(page: Page): Promise<void> {
  const bouton = page.getByTestId('changer-depart')
  const autour = page.getByTestId('autour-de-moi')
  await expect
    .poll(async () => {
      // Sans départ choisi (S488), tout est ouvert d'office, sans bouton.
      if (await autour.isVisible()) return true
      if ((await bouton.count()) > 0) await bouton.click()
      return autour.isVisible()
    })
    .toBe(true)
}

/** Touche un bouton du bloc du départ, déplié d'abord s'il ne l'est pas (S642). */
export async function toucherDepart(page: Page, id: 'autour-de-moi' | 'autre-depart'): Promise<void> {
  await ouvrirDepart(page)
  await page.getByTestId(id).click()
}
