import { cookiesRendus, reponseVerificationAge } from './verification-age'
import { fetchCompte } from './requetes'

/** L'en-tête de `controler` (S195) : il ne change pas pour passer une vérification de l'âge (S386). */
export const EN_TETE_CONTROLER = 'Mozilla/5.0 (MousseDePoche-curation)'

export interface PageLue {
  status: number
  ok: boolean
  texte: string
  /** Pourquoi une page servie n'a pas été lue (S386, revue adverse). */
  raison?: string
}

type Lecteur = (url: string | URL, init?: RequestInit) => Promise<Response>

/**
 * Lit une page pour `controler`. Si elle est une vérification de l'âge
 * (« Age Gate »), répond « +18 » comme une personne majeure, puis la relit
 * avec les cookies rendus (S386, décision de Cédric du 02/12). Un statut non
 * 2xx est rendu tel quel : un refus (403, 429…) ne se contourne pas.
 */
export async function lirePageAvec(
  lire: Lecteur,
  url: string,
  entetes: Record<string, string> = { 'User-Agent': EN_TETE_CONTROLER },
): Promise<PageLue> {
  const r = await lire(url, { redirect: 'follow', headers: entetes })
  if (!r.ok) return { status: r.status, ok: false, texte: '' }
  const texte = await r.text()
  const reponse = reponseVerificationAge(texte)
  if (reponse === null) return { status: r.status, ok: true, texte }
  const arrivee = r.url !== '' ? r.url : url
  // Un cookie ne suit pas une redirection vers un autre hôte, et
  // biere-leman.com mène à www.biere-leman.com : la même page se relit à son
  // adresse d'arrivée (S620). Une vérification servie à une autre adresse ne
  // remplace pas la page demandée.
  const adresse = new URL(arrivee).pathname === new URL(url).pathname ? arrivee : url
  const envoi = await lire(arrivee, {
    method: 'POST',
    redirect: 'manual',
    headers: { ...entetes, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: reponse.toString(),
  })
  // Un refus de la réponse (403, 429…) ne se contourne pas non plus (revue adverse S386).
  if (envoi.status >= 400) return { status: envoi.status, ok: false, texte: '', raison: 'réponse à la vérification de l’âge refusée' }
  const cookie = cookiesRendus(envoi.headers.getSetCookie())
  const relue = await lire(adresse, { redirect: 'follow', headers: cookie === '' ? entetes : { ...entetes, Cookie: cookie } })
  if (!relue.ok) return { status: relue.status, ok: false, texte: '' }
  const relu = await relue.text()
  // Toujours la vérification : une porte fermée, pas une page qui a changé (revue adverse S386).
  if (reponseVerificationAge(relu) !== null) return { status: relue.status, ok: false, texte: '', raison: 'vérification de l’âge non passée' }
  return { status: relue.status, ok: true, texte: relu }
}

/**
 * `lirePageAvec`, comptée par hôte (`outils/requetes.ts`). Les sources d'une
 * proposition se lisaient sans en-tête (S263) : `{}` garde ce comportement.
 */
export function lirePage(url: string, entetes?: Record<string, string>): Promise<PageLue> {
  return lirePageAvec(fetchCompte, url, entetes)
}

/** Sites lus en même temps par `lirePagesDe` ; un seul fil par site. */
const SITES_EN_PARALLELE = 12

/**
 * Lit d'avance les pages d'un lot (S570) : une fois chacune, l'une après
 * l'autre sur un même site, plusieurs sites à la fois. Un lot de 119 lignes
 * dépassait deux minutes, page par page. Rend de quoi redemander chaque
 * page ; un échec se redit là où la page est demandée.
 */
export function lirePagesDe(
  urls: readonly string[],
  lire: (url: string) => Promise<PageLue>,
): (url: string) => Promise<PageLue> {
  const parSite = new Map<string, string[]>()
  for (const url of new Set(urls)) {
    const site = new URL(url).hostname.replace(/^www\./, '')
    parSite.set(site, [...(parSite.get(site) ?? []), url])
  }
  const attentes = new Map(
    [...new Set(urls)].map((url) => {
      let resolve: (p: PageLue) => void = () => undefined
      let reject: (e: unknown) => void = () => undefined
      const promise = new Promise<PageLue>((ok, ko) => {
        resolve = ok
        reject = ko
      })
      return [url, { promise, resolve, reject }] as const
    }),
  )
  // Un échec que personne n'a encore demandé n'arrête pas l'outil.
  for (const a of attentes.values()) a.promise.catch(() => undefined)
  const file = [...parSite.values()]
  for (let k = 0; k < SITES_EN_PARALLELE; k++) {
    void (async () => {
      for (let site = file.shift(); site !== undefined; site = file.shift()) {
        for (const url of site) await lire(url).then(attentes.get(url)?.resolve, attentes.get(url)?.reject)
      }
    })()
  }
  return (url) => attentes.get(url)?.promise ?? lire(url)
}
