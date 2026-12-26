/**
 * Les raccourcis de l'application installée (S46) : un appui long sur son
 * icône propose « Autour de moi » et « Mes favoris ». Ils ouvrent l'adresse
 * `?raccourci=…` ; rien d'autre n'est lu dans l'adresse, et un test vérifie
 * que le manifeste et cette liste disent la même chose (CLAUDE.md §4ter).
 */
export const RACCOURCIS = ['autour', 'favoris'] as const
export type Raccourci = (typeof RACCOURCIS)[number]

export function lireRaccourci(recherche: string): Raccourci | undefined {
  const r = new URLSearchParams(recherche).get('raccourci')
  return RACCOURCIS.find((x) => x === r)
}

/**
 * Le département porté par l'adresse (`?dep=69`, S411) : c'est par là qu'une
 * page de département (`build/pages-departement.ts`) ouvre l'application.
 * Rien n'est jugé ici : l'application ne garde qu'un code qui a des
 * brasseries, comme pour son menu (`App.tsx`, « un département qui n'a plus
 * de brasserie tombe »).
 */
export function lireDepartement(recherche: string): string | undefined {
  const d = new URLSearchParams(recherche).get('dep')?.trim().toUpperCase()
  return d === undefined || d === '' ? undefined : d
}
