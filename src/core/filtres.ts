import { t } from '../i18n'
import { TYPES_BIERE, type TypeDeBiere } from './bieres'
import { ORDRE_CATEGORIES } from './categories'
import { libelleDepartement } from './departements'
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
  type?: TypeDeBiere
  favorisSeulement: boolean
  /** La couche OpenStreetMap décochée alors qu'elle est là. */
  sansOsm: boolean
  /** « Seulement les pas encore visitées » (S35). */
  pasVisitees?: boolean
  /** « Seulement mon carnet » (S350). */
  carnetSeulement?: boolean
  /** « Ouvertes ce week-end » (S70). */
  ceWeekEnd?: boolean
  /** « Ouvertes maintenant » (S436). */
  ouvertesMaintenant?: boolean
}

/**
 * Les filtres actifs, nommés avec ce qui les précise (S393, #335 : « 2 filtres
 * actifs » ne disait pas lesquels, Marie restait devant une liste courte).
 */
export function filtresActifs(f: EtatFiltres): string[] {
  const actifs: string[] = []
  // « 73 · Savoie », comme le menu : un numéro seul ne dit rien à Marie (revue S393).
  if (f.departement !== undefined) actifs.push(libelleDepartement(f.departement))
  const cochees = ORDRE_CATEGORIES.filter((c) => f.categories.includes(c)).length
  if (cochees < ORDRE_CATEGORIES.length)
    actifs.push(t('ce qu’on peut y faire ({n} sur {total})', { n: cochees, total: ORDRE_CATEGORIES.length }))
  if (f.type !== undefined) {
    const libelle = TYPES_BIERE.find((b) => b.type === f.type)?.libelle ?? f.type
    actifs.push(t('type de bière : {type}', { type: t(libelle) }))
  }
  if (f.favorisSeulement) actifs.push(t('seulement mes favoris'))
  if (f.sansOsm) actifs.push(t('sans OpenStreetMap'))
  if (f.pasVisitees === true) actifs.push(t('pas encore visitées'))
  if (f.carnetSeulement === true) actifs.push(t('seulement mon carnet'))
  if (f.ouvertesMaintenant === true) actifs.push(t('ouvertes maintenant'))
  if (f.ceWeekEnd === true) actifs.push(t('ouvertes ce week-end'))
  return actifs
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
 * Dit à la place de « (de votre carnet) », avec le geste qui les rend
 * (revue de Bernard). Le carnet entièrement caché a sa propre phrase (S357).
 */
export function phraseCarnetCacheParOsm(n: number): string {
  if (n <= 0) return t('(de votre carnet)')
  return n === 1
    ? t('(de votre carnet, plus 1 cachée : cochez OpenStreetMap dans « Plus de filtres »)')
    : t('(de votre carnet, plus {n} cachées : cochez OpenStreetMap dans « Plus de filtres »)', { n })
}
