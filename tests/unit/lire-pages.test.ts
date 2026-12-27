import { describe, expect, it } from 'vitest'
import { lirePagesDe, type PageLue } from '../../outils/lire-page'

const rendue = (texte: string): PageLue => ({ status: 200, ok: true, texte })

describe('S561 : les pages d’un lot, lues d’avance', () => {
  it('un seul fil par site, plusieurs sites à la fois, chaque page une fois', async () => {
    const enCours = new Map<string, number>()
    let ensemble = 0
    let auPlus = 0
    const lus: string[] = []
    const lire = async (url: string) => {
      const site = new URL(url).hostname.replace(/^www\./, '')
      enCours.set(site, (enCours.get(site) ?? 0) + 1)
      expect(enCours.get(site), `une requête à la fois sur ${site}`).toBe(1)
      auPlus = Math.max(auPlus, ++ensemble)
      await new Promise((r) => setTimeout(r, 5))
      enCours.set(site, 0)
      ensemble--
      lus.push(url)
      return rendue(url)
    }
    const urls = ['https://a.fr/1', 'https://www.a.fr/2', 'https://b.fr/1', 'https://a.fr/1', 'https://c.fr/']
    const page = lirePagesDe(urls, lire)
    for (const u of urls) expect((await page(u)).texte).toBe(u)
    expect(lus.toSorted()).toEqual([...new Set(urls)].toSorted())
    expect(auPlus).toBe(3)
  })

  it('un échec se redit à qui demande la page, sans arrêter les autres', async () => {
    const page = lirePagesDe(['https://a.fr/ko', 'https://a.fr/ok'], (u) => (u.endsWith('ko') ? Promise.reject(new Error('muet')) : Promise.resolve(rendue('ok'))))
    expect((await page('https://a.fr/ok')).texte).toBe('ok')
    await expect(page('https://a.fr/ko')).rejects.toThrow('muet')
  })
})
