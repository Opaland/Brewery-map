// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ATTENTE_MAX, rechargerLaPage } from '../../src/recharger'

const lien = (href: string) => {
  const l = document.createElement('link')
  l.rel = 'modulepreload'
  l.href = href
  document.head.append(l)
}
const lues = (...noms: string[]) => vi.spyOn(performance, 'getEntriesByType').mockReturnValue(noms.map((name) => ({ name }) as PerformanceEntry))

afterEach(() => {
  document.head.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('S504 (#250) : « Recharger la page » redemande ce qui n’est pas venu', () => {
  it('CA2 : seul le morceau manquant est redemandé, hors du cache, puis la page se recharge', async () => {
    lien('https://exemple.test/assets/Carte-a.js')
    lien('https://exemple.test/assets/fiches-b.js')
    lues('https://exemple.test/assets/fiches-b.js')
    const ordre: string[] = []
    const demander = vi.fn(() => {
      ordre.push('demande')
      return Promise.resolve(new Response(''))
    })
    vi.stubGlobal('fetch', demander)
    await rechargerLaPage(() => ordre.push('recharge'))
    expect(demander.mock.calls).toEqual([['https://exemple.test/assets/Carte-a.js', { cache: 'reload' }]])
    expect(ordre).toEqual(['demande', 'recharge'])
  })

  it('CA2 : rien ne manque : aucune demande', async () => {
    lues()
    const demander = vi.fn()
    vi.stubGlobal('fetch', demander)
    const recharger = vi.fn()
    await rechargerLaPage(recharger)
    expect(demander).not.toHaveBeenCalled()
    expect(recharger).toHaveBeenCalledOnce()
  })

  it('CA2 : un fichier servi en erreur est redemandé, un état inconnu ne l’est pas', async () => {
    lien('https://exemple.test/assets/Carte-a.js')
    lien('https://exemple.test/assets/fiches-b.js')
    lien('https://exemple.test/assets/osm-c.js')
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
      { name: 'https://exemple.test/assets/Carte-a.js', responseStatus: 503 },
      { name: 'https://exemple.test/assets/fiches-b.js' },
      { name: 'https://exemple.test/assets/osm-c.js', encodedBodySize: 0 },
    ] as unknown as PerformanceEntry[])
    const demander = vi.fn(() => Promise.resolve(new Response('')))
    vi.stubGlobal('fetch', demander)
    await rechargerLaPage(() => undefined)
    expect(demander.mock.calls).toEqual([
      ['https://exemple.test/assets/Carte-a.js', { cache: 'reload' }],
      ['https://exemple.test/assets/osm-c.js', { cache: 'reload' }],
    ])
  })

  it('CA3 : le réseau refuse, ou ne répond jamais : la page se recharge quand même', async () => {
    lien('https://exemple.test/assets/Carte-a.js')
    lues()
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('réseau')))
    const recharger = vi.fn()
    await rechargerLaPage(recharger)
    expect(recharger).toHaveBeenCalledOnce()

    vi.useFakeTimers()
    vi.stubGlobal('fetch', () => new Promise(() => undefined))
    const encore = vi.fn()
    const attente = rechargerLaPage(encore)
    await vi.advanceTimersByTimeAsync(ATTENTE_MAX - 1)
    expect(encore).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await attente
    expect(encore).toHaveBeenCalledOnce()
  })

  it('CA4 : aucun bouton ne recharge la page sans passer par là', () => {
    for (const f of ['src/App.tsx', 'src/CarteDifferee.tsx']) {
      const source = readFileSync(f, 'utf8')
      expect(source, f).toContain('rechargerLaPage()')
      expect(source, f).not.toContain('location.reload')
    }
  })
})
