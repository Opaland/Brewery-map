import { describe, expect, it } from 'vitest'
import { lirePageAvec } from '../../outils/lire-page'

const GATE = `<form method="post" class="age-gate-form"><input type="hidden" name="age_gate[age]" value="x" /><button type="submit" class="age-gate-submit age-gate-submit-yes" value="1" name="age_gate[confirm]">+18</button></form>`
const CONTENU = '<h2>Horaires du Magasin</h2>'

type Appel = { url: string; init: RequestInit | undefined }

/** Un `fetch` simulé : la page n'est servie qu'avec le cookie `age_gate=18`. */
function siteAgeGate(appels: Appel[]) {
  return (url: string | URL, init?: RequestInit): Promise<Response> => {
    appels.push({ url: url.toString(), init })
    const entetes = new Headers(init?.headers)
    if (init?.method === 'POST') {
      return Promise.resolve(new Response('', { status: 302, headers: { 'set-cookie': 'age_gate=18; path=/', location: url.toString() } }))
    }
    return Promise.resolve(new Response(entetes.get('cookie')?.includes('age_gate=18') === true ? CONTENU : GATE, { status: 200 }))
  }
}

describe('lirePageAvec (S386)', () => {
  it('répond à la vérification de l’âge, puis relit la page avec le cookie rendu', async () => {
    const appels: Appel[] = []
    const r = await lirePageAvec(siteAgeGate(appels), 'https://brasserie.example/')
    expect(r).toEqual({ status: 200, ok: true, texte: CONTENU })
    expect(appels.map((a) => a.init?.method ?? 'GET')).toEqual(['GET', 'POST', 'GET'])
    expect(appels[1]?.init?.body).toContain('age_gate%5Bconfirm%5D=1')
    // L'en-tête de controler ne change pas.
    expect(new Headers(appels[2]?.init?.headers).get('user-agent')).toBe('Mozilla/5.0 (MousseDePoche-curation)')
  })
  it('un site qui redirige vers son « www. » se répond et se relit à l’adresse d’arrivée (S620, biere-leman.com)', async () => {
    const appels: Appel[] = []
    const site = siteAgeGate(appels)
    const f = async (url: string | URL, init?: RequestInit) => {
      const r = await site(url, init)
      // Comme `fetch` : la réponse porte l'adresse d'arrivée.
      if (init?.method !== 'POST') Object.defineProperty(r, 'url', { value: 'https://www.brasserie.example/' })
      return r
    }
    expect((await lirePageAvec(f, 'https://brasserie.example/')).ok).toBe(true)
    expect(appels.map((a) => a.url)).toEqual(['https://brasserie.example/', 'https://www.brasserie.example/', 'https://www.brasserie.example/'])
  })
  it('une vérification servie à une autre adresse ne remplace pas la page demandée (S620, revue adverse)', async () => {
    const appels: Appel[] = []
    const site = siteAgeGate(appels)
    const f = async (url: string | URL, init?: RequestInit) => {
      const r = await site(url, init)
      if (appels.length === 1) Object.defineProperty(r, 'url', { value: 'https://brasserie.example/verif-age' })
      return r
    }
    await lirePageAvec(f, 'https://brasserie.example/bieres')
    expect(appels.map((a) => a.url)).toEqual(['https://brasserie.example/bieres', 'https://brasserie.example/verif-age', 'https://brasserie.example/bieres'])
  })
  it('une page ordinaire se lit en une seule requête', async () => {
    const appels: Appel[] = []
    const f = (url: string | URL, init?: RequestInit) => {
      appels.push({ url: url.toString(), init })
      return Promise.resolve(new Response(CONTENU, { status: 200 }))
    }
    expect(await lirePageAvec(f, 'https://brasserie.example/')).toEqual({ status: 200, ok: true, texte: CONTENU })
    expect(appels).toHaveLength(1)
  })
  it('un refus (403, 429) se rend tel quel, sans nouvel essai', async () => {
    const appels: Appel[] = []
    const f = (url: string | URL, init?: RequestInit) => {
      appels.push({ url: url.toString(), init })
      return Promise.resolve(new Response(GATE, { status: 403 }))
    }
    expect(await lirePageAvec(f, 'https://brasserie.example/')).toEqual({ status: 403, ok: false, texte: '' })
    expect(appels).toHaveLength(1)
  })
  it('un refus de la réponse « +18 » s’arrête là, sans relecture (revue adverse)', async () => {
    const appels: Appel[] = []
    const f = (url: string | URL, init?: RequestInit) => {
      appels.push({ url: url.toString(), init })
      return Promise.resolve(init?.method === 'POST' ? new Response('', { status: 429 }) : new Response(GATE, { status: 200 }))
    }
    expect(await lirePageAvec(f, 'https://brasserie.example/')).toEqual({ status: 429, ok: false, texte: '', raison: 'réponse à la vérification de l’âge refusée' })
    expect(appels).toHaveLength(2)
  })
  it('une vérification toujours là après le cookie : non lue, et dit pourquoi (revue adverse)', async () => {
    const f = (_url: string | URL, init?: RequestInit) =>
      Promise.resolve(init?.method === 'POST' ? new Response('', { status: 302, headers: { 'set-cookie': 'age_gate=18' } }) : new Response(GATE, { status: 200 }))
    expect(await lirePageAvec(f, 'https://brasserie.example/')).toEqual({ status: 200, ok: false, texte: '', raison: 'vérification de l’âge non passée' })
  })
  it('les sources d’une proposition se lisent sans en-tête (`{}`), comme avant S386', async () => {
    const appels: Appel[] = []
    const f = (url: string | URL, init?: RequestInit) => {
      appels.push({ url: url.toString(), init })
      return Promise.resolve(new Response(CONTENU, { status: 200 }))
    }
    await lirePageAvec(f, 'https://brasserie.example/', {})
    expect(new Headers(appels[0]?.init?.headers).get('user-agent')).toBeNull()
  })
})
