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
 * La fiche a-t-elle des horaires d'ouverture ? Une fermeture seule n'en est
 * pas : ils restent à trouver (`CeQuiManque`, couverture, à chercher).
 */
export function aDesHoraires(b: Pick<Brasserie, 'horaires'>): boolean {
  return (b.horaires ?? []).some((bloc) => fermetureDatee(bloc) === undefined)
}
