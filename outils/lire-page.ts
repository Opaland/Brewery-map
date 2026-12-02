import { cookiesRendus, reponseVerificationAge } from '../src/core/verification-age'
import { fetchCompte } from './requetes'

/** L'en-tête de `controler` (S195) : il ne change pas pour passer une vérification de l'âge (S386). */
export const EN_TETE_CONTROLER = 'Mozilla/5.0 (MousseDePoche-curation)'

export interface PageLue {
  status: number
  ok: boolean
  texte: string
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
  const envoi = await lire(r.url !== '' ? r.url : url, {
    method: 'POST',
    redirect: 'manual',
    headers: { ...entetes, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: reponse.toString(),
  })
  const cookie = cookiesRendus(envoi.headers.getSetCookie())
  const relue = await lire(url, { redirect: 'follow', headers: cookie === '' ? entetes : { ...entetes, Cookie: cookie } })
  return relue.ok ? { status: relue.status, ok: true, texte: await relue.text() } : { status: relue.status, ok: false, texte: '' }
}

/**
 * `lirePageAvec`, comptée par hôte (`outils/requetes.ts`). Les sources d'une
 * proposition se lisaient sans en-tête (S263) : `{}` garde ce comportement.
 */
export function lirePage(url: string, entetes?: Record<string, string>): Promise<PageLue> {
  return lirePageAvec(fetchCompte, url, entetes)
}
