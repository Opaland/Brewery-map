import { t } from '../i18n'
import { enActivite } from './activite'
import type { Brasserie } from './schema'
import type { Possible } from './visite-regles'

/** S415 (#384) — la visite de la brasserie, d'après la page citée par la fiche. */

/** Se visite-t-elle, réservation comprise ? Sans le champ, le filtre n'a pas l'information : il ne la garde pas. */
export const seVisite = (b: Pick<Brasserie, 'visite'>): boolean => b.visite !== undefined && b.visite.possible !== 'non'

/** `oui` : la page ne parle pas de réservation, elle ne dit pas qu'on s'en passe. */
export function phraseVisite(possible: Possible): string {
  if (possible === 'non') return t('La brasserie ne se visite pas.')
  return possible === 'oui' ? t('La brasserie se visite. Avant de venir, demandez s’il faut réserver.') : t('La brasserie se visite, sur réservation.')
}

/** Combien de fiches en activité ont le champ, et combien se visitent. */
export function compterVisites(fiches: readonly Brasserie[]): { renseignees: number; possibles: number } {
  const lues = fiches.filter((b) => b.visite !== undefined && enActivite(b))
  return { renseignees: lues.length, possibles: lues.filter(seVisite).length }
}

/** La même phrase sous le filtre et près de la liste : ce qui manque est au filtre, la note peut le dire (Marie, 30/12). */
export const phraseVisitesConnues = (n: number, total: number): string =>
  t('Visite renseignée sur {n} des {total} fiches vérifiées. Pour les autres, ce filtre n’a pas encore l’information et les cache ; leur fiche peut en parler.', { n, total })
