import { t } from '../i18n'
import { libelleDepartement } from './departements'
import { phraseToutesFermeesAuMoment } from './filtres'
import type { Quand } from './recherche'

/**
 * La ligne de compte. En mode « seulement mes favoris », elle le dit — la
 * case est gardée d'une visite à l'autre et peut être oubliée (revue Marie
 * S9) ; une liste vide dit comment en sortir.
 */
export function texteDuCompte(
  suiteEnAttente: boolean,
  n: number,
  rayonKm: number,
  /** Le départ, en mots ; absent tant qu'aucun n'est choisi (S488) : aucune distance n'est alors dite. */
  origine: string | undefined,
  favorisSeulement: boolean,
  nbFavoris: number,
  partout: boolean,
  departement?: string,
  pasVisitees = false,
  /** Le moment choisi sous « Quand ? » (S487) ; « tout » : peu importe. */
  quand: Quand = 'tout',
  aucuneCategorie = false,
  videSansMoment = false,
  videSansCarnet = false,
  carnetSeulement = false,
  nbCarnet = 0,
  videSansCarnetSeul = false,
  nbCarnetSansOsm = 0,
  nbOsm = 0,
  departementLieEnAttente = false,
  /** « ailleurs » : sans le département, la recherche et ses filtres montrent quelque chose (S808). */
  videParTexte: boolean | 'ailleurs' = false,
  accueilSeul = false,
  autresFiltres = false,
  /** Un département ou une région tapés se proposent au-dessus, et rien d'autre ne répond. */
  departementPropose = false,
): string {
  // Toutes catégories décochées : c'est la seule cause, la dire (revue
  // globale du 19/10, A6 : « aucune brasserie à moins de 30 km » trompait).
  if (n === 0 && aucuneCategorie) {
    return t('Aucune catégorie n’est cochée : cochez-en une dans « Ce qu’on peut y faire ».')
  }
  // « Seulement les brasseries visitées ou avec ma note » sur un carnet vide (S350) : c'est la seule
  // cause, la dire, et comment le remplir.
  // Un carnet que seule la couche OSM décochée cache n'est pas vide : le
  // dire, et comment le revoir (S357, issue #208).
  if (carnetSeulement && nbCarnet === 0 && nbCarnetSansOsm > 0) {
    return t('Les brasseries visitées ou avec votre note sont cachées : elles viennent d’OpenStreetMap, et la case « Inclure les {n} brasseries repérées sur OpenStreetMap (non vérifiées) » est décochée. Cochez-la dans « Plus de filtres » pour les revoir.', { n: nbOsm })
  }
  if (carnetSeulement && nbCarnet === 0) {
    return t('Aucune visite ni note pour l’instant : dans une fiche, touchez « J’y suis allé·e » ou écrivez une note. Décochez « Seulement les brasseries visitées ou avec ma note » dans « Plus de filtres » pour revoir toutes les brasseries.')
  }
  // Les fiches des autres régions arrivent (S294) : une liste vide n'est pas
  // encore une réponse, et « aucune brasserie » serait faux. Sauf quand la
  // cause ne dépend pas d'elles : aucune catégorie, aucun favori (revue
  // adverse S294).
  if (n === 0 && suiteEnAttente && !(favorisSeulement && nbFavoris === 0)) {
    return t('Chargement des fiches des autres régions…')
  }
  // Un département venu d'un lien (S466) : avant la suite, la liste n'a que
  // ses points OpenStreetMap, ou retombe sur le départ par défaut. Ce compte
  // partiel se lisait comme une réponse (revue adverse S466).
  if (departementLieEnAttente) return t('Chargement des fiches des autres régions…')
  // Le carnet ne garde rien de ce que les autres critères laissent : le
  // dire, seulement si c'est lui qui vide la liste (S350, comme S315).
  if (n === 0 && carnetSeulement && !videSansCarnetSeul) {
    return t('Aucune brasserie visitée ou avec votre note ne correspond. Décochez « Seulement les brasseries visitées ou avec ma note » dans « Plus de filtres » pour revoir toutes les brasseries.')
  }
  // Tout ce qui reste est dans le carnet : le dire, et comment en sortir
  // (revue adverse S35 ; « aucune brasserie à moins de 30 km » trompait).
  // Seulement si c'est lui qui vide la liste (S315 : carnet vide, ou moment
  // qui vide déjà, le compte l'accusait à tort).
  if (n === 0 && pasVisitees && !videSansCarnet) {
    return t('Vous avez déjà visité toutes celles qui correspondent. Décochez « Seulement les brasseries pas encore visitées » pour les revoir.')
  }
  // Un nom tapé cherche partout (S21) : le compte ne parle plus du rayon ;
  // un département choisi (S27) le dit.
  // Sans départ choisi (S488) : ni distance ni commune nommée ; l'ordre de
  // la liste, par nom, est dit à la place.
  const ou =
    origine === undefined
      ? departement !== undefined
        ? t('dans le département {dep}, par ordre alphabétique', { dep: libelleDepartement(departement) })
        : t('dans toute la France, par ordre alphabétique')
      : departement !== undefined
        ? t('dans le département {dep}, distances depuis {origine}', { dep: libelleDepartement(departement), origine })
        : partout
          ? t('toutes distances, comptées depuis {origine}', { origine })
          : t('à moins de {km} km de {origine}', { km: rayonKm, origine })
  // Le moment qui ne garde rien (S487 ; S70 et S436 avant lui) : le dire,
  // et comment en sortir ; « aucune brasserie à moins de 30 km » en taisait
  // la cause (revue adverse S70). Seulement si c'est lui qui vide la liste
  // (A11). Il n'écarte que les brasseries en activité que leurs horaires
  // disent fermées à ce moment ; une fiche fermée définitivement n'est pas
  // écartée (elle a son groupe) : la phrase est donc vraie de toutes.
  if (n === 0 && quand !== 'tout' && !videSansMoment && !(favorisSeulement && nbFavoris === 0)) {
    return phraseToutesFermeesAuMoment(quand, accueilSeul)
  }
  if (!favorisSeulement) {
    // À zéro, dire d'où et jusqu'où : depuis Lille, « ne correspond » ne
    // disait pas que le fichier s'arrête loin de là (S21).
    // Un département choisi qui ne garde rien dit que ce sont les filtres
    // (revue adverse S31 : le menu annonce « (0) », le compte ne disait pas pourquoi).
    // Sauf quand ce sont les mots tapés qui la vident (« Vannes » dans le
    // Morbihan) : rien n'est coché, et le message envoyait aux filtres
    // (Marie, S466, #501).
    if (n === 0 && departement !== undefined && videParTexte === 'ailleurs') {
      return t('Aucune brasserie du département {dep} ne correspond à votre recherche, mais il y en a ailleurs : quittez ce département pour les voir.', {
        dep: libelleDepartement(departement),
      })
    }
    if (n === 0 && departement !== undefined && videParTexte) {
      // Le texte tapé n'est pas cité : le compte est une région vivante,
      // qui se serait redite à chaque frappe, et un long collage débordait
      // la barre (revue adverse S481).
      return t('Aucune brasserie du département {dep} ne correspond à votre recherche. Effacez-la pour revoir ses brasseries.', {
        dep: libelleDepartement(departement),
      })
    }
    if (n === 0 && departement !== undefined) {
      return t('Aucune brasserie dans le département {dep} avec ces filtres : décochez-en dans « Plus de filtres ».', {
        dep: libelleDepartement(departement),
      })
    }
    // « Aucune brasserie ne correspond » sous les départements bretons : laquelle croire ? (Marie, S765, S773)
    if (n === 0 && departementPropose) return t('Choisissez un département pour voir ses brasseries.')
    if (n === 0) return partout || origine === undefined ? t('Aucune brasserie ne correspond.') : t('Aucune brasserie {ou}.', { ou })
    return n > 1 ? t('{n} brasseries {ou}', { n, ou }) : t('{n} brasserie {ou}', { n, ou })
  }
  if (nbFavoris === 0) {
    return t('Vous n’avez pas encore de favori. Décochez « Afficher seulement mes favoris » pour revoir toutes les brasseries.')
  }
  if (n === 0) {
    // D'autres filtres jouent : décocher les favoris ne rendrait pas « toutes les brasseries » (S737).
    if (autresFiltres) return t('Aucun de vos favoris ne correspond, et d’autres filtres jouent aussi. Levez-les, ou décochez « Afficher seulement mes favoris ».')
    return t('Aucun de vos favoris ne correspond. Décochez « Afficher seulement mes favoris » pour revoir toutes les brasseries.')
  }
  return t('Seulement vos favoris : {n} {ou}', { n, ou })
}
