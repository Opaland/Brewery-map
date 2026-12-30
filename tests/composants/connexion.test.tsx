// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useConnexion } from '../../src/crochets'
import { DELAI_COMMUNES, PHRASES } from '../../src/horsLigne'

/**
 * S803 (#617) : « Prête hors connexion » se lisait avec l'ancien service
 * worker, pendant une mise à jour. Les caches sont simulés, dans leur ordre de
 * création, comme les rend un navigateur.
 */
let versions: Map<string, Map<string, string>>
let actif: EventTarget & { state: string }
let sw: EventTarget & { ready: Promise<unknown>; controller: object | null }
let demandes: string[]
const page = (script: string) => `<script type="module" crossorigin src="./assets/${script}.js"></script>`
const version = (script: string, communes = true) =>
  new Map([['./index.html', page(script)], ...(communes ? [['./communes-france.json', '[]'] as const] : [])])

beforeEach(() => {
  versions = new Map()
  demandes = []
  actif = Object.assign(new EventTarget(), { state: 'activated' })
  sw = Object.assign(new EventTarget(), { ready: Promise.resolve({ active: actif }), controller: {} })
  Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true })
  vi.stubGlobal('caches', {
    keys: () => Promise.resolve([...versions.keys()]),
    open: (nom: string) => Promise.resolve({ match: (u: string) => {
      const texte = versions.get(nom)?.get(u)
      return Promise.resolve(texte === undefined ? undefined : new Response(texte))
    } }),
  })
  vi.stubGlobal('fetch', (u: string) => {
    demandes.push(u)
    return Promise.resolve(new Response('[]'))
  })
  document.head.innerHTML = page('index-neuf')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'serviceWorker')
  document.head.innerHTML = ''
})

function Etat() {
  return <p>{useConnexion().horsLigne ?? 'non'}</p>
}
const afficher = async () => {
  render(<Etat />)
  await act(() => new Promise((ok) => setTimeout(ok, 0)))
}
const changer = async (cible: EventTarget, type: string) => {
  cible.dispatchEvent(new Event(type))
  await act(() => new Promise((ok) => setTimeout(ok, 0)))
}

describe('ce qui s’ouvrirait sans réseau (CA7)', () => {
  it('la version en service est celle de la page : prête', async () => {
    versions.set('mousse-tuiles-v1', new Map()).set('mousse-app-neuf', version('index-neuf'))
    await afficher()
    expect(screen.getByText(PHRASES.prete)).toBeTruthy()
    expect(demandes).toEqual([])
  })

  it('pendant une mise à jour, l’ancienne est en service : pas « prête », puis prête une fois la neuve activée', async () => {
    versions.set('mousse-app-ancien', version('index-ancien')).set('mousse-app-neuf', version('index-neuf'))
    await afficher()
    expect(screen.getByText(PHRASES.autre)).toBeTruthy()
    versions.delete('mousse-app-ancien')
    await changer(sw, 'controllerchange')
    expect(screen.getByText(PHRASES.prete)).toBeTruthy()
  })

  it('rouverte pendant l’activation, l’ancien cache encore là : elle attend qu’il parte', async () => {
    actif.state = 'activating'
    versions.set('mousse-app-ancien', version('index-ancien')).set('mousse-app-neuf', version('index-neuf'))
    await afficher()
    expect(screen.getByText('non')).toBeTruthy()
    versions.delete('mousse-app-ancien')
    actif.state = 'activated'
    await changer(actif, 'statechange')
    expect(screen.getByText(PHRASES.prete)).toBeTruthy()
  })

  it('une page restée sur l’ancienne version pendant que la neuve s’installe reste prête', async () => {
    versions.set('mousse-app-actuel', version('index-neuf')).set('mousse-app-suivant', version('index-suivant'))
    await afficher()
    expect(screen.getByText(PHRASES.prete)).toBeTruthy()
  })

  it('sans les communes : pas prête, elles sont redemandées, au retour du réseau aussi', async () => {
    const cache = version('index-neuf', false)
    versions.set('mousse-app-neuf', cache)
    await afficher()
    expect(screen.getByText('non')).toBeTruthy()
    expect(demandes).toEqual(['./communes-france.json'])
    vi.stubGlobal('fetch', () => {
      cache.set('./communes-france.json', '[]')
      return Promise.resolve(new Response('[]'))
    })
    await changer(window, 'online')
    expect(screen.getByText(PHRASES.prete)).toBeTruthy()
  })

  it('les communes échouent, le réseau revient sans le dire : redemandées une minute après, page ouverte', async () => {
    vi.useFakeTimers()
    try {
      const cache = version('index-neuf', false)
      versions.set('mousse-app-neuf', cache)
      let essais = 0
      vi.stubGlobal('fetch', () => {
        essais++
        if (essais === 1) return Promise.reject(new Error('réseau faible'))
        cache.set('./communes-france.json', '[]')
        return Promise.resolve(new Response('[]'))
      })
      render(<Etat />)
      await act(() => vi.advanceTimersByTimeAsync(DELAI_COMMUNES - 1000))
      expect(essais).toBe(1)
      await act(() => vi.advanceTimersByTimeAsync(2000))
      expect(essais).toBe(2)
      expect(screen.getByText(PHRASES.prete)).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })
})
