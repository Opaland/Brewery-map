/**
 * S403 (#328), partie 1 — La catégorie des fiches « À confirmer », proposée
 * par Claude après lecture de leur site.
 *
 * Sans effet de bord : ce module choisit les fiches à relire et dit ce qui
 * interdit une catégorie proposée. L'appel à Claude, avec l'outil serveur
 * `web_fetch`, est dans `outils/relecture-ia-redaction.ts` ; la seconde
 * lecture de chaque page, hors de l'appel, dans `controler`
 * (`outils/curation.ts`), qui appelle `defautsSurLaPage` pour les lots de
 * relecture.
 */
import { z } from './zod'
import { extraitSurLaPage, lireLot, lotSchema, texteComparable, type Proposition } from './curation'
import { estLienWeb } from './lien'
import type { Brasserie } from './schema'

/**
 * Fiches relues par lancement. Seuil de présentation du travail (§2), pas de
 * ce qui est calculé : chaque fiche coûte au plus deux pages d'environ
 * 6 000 jetons, soit de l'ordre de 0,05 à 0,10 $ ; 8 fiches tiennent sous le
 * plafond d'un lancement (1 $, `outils/claude.ts`). Pistes écartées : toutes
 * les « À confirmer » d'un coup (le plafond couperait au milieu) ; une seule
 * (un lancement par mois ne rattraperait jamais les 353).
 */
export const PAR_LANCEMENT = 8

/** Bornes de l'extrait cité : assez long pour dire quelque chose, assez court pour se relire. */
export const EXTRAIT_MIN = 15
export const EXTRAIT_MAX = 300

/**
 * Catégories qu'une relecture peut proposer. Ni « À confirmer », ni « Pas de
 * vente » (3) : une absence ne se prouve pas par un extrait, elle reste une
 * décision lue par un humain (revue de la persona Cédric, S403).
 */
export const CATEGORIES_PROPOSABLES = [1, 2, 4] as const
export type CategorieProposable = (typeof CATEGORIES_PROPOSABLES)[number]
const HORS_CATEGORIES = 'catégorie hors de 1, 2 et 4'

export type FicheARelire = Pick<Brasserie, 'n' | 'c' | 'cat' | 'note' | 'src' | 'contact' | 'fermee' | 'verifieLe'>

/** Les liens web d'une fiche, où sa catégorie peut se relire : `src`, puis ceux du contact. */
export function liensDeLaFiche(b: Pick<Brasserie, 'src' | 'contact'>): string[] {
  return [...new Set([b.src, b.contact?.source, b.contact?.site].filter((u): u is string => typeof u === 'string' && estLienWeb(u)))]
}

/** L'hôte d'une adresse, sans « www. » ni majuscules ; `null` si elle n'est pas web. */
export function hoteDe(url: string): string | null {
  if (!estLienWeb(url)) return null
  return new URL(url).hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '')
}

/** Les hôtes que Claude peut lire pour une fiche (`allowed_domains` de `web_fetch`). */
export function hotesDeLaFiche(b: Pick<Brasserie, 'src' | 'contact'>): string[] {
  return [...new Set(liensDeLaFiche(b).map(hoteDe).filter((h): h is string => h !== null))]
}

/** La raison d'un appel qui n'a rien lu : plafond, panne. Ce n'est pas un refus. */
export const APPEL_INTERROMPU = 'appel interrompu'

/**
 * Les refus qu'on retient d'une liste : ceux où Claude a répondu, page lue ou
 * non (un site qui refuse la lecture la refusera encore). Seul un appel qui
 * n'a pas abouti est oublié.
 */
export const refusRetenus = <R extends { raison: string }>(refus: readonly R[]): R[] => refus.filter((r) => !r.raison.startsWith(APPEL_INTERROMPU))

/** Le dernier refus de chaque fiche, d'après les fichiers de relecture datés. */
export function datesDeRefus(passages: readonly { date: string; refus: readonly { n: string; raison: string }[] }[]): Map<string, string> {
  const dates = new Map<string, string>()
  for (const p of passages)
    for (const r of refusRetenus(p.refus)) if (p.date > (dates.get(r.n) ?? '')) dates.set(r.n, p.date)
  return dates
}

/**
 * Jamais refusées d'abord, puis la plus anciennement refusée ; à égalité,
 * jamais vérifiées puis les plus anciennement vérifiées, puis le nom. Aucun
 * délai après lequel un refus s'oublie : ce serait un seuil (§2).
 */
export const ordreDeRelecture =
  (refus: ReadonlyMap<string, string>) =>
  (a: { n: string; verifieLe?: string | undefined }, b: { n: string; verifieLe?: string | undefined }): number =>
    (refus.get(a.n) ?? '').localeCompare(refus.get(b.n) ?? '') || (a.verifieLe ?? '').localeCompare(b.verifieLe ?? '') || a.n.localeCompare(b.n)

