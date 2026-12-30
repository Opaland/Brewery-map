import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sha256 } from '../../outils/empreintes'
import { DOSSIER } from '../../build/pages-departements'
import { DOSSIER_DES_NOUVEAUTES } from '../../src/core/changements'
import { DOSSIER_DE_LA_COUVERTURE } from '../../src/core/couverture'
import { DOSSIER_DES_DONNEES } from '../../src/core/donnees-ouvertes'
import { DOSSIER_DES_BRASSERIES } from '../../src/core/pages'

/**
 * Le service worker, exécuté tel qu'écrit (`public/sw.js`) dans un contexte
 * isolé, avec un cache et un réseau simulés (revue globale S22).
 */
type Ecouteur = (e: unknown) => void

function charger(reseau: (url: string) => Promise<Response>, { cachePlein = false, portee = 'https://exemple.fr/' } = {}) {
  const ecouteurs = new Map<string, Ecouteur>()
  const caches = new Map<string, Map<string, Response>>()
  const ouvrir = (nom: string) => {
    const contenu = caches.get(nom) ?? new Map<string, Response>()
    caches.set(nom, contenu)
    // Comme le vrai cache : une adresse relative se lit depuis le service worker.
    const cle = (r: Request | string) => (typeof r === 'string' ? new URL(r, portee).href : r.url)
    return {
      match: (r: Request | string) => Promise.resolve(contenu.get(cle(r))?.clone()),
      // Comme la spécification : l'entrée remplacée passe en fin de liste.
      put: (r: Request | string, rep: Response) => {
        // Appareil plein (revue globale du 19/10, A3) : l'écriture échoue.
        if (cachePlein) return Promise.reject(new DOMException('plein', 'QuotaExceededError'))
        contenu.delete(cle(r))
        contenu.set(cle(r), rep)
        return Promise.resolve()
      },
      add: async (r: Request) => {
        contenu.set(r.url, await reseau(r.url))
      },
      delete: (r: Request | string) => Promise.resolve(contenu.delete(cle(r))),
      keys: () => Promise.resolve([...contenu.keys()].map((u) => new Request(u))),
    }
  }
  let attente = false
  const self = {
    location: { origin: 'https://exemple.fr', href: portee },
    addEventListener: (type: string, f: Ecouteur) => ecouteurs.set(type, f),
    skipWaiting: () => {
      attente = true
      return Promise.resolve()
    },
    clients: { claim: () => Promise.resolve() },
    registration: { scope: portee },
    __PRECACHE__: [] as string[],
    __EMPREINTES__: {} as Record<string, string>,
  }
  runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    self,
    caches: {
      open: (nom: string) => Promise.resolve(ouvrir(nom)),
      keys: () => Promise.resolve([...caches.keys()]),
    },
    fetch: (r: Request) => reseau(r.url),
    // Lu à chaque appel : les minuteurs simulés de vitest s'y appliquent.
    setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
    // Comme dans un service worker : une adresse relative se lit depuis le site.
    Request: class extends Request {
      constructor(url: string, options?: RequestInit) {
        super(new URL(url, self.location.href), options)
      }
    },
    Response,
    URL,
    crypto: globalThis.crypto,
  })
  const nomApp = () => [...caches.keys()].find((n) => n.startsWith('mousse-app-')) ?? 'mousse-app-__EMPREINTE__'
  const app = () => {
    const nom = nomApp()
    const contenu = caches.get(nom) ?? new Map<string, Response>()
    caches.set(nom, contenu)
    return contenu
  }
  /** Ce que le service worker finit après avoir répondu. */
  const suites: Promise<unknown>[] = []
  const demander = async (url: string, mode = 'cors') => {
    let reponse: Promise<Response> | undefined
    suites.length = 0
    ecouteurs.get('fetch')?.({
      request: { url, method: 'GET', mode, clone: () => new Request(url) } as unknown as Request,
      respondWith: (p: Promise<Response>) => (reponse = p),
      waitUntil: (p: Promise<unknown>) => suites.push(p),
    })
    return reponse
  }
  const installer = async (fichiers: string[], empreintes: Record<string, string> = {}) => {
    self.__PRECACHE__ = fichiers
    self.__EMPREINTES__ = empreintes
    let fin: Promise<unknown> = Promise.resolve()
    ecouteurs.get('install')?.({ waitUntil: (p: Promise<unknown>) => (fin = p) })
    await fin
  }
  return {
    get contenu() {
      return app()
    },
    caches,
    demander,
    finir: () => Promise.all(suites),
    installer,
    ecouteurs,
    aAttendu: () => attente,
  }
}

