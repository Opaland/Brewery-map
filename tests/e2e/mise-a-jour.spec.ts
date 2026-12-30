import { copyFileSync, cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { absentsDuCache, promessePrecache } from './precache'

/**
 * S750 : une publication faite pendant que l'application est ouverte est
 * annoncée au retour au premier plan, sans rechargement. Une copie de `dist/`,
 * servie à part : on y « republie » sans toucher à ce que les autres tests lisent.
 */
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

test.use({ serviceWorkers: 'allow' })

let dossier: string
let serveur: Server
let adresse: string
/** Ce que le réseau n'apporte pas : la connexion est coupée net. */
let coupe: (chemin: string) => boolean

test.beforeEach(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'mousse-maj-'))
  cpSync('dist', dossier, { recursive: true })
  coupe = () => false
  serveur = createServer((demande, reponse) => {
    const chemin = new URL(demande.url ?? '/', 'http://localhost').pathname
    if (coupe(chemin)) {
      demande.socket.destroy()
      return
    }
    const fichier = path.join(dossier, chemin.endsWith('/') ? `${chemin}index.html` : chemin)
    try {
      const corps = readFileSync(fichier)
      reponse.writeHead(200, { 'content-type': TYPES[path.extname(fichier)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
      reponse.end(corps)
    } catch {
      reponse.writeHead(404)
      reponse.end()
    }
  })
  await new Promise<void>((ok) => serveur.listen(0, 'localhost', ok))
  const ou = serveur.address()
  if (ou === null || typeof ou === 'string') throw new Error('serveur sans port')
  adresse = `http://localhost:${String(ou.port)}/`
})

test.afterEach(async () => {
  serveur.closeAllConnections()
  await new Promise((ok) => serveur.close(ok))
  rmSync(dossier, { recursive: true, force: true })
})

test('une publication faite pendant que l’application est ouverte est annoncée au retour', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  await page.clock.install()
  await page.goto(adresse)
  await page.evaluate(() => navigator.serviceWorker.ready)
  // La page est prise en main : sans contrôleur, il n'y a rien à remplacer.
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await expect(page.getByTestId('mise-a-jour')).toHaveCount(0)

  const sw = path.join(dossier, 'sw.js')
  writeFileSync(sw, readFileSync(sw, 'utf8').replace(/const EMPREINTE = '[a-f0-9]+'/, "const EMPREINTE = 'abcdefabcdef'"))

  await page.clock.fastForward('06:00')
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByTestId('mise-a-jour')).toBeVisible()

  // Et « Recharger » met la nouvelle version en service.
  await page.getByTestId('recharger-version').click()
  await expect.poll(() => page.evaluate(() => caches.keys()).catch(() => [])).toEqual(['mousse-app-abcdefabcdef'])
  await expect(page.getByTestId('mise-a-jour')).toHaveCount(0)
})

