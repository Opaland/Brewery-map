import type { Brasserie } from './schema'

type Bloc = NonNullable<Brasserie['horaires']>[number]

/**
 * La période d'une fermeture datée (S558, #302) : un bloc de saison dont les
 * sept jours sont fermés. Un jour non dit suffit à n'en être pas une.
 */
export function fermetureDatee(bloc: Pick<Bloc, 'lun' | 'mar' | 'mer' | 'jeu' | 'ven' | 'sam' | 'dim' | 'periode'>): { du: string; au: string } | undefined {
  const jours = [bloc.lun, bloc.mar, bloc.mer, bloc.jeu, bloc.ven, bloc.sam, bloc.dim]
  return jours.every((j) => Array.isArray(j) && j.length === 0) ? bloc.periode : undefined
}

/**
 * Une grille datée (S578) : une période de l'année et le dernier jour où elle
 * vaut. C'est une exception (« fermé du 24 décembre au 3 janvier ») : elle
 * passe devant la grille ordinaire, puis s'efface. Une seule fois écrite,
 * pour le schéma, le calcul et l'écran (AGENTS.md §4ter).
 */
export function estGrilleDatee(bloc: { periode?: unknown; jusquau?: unknown }): boolean {
  return bloc.periode !== undefined && bloc.jusquau !== undefined
}

/**
 * La fiche a-t-elle des horaires d'ouverture ? Une fermeture seule n'en est
 * pas : ils restent à trouver (`CeQuiManque`, couverture, à chercher).
 */
export function aDesHoraires(b: Pick<Brasserie, 'horaires'>): boolean {
  return (b.horaires ?? []).some((bloc) => fermetureDatee(bloc) === undefined)
}
