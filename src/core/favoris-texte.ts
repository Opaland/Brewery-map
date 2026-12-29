import { t } from '../i18n'
import { enActivite } from './activite'
import { adresseDeRue } from './fiche'
import { PHRASE_DU_RETOUR } from './itineraire'
import { lienDeFiche } from './partage'
import type { Brasserie } from './schema'

/**
 * Mes favoris en texte (S482, #465 P6) : de quoi les envoyer dans une
 * messagerie. L'image de la tournée (S34) ne porte ni adresse ni lien, et
 * quatre étapes au plus.
 *
 * Par ordre alphabétique : l'ordre de la tournée dépend du départ, et ce
 * texte ne doit rien en dire (CLAUDE.md §0). Piste écartée : l'ordre
 * d'ajout, que le stockage ne promet pas. Les fermées restent dehors, comme
 * de la tournée. L'adresse seulement quand la fiche en a une de rue
 * (`adresseDeRue`, la règle de la fiche) ; le lien ne porte que le nom
 * (`lienDeFiche`). La mention sanitaire ferme le texte, comme sur l'image
 * (S404, `tests/unit/mention-sanitaire.test.ts`).
 */
export function texteDesFavoris(favoris: readonly Brasserie[], adresseDeLaPage: string): string {
  return texteDUneListe(t('Mes brasseries favorites (Mousse de Poche)'), favoris, adresseDeLaPage)
}

/**
 * La tournée pour le groupe (S795, #612, choix de Cédric du 29/12) : le même
 * texte, ses étapes seules. L'ordre alphabétique aussi, donc, et pas celui de
 * la route ; la phrase du retour suit les étapes, avant la mention sanitaire.
 */
export function texteDeLaTournee(etapes: readonly Brasserie[], adresseDeLaPage: string): string {
  return texteDUneListe(t('Notre tournée de brasseries, par ordre alphabétique (Mousse de Poche)'), etapes, adresseDeLaPage, [t(PHRASE_DU_RETOUR)])
}

function texteDUneListe(titre: string, brasseries: readonly Brasserie[], adresseDeLaPage: string, apres: readonly string[] = []): string {
  const fiches = brasseries.filter(enActivite).sort((a, b) => a.n.localeCompare(b.n, 'fr', { sensitivity: 'base' }))
  if (fiches.length === 0) return ''
  const blocs = fiches.map((b) =>
    [
      b.n,
      // Ce qui n'est pas établi se dit là où on le lit (CLAUDE.md §0) : le
      // destinataire recevait l'adresse d'un point OpenStreetMap comme
      // celle d'une fiche vérifiée (revue adverse S482).
      ...(b.cat === 0 ? [t('À confirmer : sa fiche dit pourquoi.')] : []),
      `${b.c} (${b.d})`,
      ...(adresseDeRue(b) ? [b.addr] : []),
      lienDeFiche(adresseDeLaPage, b.n),
    ].join('\n'),
  )
  return [
    titre,
    ...blocs,
    ...apres,
    t('L’abus d’alcool est dangereux pour la santé, à consommer avec modération.'),
  ].join('\n\n')
}