// S787 (#601). Le serveur coupe lui-même : `setOffline` ne touche pas au service worker (AGENTS.md §1).
test('une publication arrivée à moitié : l’application s’ouvre, puis s’ouvre encore sans réseau', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  const { fichiers, empreinte } = promessePrecache(readFileSync(path.join(dossier, 'sw.js'), 'utf8'))
  await page.goto(adresse)
  expect(await absentsDuCache(page, fichiers, empreinte ?? '')).toEqual([])
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  // La page neuve arrive ; ni son script, ni le nouveau `sw.js`.
  const html = path.join(dossier, 'index.html')
  const neuf = readFileSync(html, 'utf8').replace(/assets\/index-[^"/]+\.js/, 'assets/index-neuf0000.js')
  expect(neuf).toContain('assets/index-neuf0000.js')
  writeFileSync(html, neuf)
  const demandes: string[] = []
  coupe = (chemin) => {
    demandes.push(chemin)
    return chemin === '/sw.js' || chemin.includes('neuf0000')
  }
  const lignes = page.getByTestId('liste').getByRole('listitem')
  await page.reload()
  await expect(lignes.first()).toBeVisible()
  // La page neuve a bien été reçue : c'est elle qui demande ce script.
  expect(demandes).toContain('/assets/index-neuf0000.js')

  // Plus rien ne répond, l'adresse d'un raccourci comprise.
  coupe = () => true
  for (const suite of ['', '?raccourci=favoris', 'index.html']) {
    await page.goto(adresse + suite)
    await expect(page.getByTestId('recherche')).toBeVisible()
  }
})

/** L'application ouverte, et prise en main par son service worker. */
async function installer(page: Page) {
  await page.context().route('https://tile.openstreetmap.org/**', (route) => route.abort())
  await page.goto(adresse)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
}

/** Une version entière, au script et à l'empreinte neufs ; les communes, elles, n'ont pas changé. */
function publier() {
  const ancien = readdirSync(path.join(dossier, 'assets')).find((f) => /^index-.*\.js$/.test(f)) ?? ''
  copyFileSync(path.join(dossier, 'assets', ancien), path.join(dossier, 'assets/index-neuf0000.js'))
  for (const f of ['index.html', 'sw.js']) {
    const chemin = path.join(dossier, f)
    writeFileSync(chemin, readFileSync(chemin, 'utf8').replaceAll(ancien, 'index-neuf0000.js').replace(/const EMPREINTE = '[a-f0-9]+'/, "const EMPREINTE = 'abcdefabcdef'"))
  }
}

test('S803 : pendant une mise à jour, l’écran ne se dit pas prêt ; les communes inchangées ne se redemandent pas', async ({ page }) => {
  const demandes: string[] = []
  await installer(page)
  const etat = page.getByTestId('etat-hors-ligne')
  await expect(etat).toContainText('Prête pour une utilisation hors connexion')

  publier()
  coupe = (chemin) => {
    demandes.push(chemin)
    return chemin === '/communes-france.json'
  }
  await page.reload()
  await expect(page.getByTestId('mise-a-jour')).toBeVisible()
  await expect(etat).toContainText('Mise à jour en cours')

  await page.getByTestId('recharger-version').click()
  await expect(etat).toContainText('Prête pour une utilisation hors connexion')
  expect(await page.evaluate(() => caches.keys())).toEqual(['mousse-app-abcdefabcdef'])
  expect(demandes).toContain('/assets/index-neuf0000.js')
  expect(demandes).not.toContain('/communes-france.json')
  const { fichiers, empreinte } = promessePrecache(readFileSync(path.join(dossier, 'sw.js'), 'utf8'))
  expect(await absentsDuCache(page, fichiers, empreinte ?? '')).toEqual([])
})

test('S803 : sans le fichier des communes, l’application s’installe et s’ouvre sans réseau ; il se garde quand il arrive', async ({ page }) => {
  coupe = (chemin) => chemin === '/communes-france.json'
  await installer(page)
  const etat = page.getByTestId('etat-hors-ligne')
  const { fichiers, empreinte } = promessePrecache(readFileSync(path.join(dossier, 'sw.js'), 'utf8'))
  expect(await absentsDuCache(page, fichiers, empreinte ?? '')).toEqual(['./communes-france.json'])
  await expect(etat).toContainText('Pas encore prête')

  coupe = () => true
  await page.reload()
  await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()

  coupe = () => false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(etat).toContainText('Prête pour une utilisation hors connexion')
  expect(await absentsDuCache(page, fichiers, empreinte ?? '')).toEqual([])
})

test('S803 : sans réseau, « Départements » jamais vus ouvrent la page de repli, qui ramène à l’application', async ({ page }) => {
  await installer(page)
  coupe = () => true
  await page.goto(`${adresse}departements/`)
  await expect(page.getByRole('heading', { name: 'Cette page demande une connexion' })).toBeVisible()
  // Sa feuille est là aussi : le bouton est peint.
  expect(await page.locator('a.bouton').evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
  await page.getByRole('link', { name: 'Ouvrir l’application' }).first().click()
  await expect(page.getByTestId('recherche')).toBeVisible()
  expect(page.url()).toBe(adresse)

  await page.goto(`${adresse}departements/`)
  coupe = () => false
  await page.getByRole('link', { name: 'Réessayer' }).click()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Cette page demande une connexion')
  expect(page.url()).toBe(`${adresse}departements/`)
})

test('S803 : une tuile périmée est rendue, puis remplacée ; sans réseau elle reste', async ({ page, browserName }) => {
  // Playwright n'intercepte les requêtes d'un service worker que sous Chromium : ailleurs, l'essai
  // demandait une vraie tuile à OpenStreetMap (S809, #642). La règle reste tenue par `sw.test.ts`.
  test.skip(browserName !== 'chromium', 'requêtes du service worker non interceptées')
  await installer(page)
  const tuile = 'https://tile.openstreetmap.org/12/2100/1470.png'
  const servies: string[] = []
  let reponse: { corps: string; expires: number } | undefined = { corps: 'premiere', expires: -1000 }
  // Les requêtes du service worker passent par le contexte, pas par la page.
  await page.context().route(tuile, async (route) => {
    servies.push(route.request().serviceWorker() === null ? 'page' : 'service worker')
    if (reponse === undefined) return route.abort()
    await route.fulfill({ body: reponse.corps, headers: { 'access-control-allow-origin': '*', 'cache-control': 'max-age=0', expires: new Date(Date.now() + reponse.expires).toUTCString() } })
  })
  const voir = () => page.evaluate(async (u) => (await fetch(u)).text(), tuile)
  const gardee = () => page.evaluate(async (u) => (await (await caches.open('mousse-tuiles-v1')).match(u))?.text(), tuile)
  expect(await voir()).toBe('premiere')
  expect(await gardee()).toBe('premiere')

  reponse = undefined
  expect(await voir()).toBe('premiere')
  await expect.poll(() => servies.length).toBe(2)
  expect(await gardee()).toBe('premiere')

  reponse = { corps: 'neuve', expires: 3_600_000 }
  expect(await voir()).toBe('premiere')
  await expect.poll(gardee).toBe('neuve')
  expect(await voir()).toBe('neuve')
  expect(servies).toEqual(['service worker', 'service worker', 'service worker'])
})
