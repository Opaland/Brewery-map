/** S570 — lire le téléphone d'une brasserie sur son propre site, sans agent. Règles pures ; l'outil est `outils/contacts-du-site.ts`. */
import { extraitSurLaPage, numeroSurLaPage } from '../src/core/curation'
import { texteLisible } from './recontrole-regles'

export interface PageDuSite {
  url: string
  html: string
}

const NUMERO = /(?<![\d+])(?:(?:\+\s?|00)33[\s.]?(?:\(0\)[\s.]?)?0?|0)([1-9])((?:[\s.\-\u2013\u00a0]{0,2}\d{2}){4})(?!\d)/g

/** Dix chiffres groupés de n'importe quelle façon (« 04 78 123 456 ») : ils ne se proposent pas, mais empêchent de croire l'autre numéro seul (revue adverse). */
const NUMERO_LIBRE = /(?<![\d+])0[1-9](?:[\s.\-\u2013\u00a0]{0,2}\d){8}(?!\d)/g

/** Un numéro de modèle (« 01 23 45 67 89 », « 06 00 00 00 00 »), ou surtaxé : jamais proposé. */
function impropre(tel: string): boolean {
  const c = tel.replace(/\D/g, '')
  return c === '0123456789' || /^0[1-9](\d)\1{7}$/.test(c) || /^08[1-9]/.test(c)
}

/** « +33 (0)6 12… », « 06.12… » : les dix chiffres, groupés comme sur les fiches. */
export function numerosDans(texte: string): string[] {
  const vus = new Set<string>()
  for (const [, premier = '', reste = ''] of texte.matchAll(NUMERO)) vus.add(`0${premier}${reste.replace(/\D/g, '')}`.replace(/(..)(?=.)/g, '$1 '))
  return [...vus]
}

/**
 * Les pages du même site où un numéro se trouve d'ordinaire : deux au plus,
 * pour rester sobre. Même hôte (« www. » ou non), et jamais un fichier.
 */
export function pagesDeContact(page: PageDuSite): string[] {
  const hote = (u: URL) => u.hostname.replace(/^www\./, '')
  const vues = new Set<string>()
  for (const [, lien = ''] of page.html.matchAll(/href=["']([^"'#]+)["']/gi)) {
    if (!/contact|horaire|acces|infos?-|visite|nous-trouver/i.test(lien) || /wp-content|\.(?:css|js|png|jpe?g|webp|svg|pdf)(?:\?|$)/i.test(lien)) continue
    try {
      const u = new URL(lien.replace(/&amp;/g, '&'), page.url)
      if (/^https?:$/.test(u.protocol) && hote(u) === hote(new URL(page.url)) && u.href !== page.url) vues.add(u.href)
    } catch {
      // Un lien illisible n'est pas une page.
    }
    if (vues.size === 2) break
  }
  return [...vues]
}

export type Trouve = { tel: string; page: PageDuSite; extrait: string } | { raison: string }

/**
 * Le numéro que le site donne, s'il n'en donne qu'un. Deux numéros, on ne
 * choisit pas : l'un peut être celui de l'imprimeur ou d'un second bar. Un
 * numéro présent dans un lien `tel:` sans être écrit nulle part est un reste
 * de modèle (« 01 00 20 03 40 », vu le 27/12), pas un numéro publié.
 */
export function telephoneDuSite(pages: readonly PageDuSite[]): Trouve {
  const ou = new Map<string, { page: PageDuSite; extrait: string }>()
  for (const { url, html } of pages) {
    // Un numéro mis en commentaire n'est pas publié (revue adverse).
    const page = { url, html: html.replace(/<!--[\s\S]*?-->/g, ' ') }
    const texte = texteLisible(page.html)
    for (const tel of numerosDans(texte)) if (!ou.has(tel)) ou.set(tel, { page, extrait: autour(texte, tel) })
    for (const [, valeur = ''] of page.html.matchAll(/"telephone"\s*:\s*"([^"]+)"/g)) {
      for (const tel of numerosDans(valeur)) if (!ou.has(tel)) ou.set(tel, { page, extrait: `"telephone": "${valeur}"` })
    }
    for (const [, valeur = ''] of page.html.matchAll(/href=["']tel:([^"']+)["']/gi)) {
      for (const tel of numerosDans(valeur.replace(/%20/g, ' '))) if (!ou.has(tel)) ou.set(tel, { page, extrait: '' })
    }
  }
  const libres = new Set(pages.flatMap((p) => [...texteLisible(p.html.replace(/<!--[\s\S]*?-->/g, ' ')).matchAll(NUMERO_LIBRE)].map((m) => m[0].replace(/\D/g, ''))))
  for (const tel of ou.keys()) libres.delete(tel.replace(/\D/g, ''))
  const seul = [...ou].at(0)
  if (seul === undefined) return { raison: 'aucun numéro' }
  if (ou.size + libres.size > 1) return { raison: `${String(ou.size + libres.size)} numéros : ${[...ou.keys(), ...libres].join(', ')}` }
  if (impropre(seul[0])) return { raison: `${seul[0]} : numéro de modèle ou surtaxé` }
  if (seul[1].extrait === '') return { raison: `${seul[0]} : dans un lien, écrit nulle part` }
  // `controler` relira la page brute : ce qu'il n'y verrait pas ne se propose pas,
  // et un entourage qu'il lit autrement (texte d'une image, espace de mise en page) se réduit au numéro écrit.
  const { page, extrait } = seul[1]
  const brute = page.html.replace(/<[^>]*>/g, ' ')
  if (!numeroSurLaPage(seul[0], brute)) return { raison: `${seul[0]} : écrit d'une façon que controler ne relit pas` }
  const ecrit = [...extrait.matchAll(NUMERO)].map((m) => m[0]).find((e) => extraitSurLaPage(e, brute)) ?? seul[0]
  return { tel: seul[0], page, extrait: extraitSurLaPage(extrait, brute) ? extrait : ecrit }
}

/** Une soixantaine de caractères avant, trente après : de quoi juger à qui est le numéro. */
function autour(texte: string, tel: string): string {
  for (const m of texte.matchAll(NUMERO)) {
    if (numerosDans(m[0])[0] === tel) return texte.slice(Math.max(0, m.index - 60), m.index + m[0].length + 30).replace(/\s+/g, ' ').trim()
  }
  return tel
}