describe('le service worker', () => {
  // S432 : hors ligne, une page de département n'est pas remplacée par l'application.
  it('hors ligne, l’application reçoit index.html en repli ; une page de département jamais vue, non', async () => {
    const sw = charger(() => Promise.reject(new TypeError('hors ligne')))
    sw.contenu.set('https://exemple.fr/index.html', new Response('<application>'))
    // Témoin : une adresse de l'application reçoit le repli.
    expect(await (await sw.demander('https://exemple.fr/', 'navigate'))?.text()).toBe('<application>')
    await expect(sw.demander('https://exemple.fr/departements/01/', 'navigate')).rejects.toThrow('hors ligne')
    // Déjà vue, elle vient du cache.
    sw.contenu.set('https://exemple.fr/departements/69/', new Response('<rhône>'))
    expect(await (await sw.demander('https://exemple.fr/departements/69/', 'navigate'))?.text()).toBe('<rhône>')
  })

  it('sert son cache quand le serveur répond 404 : un fichier d’une version remplacée', async () => {
    const sw = charger(() => Promise.resolve(new Response('absent', { status: 404 })))
    sw.contenu.set('https://exemple.fr/assets/Carte-ancien.js', new Response('// carte'))
    const r = await sw.demander('https://exemple.fr/assets/Carte-ancien.js')
    expect(r?.status).toBe(200)
    expect(await r?.text()).toBe('// carte')
  })

  it('rend le 404 du serveur quand le cache n’a rien', async () => {
    const sw = charger(() => Promise.resolve(new Response('absent', { status: 404 })))
    expect((await sw.demander('https://exemple.fr/inconnu.json'))?.status).toBe(404)
  })

  it('prend la version du serveur quand elle répond, et la garde', async () => {
    const sw = charger(() => Promise.resolve(new Response('neuf')))
    sw.contenu.set('https://exemple.fr/a.js', new Response('vieux'))
    expect(await (await sw.demander('https://exemple.fr/a.js'))?.text()).toBe('neuf')
  })

  // S303 (A3) : la page échouait alors que le réseau avait répondu 200.
  it('rend la réponse du réseau quand l’écriture en cache échoue (appareil plein)', async () => {
    const sw = charger(() => Promise.resolve(new Response('neuf')), { cachePlein: true })
    const r = await sw.demander('https://exemple.fr/a.js')
    expect(r?.status).toBe(200)
    expect(await r?.text()).toBe('neuf')
  })

  it('rend la tuile du réseau quand l’écriture en cache échoue (appareil plein)', async () => {
    const sw = charger(() => Promise.resolve(new Response('tuile')), { cachePlein: true })
    const r = await sw.demander('https://tile.openstreetmap.org/14/1/0.png')
    expect(await r?.text()).toBe('tuile')
  })

  it('s’active sur demande de la page (« Recharger » du bandeau), et seulement alors', () => {
    const sw = charger(() => Promise.resolve(new Response('')))
    expect(sw.aAttendu()).toBe(false)
    sw.ecouteurs.get('message')?.({ data: 'autre' })
    expect(sw.aAttendu()).toBe(false)
    sw.ecouteurs.get('message')?.({ data: 'activer' })
    expect(sw.aAttendu()).toBe(true)
  })

  describe('sur un réseau qui se tait (S295, Bernard)', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('sert le cache passé le délai, quand le réseau ne répond pas', async () => {
      vi.useFakeTimers()
      const sw = charger(() => new Promise<Response>(() => undefined))
      sw.contenu.set('https://exemple.fr/index.html', new Response('en cache'))
      const r = sw.demander('https://exemple.fr/index.html')
      await vi.advanceTimersByTimeAsync(4000)
      expect(await (await r)?.text()).toBe('en cache')
    })

    it('attend le réseau quand le cache n’a rien : il n’y a rien d’autre à rendre', async () => {
      vi.useFakeTimers()
      let repondre: (r: Response) => void = () => undefined
      const sw = charger(() => new Promise<Response>((ok) => (repondre = ok)))
      const r = sw.demander('https://exemple.fr/nouveau.json')
      await vi.advanceTimersByTimeAsync(10_000)
      repondre(new Response('enfin'))
      expect(await (await r)?.text()).toBe('enfin')
    })

    it('garde la réponse arrivée après le délai, pour la fois suivante', async () => {
      vi.useFakeTimers()
      let repondre: (r: Response) => void = () => undefined
      const sw = charger(() => new Promise<Response>((ok) => (repondre = ok)))
      sw.contenu.set('https://exemple.fr/a.js', new Response('vieux'))
      const r = sw.demander('https://exemple.fr/a.js')
      await vi.advanceTimersByTimeAsync(4000)
      expect(await (await r)?.text()).toBe('vieux')
      repondre(new Response('neuf'))
      await vi.advanceTimersByTimeAsync(0)
      expect(await sw.contenu.get('https://exemple.fr/a.js')?.text()).toBe('neuf')
    })
  })

  it('évince la tuile la moins récemment vue, pas la plus anciennement mise en cache', async () => {
    const sw = charger((url) => Promise.resolve(new Response(url)))
    const tuile = (i: number) => `https://tile.openstreetmap.org/14/${String(i)}/0.png`
    for (let i = 0; i < 600; i++) await sw.demander(tuile(i))
    // La première, revue : elle repasse en fin de file, sans jamais manquer.
    await sw.demander(tuile(0))
    expect(sw.caches.get('mousse-tuiles-v1')?.has(tuile(0))).toBe(true)
    await new Promise((fin) => setTimeout(fin, 0))
    await sw.demander(tuile(600))
    await new Promise((fin) => setTimeout(fin, 0))
    const restantes = [...(sw.caches.get('mousse-tuiles-v1')?.keys() ?? [])]
    expect(restantes).toHaveLength(600)
    expect(restantes).toContain(tuile(0))
    expect(restantes).not.toContain(tuile(1))
  })

  it('reprend d’une version précédente un fichier haché, sans le redemander au réseau (revue d’architecture S295)', async () => {
    const demandes: string[] = []
    const sw = charger((url) => {
      demandes.push(url)
      return Promise.resolve(new Response(`réseau ${url}`))
    })
    sw.caches.set(
      'mousse-app-ancienne',
      new Map([['https://exemple.fr/assets/Carte-DqKXCFIK.js', new Response('// carte gardée')]]),
    )
    await sw.installer(['./assets/Carte-DqKXCFIK.js', './assets/index-iA5VBH71.js', './index.html'])
    expect(demandes.toSorted()).toEqual(['https://exemple.fr/assets/index-iA5VBH71.js', 'https://exemple.fr/index.html'])
    expect(await sw.contenu.get('https://exemple.fr/assets/Carte-DqKXCFIK.js')?.text()).toBe('// carte gardée')
  })

  it('S559 : un fichier haché en cache est rendu sans réseau ni attente ; sans copie, il vient du réseau et reste', async () => {
    const demandes: string[] = []
    const sw = charger((url) => {
      demandes.push(url)
      return url.includes('/en-') ? new Promise<Response>(() => undefined) : Promise.resolve(new Response('// reçu'))
    })
    sw.contenu.set('https://exemple.fr/assets/en-CwHJy9en.js', new Response('// anglais'))
    // Le réseau est muet : seule une réponse sans lui peut finir ici.
    expect(await (await sw.demander('https://exemple.fr/assets/en-CwHJy9en.js'))?.text()).toBe('// anglais')
    expect(demandes).toEqual([])
    expect(await (await sw.demander('https://exemple.fr/assets/Carte-DqKXCFIK.js'))?.text()).toBe('// reçu')
    expect(await sw.contenu.get('https://exemple.fr/assets/Carte-DqKXCFIK.js')?.text()).toBe('// reçu')
  })

  it('relit toujours au serveur un fichier sans empreinte, même présent dans une version précédente', async () => {
    const demandes: string[] = []
    const sw = charger((url) => {
      demandes.push(url)
      return Promise.resolve(new Response('neuf'))
    })
    sw.caches.set('mousse-app-ancienne', new Map([['https://exemple.fr/index.html', new Response('ancien')]]))
    await sw.installer(['./index.html'])
    expect(demandes).toEqual(['https://exemple.fr/index.html'])
  })

  // S787 (#601) : hors ligne, la page et ses fichiers sont de la même version.
  describe.each(['https://exemple.fr/', 'https://exemple.fr/Brewery-map/'])('après une publication arrivée à moitié, portée %s', (portee) => {
    const ANCIEN = '<script src="./assets/index-ancien00.js"></script>'
    const NEUF = '<link rel="stylesheet" href="./assets/index-neuf0000.css"><script src="./assets/index-neuf0000.js"></script>'
    /** Le serveur porte la version neuve ; `coupe` : ce qui n'arrive pas. */
    const publier = async (coupe: (url: string) => boolean = () => false) => {
      const etat: { enLigne: boolean; version: string; coupe: (url: string) => boolean } = { enLigne: true, version: ANCIEN, coupe: () => false }
      const demandes: string[] = []
      const sw = charger((url) => {
        demandes.push(url)
        if (!etat.enLigne || etat.coupe(url)) return Promise.reject(new TypeError('coupé'))
        if (url.includes('/assets/')) return Promise.resolve(new Response(`// ${url}`))
        return Promise.resolve(new Response(/\/(index\.html)?(\?.*)?$/.test(url) ? etat.version : `serveur ${etat.version}`))
      }, { portee })
      await sw.installer(['./', './index.html', './theme-precoce.js', './communes/departements.json', './assets/index-ancien00.js'])
      etat.version = NEUF
      etat.coupe = coupe
      demandes.length = 0
      const ouvrir = async (chemin: string) => (await sw.demander(`${portee}${chemin}`, 'navigate'))?.text()
      return { sw, ouvrir, demandes, horsLigne: () => (etat.enLigne = false) }
    }
    const ADRESSES = ['', 'index.html', '?raccourci=favoris', '?dep=56', 'index.html?x=1']

    it.each(ADRESSES)('« %s » : la page neuve n’est pas gardée, l’ancienne s’ouvre hors ligne', async (chemin) => {
      const { sw, ouvrir, horsLigne } = await publier()
      const avant = [...sw.contenu.keys()]
      expect(await ouvrir(chemin)).toBe(NEUF)
      horsLigne()
      for (const c of ADRESSES) expect(await ouvrir(c)).toBe(ANCIEN)
      // Rien de plus que les fichiers hachés de la page neuve.
      expect([...sw.contenu.keys()].filter((u) => !avant.includes(u))).toEqual([`${portee}assets/index-neuf0000.css`, `${portee}assets/index-neuf0000.js`])
    })

    it('un script de la page neuve n’arrive pas : la version gardée s’ouvre, en ligne aussi', async () => {
      const { ouvrir } = await publier((url) => url.endsWith('neuf0000.js'))
      expect(await ouvrir('')).toBe(ANCIEN)
    })

    it('demandé en sous-ressource, un fichier du précache vient du réseau et n’est pas réécrit', async () => {
      const { sw, horsLigne } = await publier()
      const chemins = ['', 'index.html', 'index.html?x=1', 'theme-precoce.js', 'communes/departements.json']
      const avant = await Promise.all([...sw.contenu.values()].map((r) => r.clone().text()))
      const cles = [...sw.contenu.keys()]
      for (const c of chemins) expect(await (await sw.demander(`${portee}${c}`))?.text()).toContain(NEUF)
      horsLigne()
      expect([...sw.contenu.keys()]).toEqual(cles)
      expect(await Promise.all([...sw.contenu.values()].map((r) => r.clone().text()))).toEqual(avant)
    })

    it('une page déjà gardée ne redemande pas ses fichiers', async () => {
      const { ouvrir, demandes } = await publier()
      await ouvrir('')
      demandes.length = 0
      expect(await ouvrir('')).toBe(NEUF)
      expect(demandes).toEqual([portee])
    })

    it('une page statique, elle, se garde toujours', async () => {
      const { ouvrir, horsLigne } = await publier()
      const vue = await ouvrir('departements/69/')
      horsLigne()
      expect(await ouvrir('departements/69/')).toBe(vue)
    })
  })

  it('S787 : la page neuve arrivée après 4 s ne remplace pas la page gardée', async () => {
    vi.useFakeTimers()
    let repondre: (r: Response) => void = () => undefined
    const sw = charger((url) => (url.endsWith('.js') ? Promise.resolve(new Response('// neuf')) : new Promise<Response>((ok) => (repondre = ok))))
    sw.contenu.set('https://exemple.fr/index.html', new Response('ancien'))
    const r = sw.demander('https://exemple.fr/', 'navigate')
    await vi.advanceTimersByTimeAsync(4000)
    expect(await (await r)?.text()).toBe('ancien')
    repondre(new Response('<script src="./assets/index-neuf0000.js"></script>'))
    await vi.advanceTimersByTimeAsync(0)
    vi.useRealTimers()
    expect(await sw.contenu.get('https://exemple.fr/index.html')?.text()).toBe('ancien')
    expect([...sw.contenu.keys()]).toEqual(['https://exemple.fr/index.html', 'https://exemple.fr/assets/index-neuf0000.js'])
  })

  it('S787 : un cache où l’ancien service worker a écrit une page neuve est refait à l’installation, « /?… » n’est plus lu', async () => {
    let enLigne = true
    const sw = charger((url) => (enLigne ? Promise.resolve(new Response('juste')) : Promise.reject(new TypeError(url))))
    // Le même nom de cache : seul `sw.js` a changé entre les deux versions.
    for (const u of ['', 'index.html', '?raccourci=favoris']) sw.contenu.set(`https://exemple.fr/${u}`, new Response('page d’une autre version'))
    await sw.installer(['./', './index.html'])
    enLigne = false
    for (const u of ['', 'index.html', '?raccourci=favoris']) expect(await (await sw.demander(`https://exemple.fr/${u}`, 'navigate'))?.text()).toBe('juste')
  })

  // S411 : une page statique (`brasseries/<id>/`, `departements/<code>/`) n'a pas l'application
  // pour secours — servie à cette adresse, `index.html` resterait blanche.
  describe.each(['https://exemple.fr/', 'https://exemple.fr/Brewery-map/'])('navigation hors ligne, portée %s', (portee) => {
    const horsLigne = () => {
      const sw = charger(() => Promise.reject(new TypeError('hors ligne')), { portee })
      sw.contenu.set(`${portee}index.html`, new Response('application'))
      return sw
    }

    it('l’application, même avec un raccourci dans l’adresse, reçoit index.html du cache', async () => {
      const sw = horsLigne()
      expect(await (await sw.demander(`${portee}?raccourci=favoris`, 'navigate'))?.text()).toBe('application')
    })

    it.each([DOSSIER, DOSSIER_DES_BRASSERIES, DOSSIER_DES_DONNEES, DOSSIER_DE_LA_COUVERTURE, DOSSIER_DES_NOUVEAUTES].flatMap((d) => [`${d}/`, `${d}/69/`]).concat('nexistepas', 'nexistepas/', '404.html'))('%s, jamais visitée, ne reçoit pas l’application', async (chemin) => {
      const sw = horsLigne()
      await expect(sw.demander(`${portee}${chemin}`, 'navigate')).rejects.toThrow('hors ligne')
    })

    it('S648 : une adresse inconnue rend la 404 du réseau, pas l’application', async () => {
      const sw = charger(() => Promise.resolve(new Response('<404>', { status: 404 })), { portee })
      sw.contenu.set(`${portee}index.html`, new Response('application'))
      for (const chemin of ['nexistepas', 'nexistepas/', 'nexistepas/a/b', 'brasseries/nexistepas/']) {
        const r = await sw.demander(`${portee}${chemin}`, 'navigate')
        expect([r?.status, await r?.text()]).toEqual([404, '<404>'])
      }
      // La racine, elle, garde son secours.
      expect(await (await sw.demander(portee, 'navigate'))?.text()).toBe('application')
    })

    it('une page statique déjà visitée est rendue depuis le cache', async () => {
      const sw = horsLigne()
      sw.contenu.set(`${portee}brasseries/69-brignais-ninkasi-brignais/`, new Response('page vue'))
      expect(await (await sw.demander(`${portee}brasseries/69-brignais-ninkasi-brignais/`, 'navigate'))?.text()).toBe('page vue')
    })
  })
})

