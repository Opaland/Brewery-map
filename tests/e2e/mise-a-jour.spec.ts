import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from './position'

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

test.beforeEach(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'mousse-maj-'))
  cpSync('dist', dossier, { recursive: true })
  serveur = createServer((demande, reponse) => {
    const chemin = new URL(demande.url ?? '/', 'http://localhost').pathname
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

for (const essai of [1, 2, 3, 4, 5, 6, 7, 8]) test(`une publication faite pendant que l’application est ouverte est annoncée au retour ${String(essai)}`, async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  await page.clock.install()
  // DIAGNOSTIC temporaire : ce qui précède le bandeau sous WebKit.
  await page.addInitScript(() => {
    const sw = navigator.serviceWorker
    const vus: object[] = []
    const travailleurs: (ServiceWorker | null)[] = []
    const rang = (w: ServiceWorker | null | undefined) => {
      if (!w) return null
      if (!travailleurs.includes(w)) travailleurs.push(w)
      return `${String(travailleurs.indexOf(w))}:${w.state}`
    }
    const noter = (quoi: string) => {
      void sw.getRegistration().then((r) => {
        vus.push({ quoi, controleur: rang(sw.controller), installing: rang(r?.installing), waiting: rang(r?.waiting), active: rang(r?.active) })
      })
    }
    sw.addEventListener('controllerchange', () => {
      noter('controllerchange')
    })
    window.addEventListener('mousse:nouvelle-version', () => {
      noter('annonce')
    })
    Object.assign(window, { journal: vus, depart: sw.controller !== null })
  })
  await page.goto(adresse)
  // Attente fixe voulue : laisser l'installation finir avant de lire le journal.
  await page.waitForTimeout(4000)
  console.log('DIAG', JSON.stringify(await page.evaluate(() => [(window as unknown as { depart: boolean }).depart, (window as unknown as { journal: object[] }).journal])))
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
