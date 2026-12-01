import { t } from '../i18n'
import type { TypeDeBiere } from './bieres'
import { ORDRE_CATEGORIES } from './categories'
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
}

export function filtresActifs(f: EtatFiltres): string[] {
  const actifs: string[] = []
  if (f.departement !== undefined) actifs.push('département')
  if (!ORDRE_CATEGORIES.every((c) => f.categories.includes(c))) actifs.push('ce qu’on peut y faire')
  if (f.type !== undefined) actifs.push('type de bière')
  if (f.favorisSeulement) actifs.push('seulement mes favoris')
  if (f.sansOsm) actifs.push('sans OpenStreetMap')
  if (f.pasVisitees === true) actifs.push('pas encore visitées')
  if (f.carnetSeulement === true) actifs.push('seulement mon carnet')
  if (f.ceWeekEnd === true) actifs.push('ouvertes ce week-end')
  return actifs
}

export function resumeDesFiltres(f: EtatFiltres, nbFavoris: number): string {
  const n = filtresActifs(f).length
    const morceaux = [t('Plus de filtres et mes favoris')]
  if (n > 0) morceaux.push(n === 1 ? t('1 filtre actif') : t('{n} filtres actifs', { n }))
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