/**
 * Les fiches à relire : « À confirmer », ouvertes, avec un lien web ; jamais
 * vérifiées d'abord, puis les plus anciennement vérifiées ; au plus `max`.
 * Une fiche déjà refusée passe après toutes les autres (S451, #425).
 */
export function fichesARelire<F extends FicheARelire>(fiches: readonly F[], max = PAR_LANCEMENT, refus: ReadonlyMap<string, string> = new Map()): F[] {
  return fiches
    .filter((b) => b.cat === 0 && b.fermee === undefined && liensDeLaFiche(b).length > 0)
    .sort(ordreDeRelecture(refus))
    .slice(0, max)
}

/** L'extrait tel qu'il se mesure : espaces réduits. */
const reduit = (t: string) => t.replace(/\s+/g, ' ').trim()

/**
 * Les hôtes que les liens de plusieurs fiches partagent : offices de
 * tourisme, annuaires, Untappd. Une page de ces sites peut parler d'une autre
 * brasserie ; seule l'adresse exacte d'un lien de la fiche y est recevable
 * (revue adverse S403 : 15 fiches sur tourisme-occitanie.com).
 */
export function hotesPartages(fiches: readonly Pick<Brasserie, 'src' | 'contact'>[]): Set<string> {
  const compte = new Map<string, number>()
  for (const b of fiches) for (const h of hotesDeLaFiche(b)) compte.set(h, (compte.get(h) ?? 0) + 1)
  return new Set([...compte].filter(([, k]) => k > 1).map(([h]) => h))
}

/**
 * Une source est recevable pour la fiche `b` si c'est l'un de ses liens, ou
 * une page d'un de ses sites qu'aucune autre fiche ne partage.
 */
export function sourceRecevable(source: string, b: Pick<Brasserie, 'src' | 'contact'>, partages: ReadonlySet<string>): boolean {
  const hote = hoteDe(source)
  if (hote === null) return false
  if (liensDeLaFiche(b).some((u) => adresseComparable(u) === adresseComparable(source))) return true
  return hotesDeLaFiche(b).includes(hote) && !partages.has(hote)
}

/*
 * Ce que l'extrait doit nommer pour prouver la catégorie (revues de S403 :
 * un menu ou une rubrique du site passait). Mots lus sur le texte normalisé
 * (sans accents ni casse). Seuil de jugement (§2) : il ne fait que refuser
 * davantage, jamais accepter ce que la lecture refuse ; pistes écartées :
 * demander à Claude de justifier (une phrase de plus à croire) ; ne rien
 * vérifier (seul Cédric trancherait le sens).
 */
// « sur place » seul n'y est pas : « vente sur place » ne dit pas qu'on boit
// sur place (code review du 15/12) ; « cave » non plus, c'est aussi le cellier.
const ACCUEIL = /\b(bars?|taprooms?|tap room|degust\w*|(?:boire|consommer|consommation) sur place|terrasses?|buvettes?|guinguettes?|estaminets?|pubs?|comptoirs?)\b/
const VENTE = /\b(ventes?|vend\w*|boutiques?|magasins?|a emporter|achat\w*|achete\w*|shop)\b/
/** Une dégustation sur rendez-vous ou en visite n'est pas un lieu où l'on vient boire (consigne de Claude). */
const RESERVEE = /\b(rendez-vous|rdv|reservation|groupes?|visites?)\b/
/** Une négation dans l'extrait, ou juste avant lui sur la page, retourne le sens. */
// Lue sur le texte normalisé, où « n'y » devient « n y ».
const NEGATION = /\b(pas|aucun|aucune|ni|non|jamais|plus de|sans|ne|n|ferme\w*)\b/
/**
 * Fin de phrase, marquée par un mot que `texteComparable` garde (il efface la
 * ponctuation) : la négation se cherche dans la phrase de l'extrait seulement.
 */
const FIN = 'qqfinqq'
const marquerLesFins = (t: string) => t.replace(/[.!?;]+(?=\s|<|$)/g, ` ${FIN} `)
/** Caractères du texte normalisé lus avant et après l'extrait pour y chercher une négation. */
const AVANT = 40
const NIEE = 'négation dans la phrase de l’extrait'

/**
 * Ce qui empêche l'extrait de prouver la catégorie `cat` ; vide sinon. Avec
 * la page, la négation se cherche aussi autour de l'extrait, dans sa phrase
 * (« pas de vente à la brasserie le samedi », « bar : fermé »).
 */
