import { t } from '../i18n'
import { TYPES_BIERE, type TypeCherche } from './bieres'
import { CATEGORIES, ORDRE_CATEGORIES, RACCOURCIS, raccourciActif } from './categories'
import { libelleDepartement } from './departements'
import type { Moment } from './recherche'
import type { Categorie } from './schema'

/**
 * Les filtres repliés sous « Plus de filtres » sur téléphone (S29) : la
 * première brasserie y était à 2,1 écrans, sous le département, les
 * catégories, le type et les favoris. Repliés, ils doivent dire ce qu'ils
 * cachent : un filtre actif qu'on ne voit plus filtre en silence.
 */
export interface EtatFiltres {
  departement?: string
  categories: readonly Categorie[]
  type?: TypeCherche
  favorisSeulement: boolean
  /** La couche OpenStreetMap décochée alors qu'elle est là. */
  sansOsm: boolean
  /** « Seulement les pas encore visitées » (S35). */
  pasVisitees?: boolean
  /** « Seulement les brasseries visitées ou avec ma note » (S350). */
  carnetSeulement?: boolean
  /** « Seulement les brasseries qui se visitent » (S415). */
  seVisite?: boolean
  /** « Quand ? » (S487) : le moment choisi ; absent = peu importe. */
  quand?: Moment['quand']
}

/**
 * Le moment, en mots, à la suite d'une phrase : « ouvertes samedi »,
 * « quand : ce soir ». Des appels littéraux : le test des traductions les
 * retrouve (§4ter).
 */
export function nomDuMoment(quand: Moment['quand']): string {
  return { maintenant: t('maintenant'), soir: t('ce soir'), sam: t('samedi'), dim: t('dimanche') }[quand]
}

/**
 * La suite du compte quand un moment est choisi (S487, CA8) : « dont 4
 * ouvertes samedi ». À zéro, « aucune annoncée ouverte » et non « toutes
 * fermées » : celles qui restent ne disent rien de ce moment.
 *
 * `aConfirmer` : les « À confirmer » dont les horaires annoncent une
 * ouverture ; ils restent dans leur groupe, mais le compte ne les tait pas,
 * leur ligne disant leurs heures (relectures S487). `accueilSeul` (S468) :
 * seul l'accueil a été jugé ; le compte parle alors d'accueil, car une
 * boutique peut ouvrir et sa ligne le dire.
 */
export function phraseOuvertesAuMoment(n: number, quand: Moment['quand'], plus: { aConfirmer?: number; accueilSeul?: boolean } = {}): string {
  const moment = nomDuMoment(quand)
  const m = plus.aConfirmer ?? 0
  if (n === 0) {
    if (m === 1) return t('dont 1 à confirmer qui annonce ouvrir {moment}', { moment })
    if (m > 1) return t('dont {m} à confirmer qui annoncent ouvrir {moment}', { m, moment })
    return plus.accueilSeul === true ? t('aucun accueil annoncé ouvert {moment}', { moment }) : t('aucune annoncée ouverte {moment}', { moment })
  }
  const debut =
    plus.accueilSeul === true
      ? n === 1
        ? t('dont 1 accueil ouvert {moment}', { moment })
        : t('dont {n} accueils ouverts {moment}', { n, moment })
      : n === 1
        ? t('dont 1 ouverte {moment}', { moment })
        : t('dont {n} ouvertes {moment}', { n, moment })
  if (m === 0) return debut
  return m === 1 ? t('{debut}, et 1 à confirmer qui annonce ouvrir', { debut }) : t('{debut}, et {m} à confirmer qui annoncent ouvrir', { debut, m })
}

/**
 * Le compte quand le moment écarte tout (S487, CA8). Il n'écarte que les
 * brasseries en activité dites fermées par leurs horaires (une fiche fermée
 * définitivement reste, dans son groupe) : la phrase peut donc le dire de
 * toutes, et comment en sortir. Hors « maintenant », « Quand ? » est en tête de « Plus de
 * filtres » : la phrase ne redit pas où il est (Hugo). Jugé sur l'accueil seul (S468) : des boutiques peuvent
 * ouvrir, le dire juste.
 */
export function phraseToutesFermeesAuMoment(quand: Moment['quand'], accueilSeul: boolean): string {
  const moment = nomDuMoment(quand)
  // S618 : « maintenant » se choisit d'un bouton au-dessus de la liste, repli
  // fermé ; renvoyer à « Quand ? » menait à un réglage caché (revue adverse).
  if (quand === 'maintenant') {
    return accueilSeul
      ? t('L’accueil de toutes ces brasseries est dit fermé maintenant par leurs horaires publiés. Touchez de nouveau « Ouvert » pour les revoir.')
      : t('Toutes ces brasseries sont dites fermées maintenant par leurs horaires publiés. Touchez de nouveau « Ouvert » pour les revoir.')
  }
  return accueilSeul
    ? t('L’accueil de toutes ces brasseries est dit fermé {moment} par leurs horaires publiés. Choisissez « Peu importe » sous « Quand ? » pour les revoir.', { moment })
    : t('Toutes ces brasseries sont dites fermées {moment} par leurs horaires publiés. Choisissez « Peu importe » sous « Quand ? » pour les revoir.', { moment })
}

