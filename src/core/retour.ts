/**
 * Le geste « retour » referme la fiche (S435, #462). Une fiche ouverte pose
 * une entrée dans l'historique du navigateur ; son état ne porte que le nom
 * de la brasserie (ni position, ni départ : CLAUDE.md §0), et l'adresse ne
 * change pas. Ce module décide ; `App.tsx` exécute.
 */
export type GesteHistorique = 'pousser' | 'remplacer' | 'reculer' | 'oublier' | 'rien'

/** Le nom gardé dans un état d'historique, ou `undefined` : l'état peut venir d'ailleurs. */
export function ficheDeLEtat(etat: unknown): string | undefined {
  if (typeof etat !== 'object' || etat === null) return undefined
  const fiche = (etat as { fiche?: unknown }).fiche
  return typeof fiche === 'string' && fiche !== '' ? fiche : undefined
}

export function etatDeFiche(nom: string): { fiche: string } {
  return { fiche: nom }
}

/**
 * Ce que l'historique doit devenir quand la fiche ouverte change.
 * - Tant que l'adresse porte un lien partagé (`#fiche=…`), rien : cette
 *   entrée appartient au lien (S27), et la retirer ferait quitter la page.
 * - Une première fiche pousse une entrée ; la suivante la remplace, pour
 *   qu'un seul retour referme.
 * - Refermer par l'écran recule : l'entrée ne reste pas derrière, sinon le
 *   retour suivant ne ferait rien de visible.
 * - Au montage (page rechargée fiche ouverte), l'entrée garde un nom mais
 *   la fiche n'est plus ouverte : on oublie le nom sans reculer, ce qui
 *   ferait quitter la page qu'on vient de recharger.
 */
export function gesteHistorique(o: {
  selection: string | null
  ficheDeLEntree: string | undefined
  lienDansLAdresse: boolean
  auMontage?: boolean
}): GesteHistorique {
  if (o.lienDansLAdresse) return 'rien'
  if (o.selection === null) return o.ficheDeLEntree === undefined ? 'rien' : o.auMontage === true ? 'oublier' : 'reculer'
  if (o.ficheDeLEntree === undefined) return 'pousser'
  return o.ficheDeLEntree === o.selection ? 'rien' : 'remplacer'
}