export function defautsDeSens(cat: unknown, extrait: string, page?: string): string[] {
  const e = texteComparable(extrait)
  const defauts: string[] = []
  const accueil = ACCUEIL.test(e)
  const vente = VENTE.test(e)
  if (cat === 1 && !(accueil && vente)) defauts.push('extrait qui ne dit pas à la fois la vente et la consommation sur place')
  if (cat === 2 && !vente) defauts.push('extrait qui ne dit pas la vente')
  if (cat === 4 && !accueil) defauts.push('extrait qui ne dit pas la consommation sur place')
  if ((cat === 1 || cat === 4) && RESERVEE.test(e)) defauts.push('consommation sur rendez-vous ou en visite seulement')
  const em = texteComparable(marquerLesFins(extrait))
  const p = page === undefined ? '' : texteComparable(marquerLesFins(page))
  const i = em === '' ? -1 : p.indexOf(em)
  // Un extrait qui commence ou finit sa phrase n'en lit pas la voisine.
  const avant = i > 0 && !em.startsWith(FIN) ? (p.slice(Math.max(0, i - AVANT), i).split(FIN).pop() ?? '') : ''
  const apres = i >= 0 && !em.endsWith(FIN) ? (p.slice(i + em.length, i + em.length + AVANT).split(FIN)[0] ?? '') : ''
  if (NEGATION.test(`${avant} ${e} ${apres}`)) defauts.push(NIEE)
  return defauts
}

/** Une adresse comparable : sans fragment ni barre finale. */
function adresseComparable(url: string): string {
  try {
    const u = new URL(url)
    u.hash = ''
    return u.href.replace(/\/$/, '')
  } catch {
    return url
  }
}

/** Le texte de la page lue à `url` dans la réponse, s'il y en a une. */
export function pageLue(pages: ReadonlyMap<string, string>, url: string): string | undefined {
  const voulue = adresseComparable(url)
  for (const [u, texte] of pages) if (adresseComparable(u) === voulue) return texte
  return undefined
}

/** Ce que Claude rend pour une fiche, une fois lu par le code. */
export interface Lecture {
  cat: unknown
  source: unknown
  extrait: unknown
}

/**
 * Ce qui interdit la catégorie proposée pour la fiche `b`, face aux pages lues
 * dans la même réponse (`pages` : adresse → texte) ; vide si elle est
 * recevable. Le code ne croit aucune phrase : il retrouve l'extrait.
 */
export function defautsDeLecture(
  l: Lecture,
  b: Pick<Brasserie, 'src' | 'contact'>,
  pages: ReadonlyMap<string, string>,
  partages: ReadonlySet<string> = new Set(),
): string[] {
  const defauts: string[] = []
  if (!(CATEGORIES_PROPOSABLES as readonly unknown[]).includes(l.cat)) defauts.push(HORS_CATEGORIES)
  const source = typeof l.source === 'string' ? l.source : ''
  const hote = hoteDe(source)
  if (hote === null) {
    defauts.push('source qui n’est pas une adresse web')
    return defauts
  }
  if (!hotesDeLaFiche(b).includes(hote)) defauts.push(`source hors des sites de la fiche (${hote})`)
  else if (!sourceRecevable(source, b, partages)) defauts.push(`page d'un site partagé par plusieurs fiches qui n'est pas un lien de la fiche (${hote})`)
  const extrait = typeof l.extrait === 'string' ? reduit(l.extrait) : ''
  if (extrait.length < EXTRAIT_MIN) defauts.push(`extrait de moins de ${String(EXTRAIT_MIN)} caractères`)
  if (extrait.length > EXTRAIT_MAX) defauts.push(`extrait de plus de ${String(EXTRAIT_MAX)} caractères`)
  const page = pageLue(pages, source)
  if (page === undefined) defauts.push('aucune page lue à cette adresse dans la réponse')
  else if (extrait !== '' && !extraitSurLaPage(extrait, page)) defauts.push('extrait absent de la page lue')
  else if (extrait !== '') defauts.push(...defautsDeSens(l.cat, extrait, page))
  return defauts
}

/** Un lot de relecture par Claude se reconnaît à son nom (`nomDuLotDeRelecture`). */
export const estLotDeRelecture = (lot: string) => /^ia-relecture-\d{4}-\d{2}-\d{2}$/.test(lot)

/**
 * La seconde lecture, par `controler`, d'une proposition d'un lot de
 * relecture sur la page qu'il a lui-même chargée : l'extrait y est, et il dit
 * la catégorie. Vide si rien n'est à redire, ou si la proposition n'est pas
 * d'un lot de relecture ou ne change pas la catégorie.
 */
export function defautsSurLaPage(lot: string, p: Pick<Proposition, 'changements' | 'extrait'>, page: string): string[] {
  const { cat } = p.changements
  if (!estLotDeRelecture(lot) || cat === undefined) return []
  if (!extraitSurLaPage(p.extrait, page)) return ['extrait ABSENT de la page']
  return defautsDeSens(cat, p.extrait, page)
}

/**
 * Le fichier qu'écrit `outils/relecture-ia.ts` sous `curation/ia/` : un lot
 * de curation ordinaire, plus ce que Claude ou le code a refusé et ce que
 * l'appel a coûté.
 */
