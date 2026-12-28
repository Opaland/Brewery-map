import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  activerNouvelleVersion,
  ECART_MINIMAL,
  EVENEMENT_NOUVELLE_VERSION,
  INTERVALLE_RECHERCHE,
} from '../../src/nouvelleVersion'

describe('« Recharger » quand plus aucune version n’attend (audit S26, m1)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('l’autre onglet a déjà activé la version : on recharge la page', async () => {
    const recharger = vi.fn()
    vi.stubGlobal('window', { location: { reload: recharger } })
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: () => Promise.resolve({ waiting: null }) } })
    activerNouvelleVersion()
    await vi.waitFor(() => {
      expect(recharger).toHaveBeenCalledOnce()
    })
  })

  it('une version attend : on lui demande de s’activer, sans recharger tout de suite', async () => {
    const recharger = vi.fn()
    const poster = vi.fn()
    vi.stubGlobal('window', { location: { reload: recharger } })
    vi.stubGlobal('navigator', {
      serviceWorker: { getRegistration: () => Promise.resolve({ waiting: { postMessage: poster } }) },
    })
    activerNouvelleVersion()
    await vi.waitFor(() => {
      expect(poster).toHaveBeenCalledWith('activer')
    })
    expect(recharger).not.toHaveBeenCalled()
  })
})

let surveillerMiseAJour: (reg: ServiceWorkerRegistration | undefined) => void

/** Un faux navigateur : ce que `surveillerMiseAJour` écoute, et ce qu'on peut déclencher. */
function navigateur(options: { controleur?: object | null; visible?: boolean } = {}) {
  const page = new EventTarget()
  const vue = Object.assign(new EventTarget(), { location: { reload: vi.fn() } })
  const sw = Object.assign(new EventTarget(), { controller: options.controleur === undefined ? {} : options.controleur })
  const doc = Object.assign(page, { visibilityState: options.visible === false ? 'hidden' : 'visible' })
  vi.stubGlobal('window', vue)
  vi.stubGlobal('document', doc)
  vi.stubGlobal('navigator', { serviceWorker: sw, onLine: true })
  const annonces = vi.fn()
  vue.addEventListener(EVENEMENT_NOUVELLE_VERSION, annonces)
  const reg = Object.assign(new EventTarget(), {
    waiting: null as object | null,
    installing: null as (EventTarget & { state: string }) | null,
    update: vi.fn(() => Promise.resolve()),
  })
  return { vue, doc, sw, reg, annonces, surveiller: () => { surveillerMiseAJour(reg as unknown as ServiceWorkerRegistration); } }
}

describe('chercher une nouvelle version sans rechargement (S750)', () => {
  beforeEach(async () => {
    // Le module garde « rechargement demandé » : les tests du dessus l'ont levé.
    vi.resetModules()
    ;({ surveillerMiseAJour } = await import('../../src/nouvelleVersion'))
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-28T12:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('au retour au premier plan, mais pas deux fois en moins de 5 min', () => {
    const n = navigateur()
    n.surveiller()
    n.doc.dispatchEvent(new Event('visibilitychange'))
    expect(n.reg.update).not.toHaveBeenCalled() // l'enregistrement vient de chercher
    vi.advanceTimersByTime(ECART_MINIMAL)
    n.doc.dispatchEvent(new Event('visibilitychange'))
    n.doc.dispatchEvent(new Event('visibilitychange'))
    expect(n.reg.update).toHaveBeenCalledTimes(1)
  })

  it('quand le réseau revient', () => {
    const n = navigateur()
    n.surveiller()
    vi.advanceTimersByTime(ECART_MINIMAL)
    n.vue.dispatchEvent(new Event('online'))
    expect(n.reg.update).toHaveBeenCalledTimes(1)
  })

  it('une recherche qui a échoué ne compte pas : le retour du réseau cherche aussitôt', async () => {
    const n = navigateur()
    n.reg.update.mockImplementationOnce(() => Promise.reject(new Error('hors ligne')))
    n.surveiller()
    vi.advanceTimersByTime(ECART_MINIMAL)
    n.doc.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(10_000)
    n.vue.dispatchEvent(new Event('online'))
    expect(n.reg.update).toHaveBeenCalledTimes(2)
  })

  it('ouverte hors ligne : la recherche part dès que le réseau revient', () => {
    const n = navigateur()
    Object.assign(navigator, { onLine: false })
    n.surveiller()
    vi.advanceTimersByTime(60_000)
    Object.assign(navigator, { onLine: true })
    n.vue.dispatchEvent(new Event('online'))
    expect(n.reg.update).toHaveBeenCalledTimes(1)
  })

  it('chaque heure à l’écran, jamais en arrière-plan', () => {
    const n = navigateur({ visible: false })
    n.surveiller()
    vi.advanceTimersByTime(INTERVALLE_RECHERCHE * 2)
    n.doc.dispatchEvent(new Event('visibilitychange'))
    expect(n.reg.update).not.toHaveBeenCalled()
    Object.assign(n.doc, { visibilityState: 'visible' })
    vi.advanceTimersByTime(INTERVALLE_RECHERCHE)
    expect(n.reg.update).toHaveBeenCalledTimes(1)
  })

  it('une recherche qui échoue (hors ligne) ne laisse pas de rejet', async () => {
    const n = navigateur()
    n.reg.update.mockImplementation(() => Promise.reject(new Error('hors ligne')))
    n.surveiller()
    await vi.advanceTimersByTimeAsync(INTERVALLE_RECHERCHE)
    expect(n.reg.update).toHaveBeenCalled()
  })

  it('une installation déjà en cours à l’enregistrement est suivie', () => {
    const n = navigateur()
    const nouveau = Object.assign(new EventTarget(), { state: 'installing' })
    n.reg.installing = nouveau
    n.surveiller()
    expect(n.annonces).not.toHaveBeenCalled()
    nouveau.state = 'installed'
    n.reg.waiting = nouveau
    nouveau.dispatchEvent(new Event('statechange'))
    expect(n.annonces).toHaveBeenCalledOnce()
  })

  // Vu sous WebKit le 28/12 : à la première visite, « installed » arrive quand
  // le travailleur contrôle déjà la page, et `waiting` le montre encore.
  it('première visite sous WebKit : « installed » en retard n’annonce rien', () => {
    const n = navigateur({ controleur: null })
    const premier = Object.assign(new EventTarget(), { state: 'installing' })
    n.reg.installing = premier
    n.surveiller()
    n.sw.controller = premier
    n.reg.waiting = premier
    premier.state = 'installed'
    premier.dispatchEvent(new Event('statechange'))
    expect(n.annonces).not.toHaveBeenCalled()
  })

  it('un autre onglet active la version : on l’annonce, sans recharger', () => {
    const n = navigateur()
    n.surveiller()
    n.sw.dispatchEvent(new Event('controllerchange'))
    expect(n.annonces).toHaveBeenCalledOnce()
    expect(n.vue.location.reload).not.toHaveBeenCalled()
  })

  it('à la première installation, rien ; à la suivante, oui', () => {
    const n = navigateur({ controleur: null })
    n.surveiller()
    n.sw.dispatchEvent(new Event('controllerchange'))
    expect(n.annonces).not.toHaveBeenCalled()
    n.sw.dispatchEvent(new Event('controllerchange'))
    expect(n.annonces).toHaveBeenCalledOnce()
  })
})