/**
 * Les filtres actifs, nommés avec ce qui les précise (S393, #335 : « 2 filtres
 * actifs » ne disait pas lesquels, Marie restait devant une liste courte).
 */
export function filtresActifs(f: EtatFiltres): string[] {
  const actifs: string[] = []
  // « 73 · Savoie », comme le menu : un numéro seul ne dit rien à Marie (revue S393).
  if (f.departement !== undefined) actifs.push(libelleDepartement(f.departement))
  const decochees = ORDRE_CATEGORIES.filter((c) => !f.categories.includes(c))
  const [seule, ...autres] = decochees
  // Une seule case décochée se nomme : « 4 sur 5 » ne disait pas laquelle (S737).
  if (seule !== undefined && autres.length === 0) actifs.push(t('sans « {categorie} »', { categorie: t(CATEGORIES[seule]) }))
  else if (seule !== undefined)
    actifs.push(t('ce qu’on peut y faire ({n} sur {total})', { n: ORDRE_CATEGORIES.length - decochees.length, total: ORDRE_CATEGORIES.length }))
  if (f.type !== undefined) {
    const libelle = TYPES_BIERE.find((b) => b.type === f.type)?.libelle ?? f.type
    actifs.push(t('type de bière : {type}', { type: t(libelle) }))
  }
  if (f.seVisite === true) actifs.push(t('seulement les brasseries qui se visitent'))
  if (f.favorisSeulement) actifs.push(t('seulement mes favoris'))
  if (f.sansOsm) actifs.push(t('sans OpenStreetMap'))
  if (f.pasVisitees === true) actifs.push(t('pas encore visitées'))
  if (f.carnetSeulement === true) actifs.push(t('seulement visitées ou avec ma note'))
  if (f.quand !== undefined) actifs.push(t('quand : {moment}', { moment: nomDuMoment(f.quand) }))
  return actifs
}

/**
 * À l'arrivée, un filtre gardé se cacherait-il dans le repli (S29) ? La règle
 * de `filtresActifs`, sauf un raccourci : il se voit déjà, pressé, au-dessus
 * du repli (S618). Ni département ni moment : ils ne sont pas gardés, et un
 * département venu d'un lien est nommé par le compte (S466).
 */
export function unFiltreSeCache(f: Omit<EtatFiltres, 'departement' | 'quand'>): boolean {
  const raccourciPresse = RACCOURCIS.some((r) => raccourciActif(r, f.categories))
  return filtresActifs(raccourciPresse ? { ...f, categories: ORDRE_CATEGORIES } : f).length > 0
}

/**
 * Les filtres actifs que le compte ne dit pas déjà (département, favoris,
 * moment et carnet y sont). « Pas encore visitées » n'y est que s'il reste
 * des brasseries ; aucune catégorie cochée, le compte ne parle que de cela.
 */
export function filtresTus(f: EtatFiltres, vide: boolean): string[] {
  if (f.categories.length === 0) return []
  return filtresActifs({
    categories: f.categories,
    ...(f.type === undefined ? {} : { type: f.type }),
    ...(f.seVisite === true ? { seVisite: true } : {}),
    sansOsm: f.sansOsm,
    favorisSeulement: false,
    ...(vide && f.pasVisitees === true ? { pasVisitees: true } : {}),
  })
}

/** Seuil de présentation seulement (AGENTS.md §2) : au-delà, « et n autres ». */
const NOMS_AU_PLUS = 3

export function resumeDesFiltres(f: EtatFiltres, nbFavoris: number): string {
  const actifs = filtresActifs(f)
  const n = actifs.length
  const morceaux = [t('Plus de filtres et mes favoris')]
  // Trois noms au plus : à 320 px et 200 % de texte, sept noms faisaient un
  // résumé de 304 px, la moitié de l'écran que S29 avait libéré (revue adverse S393).
  const noms =
    n > NOMS_AU_PLUS
      ? t('{noms} et {n} autres', { noms: actifs.slice(0, NOMS_AU_PLUS - 1).join(', '), n: n - NOMS_AU_PLUS + 1 })
      : actifs.join(', ')
  if (n === 1) morceaux.push(t('1 filtre actif : {noms}', { noms }))
  if (n > 1) morceaux.push(t('{n} filtres actifs : {noms}', { n, noms }))
  if (nbFavoris > 0) morceaux.push(nbFavoris === 1 ? t('1 favori') : t('{n} favoris', { n: nbFavoris }))
  return morceaux.join(' · ')
}

/**
 * Ce que la case OpenStreetMap décochée cache du carnet, quand une partie
 * seulement en est cachée (S385, Bernard : on croyait les autres perdues).
 * Dit à la place de « (visitées ou avec ma note) », avec le geste qui les rend
 * (revue de Bernard). Le carnet entièrement caché a sa propre phrase (S357).
 */
export function phraseCarnetCacheParOsm(n: number): string {
  if (n <= 0) return t('(visitées ou avec ma note)')
  return n === 1
    ? t('(visitées ou avec ma note, plus 1 cachée : cochez OpenStreetMap dans « Plus de filtres »)')
    : t('(visitées ou avec ma note, plus {n} cachées : cochez OpenStreetMap dans « Plus de filtres »)', { n })
}
