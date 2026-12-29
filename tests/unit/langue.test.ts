import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { choisirLangue, langueCourante } from '../../src/i18n'
import { changerDeLangue, langueGardee, oublierLangue, proposerAnglais } from '../../src/langue'

/** S772 (#466) — le français d'abord, l'anglais choisi. */
describe('la langue choisie', () => {
  const garde = new Map<string, string>()
  const venu = () => Promise.resolve()
  beforeEach(() => {
    garde.clear()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => garde.get(k) ?? null,
      setItem: (k: string, v: string) => garde.set(k, v),
      removeItem: (k: string) => garde.delete(k),
    })
  })
  afterEach(() => {
    choisirLangue('fr')
    vi.unstubAllGlobals()
  })

  it('le choix est gardé, « Tout effacer » l’oublie sans changer l’écran', async () => {
    expect(langueGardee()).toBeUndefined()
    expect(await changerDeLangue('en', venu)).toBe(true)
    expect([langueCourante(), langueGardee()]).toEqual(['en', 'en'])
    oublierLangue()
    expect([langueCourante(), garde.size]).toEqual(['en', 0])
    await changerDeLangue('fr', venu)
    expect([langueCourante(), langueGardee()]).toEqual(['fr', 'fr'])
  })

  it('dictionnaire absent : rien ne change, rien n’est gardé, et c’est dit', async () => {
    expect(await changerDeLangue('en', () => Promise.reject(new Error('coupé')))).toBe(false)
    expect([langueCourante(), garde.size]).toEqual(['fr', 0])
  })

  it('stockage refusé : l’anglais vaut pour la visite', async () => {
    const refus = () => {
      throw new Error('refusé')
    }
    vi.stubGlobal('localStorage', { getItem: refus, setItem: refus, removeItem: refus })
    expect(await changerDeLangue('en', venu)).toBe(true)
    expect([langueCourante(), langueGardee()]).toEqual(['en', undefined])
    expect(oublierLangue).not.toThrow()
  })

  it('l’anglais se propose dans la fiche à qui n’a rien choisi et ne demande pas le français', async () => {
    expect(proposerAnglais(['en-US'])).toBe(true)
    expect(proposerAnglais(['de-DE', 'en'])).toBe(true)
    expect(proposerAnglais(['en-US', 'fr-FR'])).toBe(false)
    await changerDeLangue('fr', venu)
    expect(proposerAnglais(['en-US'])).toBe(false)
    await changerDeLangue('en', venu)
    expect(proposerAnglais(['en-US'])).toBe(false)
  })
})
