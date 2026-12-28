import { enActivite } from './activite'
import { horairesALireEnFiche } from './fiche'
import { etatDeLaLigne } from './horaires'
import type { Moment } from './recherche'
import type { Brasserie } from './schema'
import { t } from '../i18n'

/**
 * L'état d'une entrée de « Mon carnet » (S721, #531) : celui de la ligne de la
 * liste, pour le moment choisi sous « Quand ? » ; et, devant une grille qui
 * n'en dit rien, un renvoi à la fiche plutôt qu'un blanc.
 */
export function etatDuCarnet(fiche: Brasserie, instant: Date, moment?: Moment): string | undefined {
  const duJour = moment === undefined || moment.quand === 'maintenant' ? undefined : moment
  return etatDeLaLigne(fiche, instant, duJour) ?? renvoiALaFiche(fiche)
}

/** Sans état à dire : le renvoi à la fiche, la même règle sur la ligne et dans le carnet (S726, #531). */
export function renvoiALaFiche(fiche: Brasserie): string | undefined {
  return enActivite(fiche) && (fiche.horaires !== undefined || horairesALireEnFiche(fiche)) ? t('Horaires à lire dans la fiche') : undefined
}