// S803 (#617) : les communes n'empêchent plus l'installation, et ne se redemandent que si elles changent.
describe('les communes, à part du précache tout ou rien', () => {
  const COMMUNES = 'https://exemple.fr/communes-france.json'
  const TEXTE = '[["Lyon","69",45.75,4.85]]'
  const LISTE = ['./index.html', './communes-france.json']
  const EMPREINTES = { './communes-france.json': sha256(TEXTE) }
  const avec = (communes: () => Promise<Response>) => {
    const demandes: string[] = []
    const sw = charger((url) => {
      demandes.push(url)
      return url === COMMUNES ? communes() : Promise.resolve(new Response('page'))
    })
    return { sw, demandes }
  }
  const garde = async (sw: ReturnType<typeof charger>) => sw.contenu.get(COMMUNES)?.clone().text()

  it('CA1 : en échec, la version s’installe sans elles ; un autre fichier en échec l’empêche toujours', async () => {
    const { sw } = avec(() => Promise.reject(new TypeError('coupé')))
    await sw.installer(LISTE, EMPREINTES)
    expect([...sw.contenu.keys()]).toEqual(['https://exemple.fr/index.html'])
    const casse = charger((url) => (url === COMMUNES ? Promise.resolve(new Response(TEXTE)) : Promise.reject(new TypeError('coupé'))))
    await expect(casse.installer(LISTE, EMPREINTES)).rejects.toThrow('coupé')
  })

  it('CA1 : sur un serveur muet, la version s’installe après 60 s, le reste déjà gardé', async () => {
    vi.useFakeTimers()
    const { sw, demandes } = avec(() => new Promise<Response>(() => undefined))
    let finie = false
    const installation = sw.installer(LISTE, EMPREINTES).then(() => (finie = true))
    await vi.advanceTimersByTimeAsync(59_000)
    expect(demandes).toContain(COMMUNES)
    expect(finie).toBe(false)
    await vi.advanceTimersByTimeAsync(1000)
    await installation
    vi.useRealTimers()
    expect([...sw.contenu.keys()]).toEqual(['https://exemple.fr/index.html'])
  })

  it('CA2 : une version d’avant les a, au même contenu : reprises sans réseau', async () => {
    const { sw, demandes } = avec(() => Promise.reject(new TypeError('coupé')))
    sw.contenu.clear()
    sw.caches.set('mousse-app-avant', new Map([[COMMUNES, new Response(TEXTE)]]))
    await sw.installer(LISTE, EMPREINTES)
    expect(demandes).toEqual(['https://exemple.fr/index.html'])
    expect(await sw.caches.get('mousse-app-__EMPREINTE__')?.get(COMMUNES)?.clone().text()).toBe(TEXTE)
  })

  it('CA2 : d’un autre contenu, elles se redemandent ; en échec, l’ancienne copie n’est pas gardée', async () => {
    const { sw, demandes } = avec(() => Promise.resolve(new Response(TEXTE)))
    sw.contenu.set(COMMUNES, new Response('anciennes'))
    await sw.installer(LISTE, EMPREINTES)
    expect(demandes).toContain(COMMUNES)
    expect(await garde(sw)).toBe(TEXTE)

    const coupe = avec(() => Promise.reject(new TypeError('coupé')))
    coupe.sw.contenu.set(COMMUNES, new Response('anciennes'))
    await coupe.sw.installer(LISTE, EMPREINTES)
    expect(await garde(coupe.sw)).toBeUndefined()
  })

  it('S808 (#642) : la neuve n’arrive pas, l’ancienne sert, survit à une autre version, puis cède la place', async () => {
    let communes = () => Promise.reject<Response>(new TypeError('coupé'))
    const { sw } = avec(() => communes())
    sw.caches.set('mousse-app-avant', new Map([[COMMUNES, new Response('anciennes')]]))
    await sw.installer(LISTE, EMPREINTES)
    sw.caches.delete('mousse-app-avant')
    // Pas à son adresse : la page lirait « Prête » (`horsLigne.ts`).
    expect(await garde(sw)).toBeUndefined()
    expect(await (await sw.demander(COMMUNES))?.text()).toBe('anciennes')
    // Une version de plus, toujours sans la neuve.
    await sw.installer(LISTE, EMPREINTES)
    expect(await (await sw.demander(COMMUNES))?.text()).toBe('anciennes')
    communes = () => Promise.resolve(new Response(TEXTE))
    expect(await (await sw.demander(COMMUNES))?.text()).toBe(TEXTE)
    expect([...sw.contenu.keys()]).toEqual(['https://exemple.fr/index.html', COMMUNES])
  })

  it('CA3 : absentes, elles se gardent à la première demande qui aboutit, et ne se réécrivent plus', async () => {
    let communes = () => Promise.reject<Response>(new TypeError('coupé'))
    const { sw } = avec(() => communes())
    await sw.installer(LISTE, EMPREINTES)
    // Celles d'une autre version, ou un portail captif : rendues, pas gardées.
    communes = () => Promise.resolve(new Response('autre chose'))
    expect(await (await sw.demander(COMMUNES))?.text()).toBe('autre chose')
    expect(await garde(sw)).toBeUndefined()
    communes = () => Promise.resolve(new Response(TEXTE))
    expect(await (await sw.demander(COMMUNES))?.text()).toBe(TEXTE)
    expect(await garde(sw)).toBe(TEXTE)
    communes = () => Promise.resolve(new Response('autre chose'))
    await sw.demander(COMMUNES)
    expect(await garde(sw)).toBe(TEXTE)
  })
})

