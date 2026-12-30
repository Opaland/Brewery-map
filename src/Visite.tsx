import { BlocCite } from './BlocCite'
import { enActivite } from './core/activite'
import type { Brasserie } from './core/schema'
import { phraseVisite } from './core/visite'
import { t } from './i18n'

/** La visite, dans les mots de la page lue (S415, #384) ; sans le champ, rien. */
export function Visite({ brasserie }: { brasserie: Brasserie }) {
  const { visite } = brasserie
  if (visite === undefined || !enActivite(brasserie)) return null
  return <BlocCite testid="fiche-visite" titre={t('Visite de la brasserie')} phrase={phraseVisite(visite.possible)} bloc={visite} />
}