export const fichierDeRelectureSchema = z
  .object({
    date: z.iso.date(),
    modele: z.string().min(1),
    usage: z
      .object({
        requetes: z.number().int().nonnegative(),
        jetonsEntree: z.number().int().nonnegative(),
        jetonsSortie: z.number().int().nonnegative(),
        jetonsCacheLus: z.number().int().nonnegative(),
        coutUsd: z.number().nonnegative(),
      })
      .strict(),
    lot: lotSchema,
    refus: z.array(z.object({ n: z.string().min(1), raison: z.string().min(1) }).strict()),
  })
  .strict()

export type FichierDeRelecture = z.infer<typeof fichierDeRelectureSchema>

/** Le nom du lot de curation tiré du fichier du jour `date`. */
export const nomDuLotDeRelecture = (date: string) => `ia-relecture-${date}`

/**
 * Ce qui rend un fichier de relecture invalide face aux fiches `fiches` ;
 * vide s'il est valide. Chaque proposition est rejugée sur ce qui se relit
 * sans la page : la fiche est encore « À confirmer », seuls `cat`, `conf` et
 * `src` changent (une catégorie 1, 2 ou 4 exige sa source), la source est
 * recevable (`sourceRecevable`), l'extrait a sa longueur et dit la catégorie.
 * La page, elle, se relit par `controler`.
 */
export function erreursDuFichierDeRelecture(brut: unknown, fiches: readonly FicheARelire[]): string[] {
  const partages = hotesPartages(fiches)
  const r = fichierDeRelectureSchema.safeParse(brut)
  if (!r.success) return [`schéma : ${r.error.issues.map((i) => `${i.path.map(String).join('.')} ${i.message}`).join(' ; ')}`]
  const f = r.data
  const erreurs: string[] = []
  if (f.lot.lot !== nomDuLotDeRelecture(f.date)) erreurs.push(`le lot s'appelle « ${f.lot.lot} », pas « ${nomDuLotDeRelecture(f.date)} »`)
  if ((f.lot.ajouts ?? []).length > 0 || (f.lot.retraits ?? []).length > 0) erreurs.push('un lot de relecture ne crée ni ne retire de fiche')
  if (f.lot.revues !== undefined) erreurs.push('un lot de relecture ne déclare aucune fiche revue')
  if (f.lot.propositions.length === 0 && refusRetenus(f.refus).length === 0) erreurs.push('aucune proposition : rien à relire')
  const lu = lireLot(f.lot, f.date)
  if (!lu.ok) erreurs.push(...lu.erreurs)
  const parNom = new Map(fiches.map((b) => [b.n, b]))
  const vus = new Set<string>()
  for (const [i, p] of f.lot.propositions.entries()) {
    const ici = `proposition ${String(i + 1)} (${p.n})`
    if (vus.has(p.n)) erreurs.push(`${ici} : fiche proposée deux fois`)
    vus.add(p.n)
    const b = parNom.get(p.n)
    if (b === undefined || b.cat !== 0 || b.fermee !== undefined) {
      erreurs.push(`${ici} : fiche inconnue, fermée, ou qui n'est plus « À confirmer »`)
      continue
    }
    const { cat, conf, src, ...autres } = p.changements
    if (Object.keys(autres).length > 0) erreurs.push(`${ici} : un lot de relecture ne change que la catégorie, la confiance et la source`)
    if (src !== p.sources[0]) erreurs.push(`${ici} : la source de la fiche devient celle de la proposition`)
    if (!(CATEGORIES_PROPOSABLES as readonly unknown[]).includes(cat)) erreurs.push(`${ici} : ${HORS_CATEGORIES}`)
    if (conf !== 'moyenne') erreurs.push(`${ici} : la confiance d'une relecture par Claude est « moyenne »`)
    const source = p.sources[0] ?? ''
    if (p.sources.length !== 1 || !sourceRecevable(source, b, partages)) erreurs.push(`${ici} : une seule source, lien de la fiche ou page d'un site à elle seule`)
    const extrait = reduit(p.extrait)
    if (extrait.length < EXTRAIT_MIN || extrait.length > EXTRAIT_MAX) erreurs.push(`${ici} : extrait hors de ${String(EXTRAIT_MIN)} à ${String(EXTRAIT_MAX)} caractères`)
    for (const d of defautsDeSens(cat, p.extrait)) erreurs.push(`${ici} : ${d}`)
    if (p.verifieLe !== f.date) erreurs.push(`${ici} : datée d'un autre jour que le fichier`)
  }
  for (const x of f.refus) {
    if (vus.has(x.n)) erreurs.push(`refus de ${x.n} : la fiche est aussi proposée`)
    vus.add(x.n)
  }
  return erreurs
}
