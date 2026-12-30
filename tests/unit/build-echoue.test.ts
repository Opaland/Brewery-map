import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { build, createServer, type Plugin } from 'vite'
import { motDuMois } from '../../build/mot-du-mois'
import { precacheServiceWorker } from '../../build/precache-sw'
import { sansCle } from '../../build/sans-cle'

const dossiers: string[] = []
function projet(): string {
  const racine = mkdtempSync(join(tmpdir(), 'mousse-build-'))
  dossiers.push(racine)
  mkdirSync(join(racine, 'curation/ia'), { recursive: true })
  writeFileSync(join(racine, 'index.html'), '<script type="module" src="/a.js"></script>')
  writeFileSync(join(racine, 'a.js'), "import mot from 'virtual:mot-du-mois'\nconsole.log(mot)")
  return racine
}
afterEach(() => {
  for (const d of dossiers.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('S506 (#442) : un build qui échoue dit pourquoi', () => {
  const garde: Plugin = {
    name: 'garde-qui-refuse',
    transform(_, id) {
      if (id.endsWith('/a.js')) throw new Error('fiche 12 : catégorie 9 inconnue')
      return null
    },
  }

  it('le message de la garde qui a refusé n’est masqué ni par le précache, ni par la garde de la clé', async () => {
    await expect(
      build({ root: projet(), configFile: false, logLevel: 'silent', plugins: [garde, motDuMois(), precacheServiceWorker(), sansCle()] }),
    ).rejects.toThrow(/catégorie 9 inconnue/)
  })

  it('un build qui a écrit sans service worker échoue toujours : la garde ne se tait qu’après un échec', async () => {
    await expect(
      build({ root: projet(), configFile: false, logLevel: 'silent', plugins: [motDuMois(), precacheServiceWorker(), sansCle()] }),
    ).rejects.toThrow(/ENOENT.*(manifest|icon|sw\.js|theme|communes|hors-ligne|pages|polices)/)
  })

  it.each(['dist', 'ailleurs', 'absolu'])('une clé dans un fichier publié fait échouer le build, sortie : %s', async (sortie) => {
    const racine = projet()
    mkdirSync(join(racine, 'public'))
    // Une fausse clé, coupée ici pour que ce fichier-ci n'en porte pas la forme.
    writeFileSync(join(racine, 'public/fuite.txt'), ['sk', 'ant', 'api03-FAUSSE'].join('-'))
    const outDir = sortie === 'absolu' ? join(projet(), 'sortie') : sortie
    await expect(
      build({ root: racine, configFile: false, logLevel: 'silent', build: { outDir }, plugins: [motDuMois(), sansCle()] }),
    ).rejects.toThrow(/fuite\.txt/)
  })
})

describe('S506 (#442) : en développement, le mot du mois se rafraîchit', () => {
  it('un fichier ajouté, puis retiré, change le module et recharge la page', async () => {
    const racine = projet()
    const serveur = await createServer({ root: racine, configFile: false, logLevel: 'silent', server: { middlewareMode: true, ws: false }, plugins: [motDuMois()] })
    try {
      const envoyer = vi.spyOn(serveur.ws, 'send').mockImplementation(() => undefined)
      const lire = async () => (await serveur.transformRequest('virtual:mot-du-mois'))?.code ?? ''
      expect(await lire()).toContain('default null')
      // Illisible exprès : le module relu le dit, donc il a bien été relu.
      const fichier = join(racine, 'curation/ia/mot-du-mois-2027-01.json')
      await expect
        .poll(async () => {
          writeFileSync(fichier, '{')
          return lire().catch((e: unknown) => String(e))
        }, { timeout: 5000 })
        .toContain('JSON illisible')
      expect(envoyer).toHaveBeenCalledWith({ type: 'full-reload' })
      rmSync(fichier)
      await expect.poll(() => lire().catch((e: unknown) => String(e)), { timeout: 5000 }).toContain('default null')
    } finally {
      await serveur.close()
    }
  })
})
