/**
 * Une brasserie en activité : pas dite fermée (S27, statut « fermée »). Une
 * seule garde, lue par l'écran, la recherche et le mot du mois (§4, S424) :
 * une fiche fermée ne dit plus d'état d'ouverture, ni ses horaires, ni
 * « Appeler » (réponse de Cédric du 12/12, #413), et ne compte plus dans les
 * nombres des filtres ni dans les faits du mot du mois (#414).
 */
export function enActivite(b: { readonly fermee?: unknown }): boolean {
  return b.fermee === undefined
}
