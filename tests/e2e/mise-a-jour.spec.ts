import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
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