// S803 (#617) : l'âge d'une tuile est celui que son serveur a écrit.
describe('une tuile gardée', () => {
  const TUILE = 'https://tile.openstreetmap.org/12/2100/1470.png'
  const tuile = (corps: string, expires?: string) => new Response(corps, { headers: expires === undefined ? {} : { Expires: expires } })
  const dans = (ms: number) => new Date(Date.now() + ms).toUTCString()
  const HEURE = 3_600_000
  const avec = (gardee: Response, reseau: () => Promise<Response>) => {
    const demandes: string[] = []
    const sw = charger((url) => {
      demandes.push(url)
      return reseau()
    })
    const tuiles = new Map([[TUILE, gardee]])
    sw.caches.set('mousse-tuiles-v1', tuiles)
    return { demandes, tuiles, voir: async () => {
      const vue = await (await sw.demander(TUILE))?.text()
      await sw.finir()
      return vue
    } }
  }

  it('CA4 : périmée, elle est rendue aussitôt, puis remplacée', async () => {
    const { voir, demandes } = avec(tuile('vieille', dans(-HEURE)), () => Promise.resolve(tuile('neuve', dans(HEURE))))
    expect(await voir()).toBe('vieille')
    expect(demandes).toEqual([TUILE])
    expect(await voir()).toBe('neuve')
    // Et la neuve ne se redemande pas.
    expect(demandes).toEqual([TUILE])
  })

  it.each([['pas périmée', dans(HEURE)], ['sans date', undefined], ['de date illisible', 'bientôt']])('CA4 : %s, aucune requête', async (_, expires) => {
    const { voir, demandes } = avec(tuile('gardée', expires), () => Promise.resolve(tuile('neuve')))
    expect(await voir()).toBe('gardée')
    expect(demandes).toEqual([])
  })

  it.each([
    ['sans réseau', () => Promise.reject<Response>(new TypeError('hors ligne'))],
    ['si le serveur refuse', () => Promise.resolve(new Response('bloqué', { status: 403 }))],
  ])('CA5 : périmée, %s, elle reste gardée et servie', async (_, reseau) => {
    const { voir, demandes, tuiles } = avec(tuile('vieille', dans(-HEURE)), reseau)
    expect(await voir()).toBe('vieille')
    expect(demandes).toHaveLength(1)
    expect(await voir()).toBe('vieille')
    expect(tuiles.size).toBe(1)
  })
})

