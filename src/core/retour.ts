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
 * La fiche vue depuis « Mon carnet » : son entrée le dit, pour qu'« avance »
 * la rouvre seule, avec « Revenir au carnet » (S726, #525). `entrees` : ce
 * qu'il faut reculer pour retrouver la liste.
 */
export function etatDeVue(nom: string, entrees: 1 | 2): { fiche: string; vue: 1 | 2 } {
  return { fiche: nom, vue: entrees }
}

export function vueDeLEtat(etat: unknown): { nom: string; entrees: 1 | 2 } | undefined {
  const nom = ficheDeLEtat(etat)
  if (nom === undefined) return undefined
  const { vue } = etat as { vue?: unknown }
  return vue === 1 || vue === 2 ? { nom, entrees: vue } : undefined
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

/**
 * Les écrans du téléphone (S495, #342). « Carte » et « Mon carnet » posent
 * une entrée d'historique : « retour » ramène à la liste au lieu de quitter
 * l'application. L'état ne porte que le nom de l'écran.
 */
export type Ecran = 'liste' | 'carte' | 'carnet'

/** L'écran gardé dans un état d'historique, ou `undefined` : la liste, ou un état venu d'ailleurs. */
export function ecranDeLEtat(etat: unknown): Exclude<Ecran, 'liste'> | undefined {
  if (typeof etat !== 'object' || etat === null) return undefined
  const ecran = (etat as { ecran?: unknown }).ecran
  return ecran === 'carte' || ecran === 'carnet' ? ecran : undefined
}

/**
 * L'entrée d'un écran. Elle porte aussi la fiche restée ouverte dans la
 * liste : deux entrées, l'une sous l'autre, demandaient deux « retours »
 * pour refermer une fiche rouverte depuis la carte (revue adverse S495).
 */
export function etatDEcran(ecran: Exclude<Ecran, 'liste'>, fiche?: string | null): { ecran: Exclude<Ecran, 'liste'>; fiche?: string } {
  return fiche === undefined || fiche === null ? { ecran } : { ecran, fiche }
}

/**
 * Ce que l'historique doit devenir quand la personne change d'écran par la
 * barre du bas.
 * - Vers la carte ou le carnet : une entrée, ou le remplacement de celle
 *   d'un autre écran (un seul « retour » ramène à la liste).
 * - Vers la liste : reculer si l'entrée courante est celle d'un écran ;
 *   sinon rien (une fiche ouverte entre-temps a la sienne).
 */
export function gesteDEcran(vers: Ecran, ecranDeLEntree: Exclude<Ecran, 'liste'> | undefined): 'pousser' | 'remplacer' | 'reculer' | 'rien' {
  if (vers === 'liste') return ecranDeLEntree === undefined ? 'rien' : 'reculer'
  return ecranDeLEntree === undefined ? 'pousser' : 'remplacer'
}

/**
 * L'aide (S640) se pose par-dessus ce qui est ouvert : son entrée est celle
 * d'en dessous, marquée. « Retour » la referme sans toucher à la fiche ni à
 * l'écran, que l'entrée d'en dessous porte toujours.
 */
export function aideDeLEtat(etat: unknown): boolean {
  return typeof etat === 'object' && etat !== null && (etat as { aide?: unknown }).aide === true
}

export function etatAvecAide(etat: unknown): Record<string, unknown> {
  return { ...(typeof etat === 'object' ? etat : {}), aide: true }
}
