/**
 * S550 — les règles du recontrôle des sources, sans réseau
 * (`outils/recontrole.ts` les applique). Une source morte ne change rien dans
 * `data/` : elle désigne une fiche à relire.
 */
import { identifiantDAdresse } from '../src/core/adresse-de-page'
import type { PageLue } from './lire-page'

export type Verdict = 'lue' | 'sans-le-nom' | 'introuvable' | 'refusee' | 'en-panne' | 'injoignable' | 'autre'

/** Une source et ce que sa lecture a rendu ; `null` : erreur de réseau (DNS, délai, TLS). */
export interface Relecture {
  src: string
  page: Pick<PageLue, 'status' | 'ok' | 'texte' | 'raison'> | null
}

export interface FicheRelue {
  n: string
  c: string
  d: string
  src?: string
  verifieLe?: string
  fermee?: unknown
  contact?: { source: string; verifieLe: string }
  horaires?: readonly { source: string; verifieLe: string }[]
}

/**
 * Les mots qu'un nom partage avec toutes les autres brasseries : ils ne
 * prouvent pas qu'une page parle de celle-ci.
 */
const MOTS_COMMUNS = new Set([
  'brasserie', 'brasseries', 'brasseur', 'brasseurs', 'brasseuse', 'brasseuses', 'microbrasserie', 'micro', 'biere', 'bieres',
  'artisanale', 'artisanales', 'artisanal', 'brewery', 'brewing', 'brew', 'beer', 'company', 'pub', 'bar', 'ferme',
  'les', 'des', 'the', 'aux', 'sur', 'sous', 'saint', 'sainte',
])

/**
 * Les mots propres d'un nom : au moins trois lettres, hors mots communs.
 * Seuil de présentation (§2) : deux lettres gardaient « la », « du », « de » ;
 * exiger tous les mots accusait une page qui abrège le nom.
 */
export function motsPropres(nom: string): string[] {
  return identifiantDAdresse(nom)
    .split('-')
    .filter((m) => m.length >= 3 && !MOTS_COMMUNS.has(m))
}

/** Le texte lisible d'une page : sans scripts ni styles, les textes de remplacement gardés, les entités décodées. */
export function texteLisible(html: string): string {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*\b(?:alt|title|content)\s*=\s*"([^"]*)"[^>]*>/gi, ' $1 ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (entite, code: string) => {
      const n = code.startsWith('x') || code.startsWith('X') ? parseInt(code.slice(1), 16) : Number(code)
      // Hors d'Unicode, `fromCodePoint` lève : une page ne doit pas faire perdre le relevé (revue adverse S550).
      return n <= 0x10ffff ? String.fromCodePoint(n) : entite
    })
    .replace(/&([a-z])(?:acute|grave|circ|uml|cedil|tilde|ring);/gi, '$1')
    .replace(/&[a-z]+;/gi, ' ')
}

/** Un mot plus court ne se cherche qu'entier : « roi » se lisait dans « droits », « hop » dans « e-shop » (revue adverse S550). */
const LONGUEUR_COLLEE = 6

/**
 * La page porte-t-elle au moins un mot propre du nom ? Comparé sans accents
 * ni casse. Un mot d'au moins `LONGUEUR_COLLEE` lettres se cherche aussi
 * collé à ses voisins (« lasinguliere7 » nomme La Singulière). L'heuristique
 * se trompe dans les deux sens : un nom écrit en image passe pour absent, un
 * mot propre courant (« Le Moulin ») passe pour présent. Un nom sans mot
 * propre ne se juge pas : `true`.
 */
export function nommeLaBrasserie(nom: string, html: string): boolean {
  const mots = motsPropres(nom)
  if (mots.length === 0) return true
  const texte = identifiantDAdresse(texteLisible(html))
  const entiers = new Set(texte.split('-'))
  const colle = texte.replace(/-/g, '')
  // Le nom, sans ses mots communs, collé : « KissWing » nomme Kiss'Wing, dont aucun mot n'est assez long seul.
  const nomColle = identifiantDAdresse(nom)
    .split('-')
    .filter((m) => !MOTS_COMMUNS.has(m))
    .join('')
  // Et le nom entier : « BeerBerry » nomme Beer'Berry, dont « beer » est un mot commun.
  const nomEntier = identifiantDAdresse(nom).replace(/-/g, '')
  return [...mots, nomColle, nomEntier].some((m) => entiers.has(m) || (m.length >= LONGUEUR_COLLEE && colle.includes(m)))
}