// S803 (#617) : plus d'erreur du navigateur pour une page statique jamais gardée.
describe.each(['https://exemple.fr/', 'https://exemple.fr/Brewery-map/'])('CA6 : la page de repli, portée %s', (portee) => {
  const REPLI = '<link href="./pages.css"><a href="./">Ouvrir</a><a href="">Réessayer</a>'

  it('sans réseau, elle remplace une page jamais vue, ses liens ramenés à la racine ; une page vue passe devant', async () => {
    const sw = charger(() => Promise.reject(new TypeError('hors ligne')), { portee })
    sw.contenu.set(`${portee}hors-ligne.html`, new Response(REPLI))
    sw.contenu.set(`${portee}departements/69/`, new Response('<rhône>'))
    for (const chemin of ['departements/', 'nouveautes/', 'brasseries/69-x/']) {
      const r = await sw.demander(`${portee}${chemin}`, 'navigate')
      expect([r?.status, r?.headers.get('Content-Type')]).toEqual([503, 'text/html; charset=utf-8'])
      expect(await r?.text()).toBe(`<link href="${portee}pages.css"><a href="${portee}">Ouvrir</a><a href="">Réessayer</a>`)
    }
    expect(await (await sw.demander(`${portee}departements/69/`, 'navigate'))?.text()).toBe('<rhône>')
    // Un fichier demandé par une page, lui, échoue : le repli n'est pas une image.
    await expect(sw.demander(`${portee}og.jpg`)).rejects.toThrow('hors ligne')
  })

  it('la 404 du serveur passe telle quelle', async () => {
    const sw = charger(() => Promise.resolve(new Response('<404>', { status: 404 })), { portee })
    sw.contenu.set(`${portee}hors-ligne.html`, new Response(REPLI))
    expect((await sw.demander(`${portee}nexistepas/`, 'navigate'))?.status).toBe(404)
  })
})
