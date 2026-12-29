import { readdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { COMPTE, lireCompte } from '../../outils/requetes'
import { bilanDesRequetes, compterRequete } from '../../src/core/requetes'

/** Un appel réseau direct, sur une ou plusieurs lignes (revue adverse S280). */
const APPEL_DIRECT = /\bfetch\s*\(|['"`]curl['"`]|['"]node:https?['"]/
const sansCommentaires = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')

/** S280 (repris d'ÉtapeForge, `apiUsage.js`) : les requêtes des outils, par hôte. */
describe('compterRequete et bilanDesRequetes', () => {
  it('aucune requête : aucun bilan', () => {
    expect(bilanDesRequetes(new Map())).toBe('')
  })

  it('compte par hôte, trie du plus demandé au moins demandé, et totalise', () => {
    const compte = new Map<string, number>()
    // L'ordre alphabétique est l'inverse de l'ordre par nombre : un tri par
    // nom seul se verrait.
    for (const url of [
      'https://overpass.openstreetmap.fr/api/interpreter?a',
      'https://data.geopf.fr/geocodage/search?q=a',
      'https://overpass.openstreetmap.fr/api/interpreter?b',
      'https://overpass.openstreetmap.fr/api/interpreter?c',
    ])
      compterRequete(compte, url)
    expect(bilanDesRequetes(compte)).toBe(
      ['Requêtes envoyées : 4', '- overpass.openstreetmap.fr : 3 requêtes', '- data.geopf.fr : 1 requête'].join('\n'),
    )
  })

  // `curation.ts trier` lit la sortie de `controler`, bilan compris, et prend
  // une ligne qui finit par « : 404 » pour un écart (revue adverse S280).
  it('aucune ligne du bilan ne finit par un nombre qu’on prendrait pour un statut HTTP', () => {
    const compte = new Map([['a.example', 404], ['b.example', 503]])
    expect(bilanDesRequetes(compte).split('\n').filter((l) => /: [45]\d\d$/.test(l))).toEqual([])
  })

  it('une URL illisible compte sous son texte, sans faire tomber l’outil', () => {
    const compte = new Map<string, number>()
    compterRequete(compte, 'pas une url')
    expect(compte.get('pas une url')).toBe(1)
  })
})

describe('les outils', () => {
  it('aucun appel réseau direct hors de outils/requetes.ts (fetchCompte, lireCompte)', () => {
    const directs = readdirSync('outils')
      .filter((f) => f.endsWith('.ts') && f !== 'requetes.ts')
      .filter((f) => APPEL_DIRECT.test(sansCommentaires(readFileSync(`outils/${f}`, 'utf8'))))
    expect(directs).toEqual([])
  })

  // S789 (#619) : absent d'un Windows ancien, et une seconde voie vers le réseau à tenir.
  it('aucun outil ne lance `curl`, outils/requetes.ts compris', () => {
    const avecCurl = readdirSync('outils').filter((f) => f.endsWith('.ts') && /['"`]curl['"`]/.test(sansCommentaires(readFileSync(`outils/${f}`, 'utf8'))))
    expect(avecCurl).toEqual([])
  })

  it('la garde voit un appel écrit sur plusieurs lignes, et http(s) de Node', () => {
    for (const code of ['await fetch\n(url)', "execFileSync(\n  'curl',\n  [url])", "import https from 'node:https'"])
      expect(APPEL_DIRECT.test(code), code).toBe(true)
    expect(APPEL_DIRECT.test('await fetchCompte(url)')).toBe(false)
    expect(APPEL_DIRECT.test(sansCommentaires('// fetch(url) dans un commentaire'))).toBe(false)
  })
})

/** S789 (#619) : ce que `curl -sS -f -m` faisait, sans `curl`. */
describe('lireCompte', () => {
  let serveur: Server
  let base = ''
  let recues = 0
  beforeAll(async () => {
    serveur = createServer((demande, reponse) => {
      recues++
      if (demande.url === '/lent') return
      if (demande.url === '/ailleurs') reponse.writeHead(302, { location: '/ok' })
      if (demande.url === '/refus') reponse.writeHead(429)
      reponse.end('{"é":1}')
    })
    await new Promise<void>((ok) => serveur.listen(0, '127.0.0.1', ok))
    base = `http://127.0.0.1:${String((serveur.address() as AddressInfo).port)}`
  })
  afterAll(() => {
    serveur.closeAllConnections()
    serveur.close()
  })

  it('rend le texte, et compte la requête', async () => {
    const avant = COMPTE.get('127.0.0.1') ?? 0
    expect(await lireCompte(`${base}/ok`, 20)).toBe('{"é":1}')
    expect(COMPTE.get('127.0.0.1')).toBe(avant + 1)
  })

  it('un refus, une redirection ou un silence est une erreur, comptée une fois chacune', async () => {
    const avant = COMPTE.get('127.0.0.1') ?? 0
    const deja = recues
    await expect(lireCompte(`${base}/refus`, 20)).rejects.toThrow('429')
    await expect(lireCompte(`${base}/ailleurs`, 20)).rejects.toThrow('302')
    await expect(lireCompte(`${base}/lent`, 0.2)).rejects.toThrow()
    expect(COMPTE.get('127.0.0.1')).toBe(avant + 3)
    expect(recues).toBe(deja + 3)
  })
})