/** Un fichier PDF lu comme du texte ne montre pas ses mots : il ne se juge pas. */
const estUnPdf = (texte: string): boolean => texte.startsWith('%PDF')

export function verdictDe(nom: string, page: Relecture['page']): Verdict {
  if (page === null) return 'injoignable'
  // 202 et consorts : servie, mais pas la page (souvent un barrage aux robots) ; ni lue ni accusée.
  if (page.ok && page.status !== 200) return 'autre'
  if (page.ok) return estUnPdf(page.texte) || nommeLaBrasserie(nom, page.texte) ? 'lue' : 'sans-le-nom'
  if (page.status === 404 || page.status === 410) return 'introuvable'
  if (page.status === 401 || page.status === 403 || page.status === 429 || page.raison !== undefined) return 'refusee'
  if (page.status >= 500) return 'en-panne'
  return 'autre'
}

/** Une fiche sans source porte `src: ''` dans `data/`. */
const enActivite = (f: FicheRelue): f is FicheRelue & { src: string } => f.src !== undefined && f.src !== '' && f.fermee === undefined

/** Les sources à relire, chacune une fois, dans l'ordre du fichier. */
export function aRelire(fiches: readonly FicheRelue[]): string[] {
  return [...new Set(fiches.filter(enActivite).map((f) => f.src))]
}

/** L'hôte d'une source, « www. » retiré : `www.x.fr` et `x.fr` sont le même serveur, lu une requête à la fois. */
export function hoteDe(src: string): string {
  return new URL(src).hostname.replace(/^www\./, '')
}

const jour = (iso: string | undefined): string => (iso === undefined ? '' : iso.split('-').reverse().join('/'))

const RUBRIQUES: readonly [Verdict | 'non-relue', string][] = [
  ['introuvable', 'Introuvable (404, 410)'],
  ['injoignable', 'Injoignable (le site ne répond pas)'],
  ['sans-le-nom', 'Lue, mais ne nomme plus la brasserie'],
  ['en-panne', 'En panne (5xx)'],
  ['refusee', 'Refusée à l’outil (401, 403, 429, vérification de l’âge)'],
  ['autre', 'Autre réponse'],
  ['non-relue', 'Non relue'],
]

/** Le verdict de chaque fiche en activité qui a une source ; « non-relue » quand sa source manque aux relectures. */
export function verdicts(fiches: readonly FicheRelue[], relectures: readonly Relecture[]) {
  const parSource = new Map(relectures.map((r) => [r.src, r.page]))
  return fiches.filter(enActivite).map((f) => {
    const page = parSource.get(f.src)
    return { f, page, verdict: page === undefined ? ('non-relue' as const) : verdictDe(f.n, page) }
  })
}

/** Le rapport `curation/RECONTROLE.md` : les fiches dont la source n'a pas été relue sans écart. */
export function rapport(fiches: readonly FicheRelue[], relectures: readonly Relecture[], date: string): string {
  const classees = verdicts(fiches, relectures)
  const nonJugees = classees.filter((c) => c.verdict === 'lue' && (motsPropres(c.f.n).length === 0 || (c.page?.texte.startsWith('%PDF') ?? false))).length
  const lignes = [
    '# Les sources relues',
    '',
    'Écrit par `npx tsx outils/recontrole.ts --ecrire` (S550) : chaque source déjà notée dans `data/` est relue une fois, sans agent ni recherche.',
    'Ce rapport ne change aucune fiche : il dit lesquelles relire en premier (skill `lot-de-curation`).',
    'Une source « refusée » ou « en panne » un jour peut répondre le lendemain. « Ne nomme plus la brasserie » cherche un mot propre du nom dans le texte de la page : il se trompe quand le nom n’est écrit qu’en image ou par script, et laisse passer un nom fait de mots courants.',
    '',
    `Relu le ${jour(date)} : ${String(aRelire(fiches).length)} sources relues pour ${String(classees.length)} fiches ; ${String(classees.filter((c) => c.verdict === 'lue').length)} fiches dont la source se lit et nomme la brasserie${nonJugees === 0 ? '' : ` (dont ${String(nonJugees)} non jugées : nom sans mot propre, ou fichier PDF)`}.`,
  ]
  for (const [verdict, titre] of RUBRIQUES) {
    const groupe = classees.filter((c) => c.verdict === verdict).sort((a, b) => a.f.d.localeCompare(b.f.d) || a.f.n.localeCompare(b.f.n, 'fr'))
    if (groupe.length === 0) continue
    lignes.push('', `## ${titre} : ${String(groupe.length)}`, '', '| Fiche | Commune | Source | Réponse | Vérifiée le |', '|---|---|---|---|---|')
    for (const { f, page } of groupe) {
      const reponse = page === undefined ? '' : page === null ? 'aucune' : String(page.status)
      lignes.push(`| ${[f.n, `${f.c} (${f.d})`, f.src, reponse, jour(f.verifieLe)].map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`)
    }
  }
  return `${lignes.join('\n')}\n`
}

/**
 * S804 — les pages des horaires et du contact, quand ce ne sont pas celle de
 * `src` (#620) : quatre fiches de l'Ariège gardaient des horaires dont la page
 * ne répondait plus, sans que rien ne le dise. Une ligne par fiche et par page.
 */
export function pagesDesBlocs(fiches: readonly FicheRelue[]): { f: FicheRelue; src: string; porte: string; verifieLe: string }[] {
  return fiches
    .filter((f) => f.fermee === undefined)
    .flatMap((f) => {
      const blocs = [...(f.horaires ?? []).map((b) => ({ ...b, nom: 'horaires' })), ...(f.contact === undefined ? [] : [{ ...f.contact, nom: 'contact' }])].filter((b) => b.source !== f.src)
      return [...new Set(blocs.map((b) => b.source))].map((src) => {
        const siens = blocs.filter((b) => b.source === src)
        return { f, src, porte: [...new Set(siens.map((b) => b.nom))].join(', '), verifieLe: siens.map((b) => b.verifieLe).sort()[0] ?? '' }
      })
    })
}

export function verdictsDesBlocs(fiches: readonly FicheRelue[], relectures: readonly Relecture[]) {
  const parSource = new Map(relectures.map((r) => [r.src, r.page]))
  return pagesDesBlocs(fiches).map((p) => {
    const page = parSource.get(p.src)
    return { ...p, page, verdict: page === undefined ? ('non-relue' as const) : verdictDe(p.f.n, page) }
  })
}

/** La suite du rapport : ces pages, par verdict, comme les sources des fiches. */
export function rapportDesBlocs(fiches: readonly FicheRelue[], relectures: readonly Relecture[]): string {
  const classees = verdictsDesBlocs(fiches, relectures)
  const lignes = [
    '',
    '# Les pages des horaires et du contact',
    '',
    `Celles qui ne sont pas déjà la source de leur fiche (S804) : ${String(new Set(classees.map((c) => c.src)).size)} pages pour ${String(new Set(classees.map((c) => c.f.n)).size)} fiches ; ${String(classees.filter((c) => c.verdict === 'lue').length)} lignes sur ${String(classees.length)} se lisent et nomment la brasserie.`,
  ]
  for (const [verdict, titre] of RUBRIQUES) {
    const groupe = classees.filter((c) => c.verdict === verdict).sort((a, b) => a.f.d.localeCompare(b.f.d) || a.f.n.localeCompare(b.f.n, 'fr'))
    if (groupe.length === 0) continue
    lignes.push('', `## ${titre} : ${String(groupe.length)}`, '', '| Fiche | Commune | Ce que la page porte | Page | Réponse | Lue le |', '|---|---|---|---|---|---|')
    for (const { f, src, porte, page, verifieLe } of groupe) {
      const reponse = page === undefined ? '' : page === null ? 'aucune' : String(page.status)
      lignes.push(`| ${[f.n, `${f.c} (${f.d})`, porte, src, reponse, jour(verifieLe)].map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`)
    }
  }
  return `${lignes.join('\n')}\n`
}
