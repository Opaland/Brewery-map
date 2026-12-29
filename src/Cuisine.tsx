import { enActivite } from './core/activite'
import { hoteDeSource, libelleVerification } from './core/fiche'
import type { Brasserie } from './core/schema'
import { EnFrancais } from './EnFrancais'
import { t } from './i18n'
import { LienExterne } from './LienExterne'
import { Titre } from './Titre'

/** On y mange, dans les mots du site de la brasserie (S780, #61) ; sinon, rien. */
export function Cuisine({ brasserie }: { brasserie: Brasserie }) {
  const { cuisine } = brasserie
  if (cuisine === undefined || !enActivite(brasserie)) return null
  return (
    <div data-testid="fiche-cuisine">
      <Titre partie className="fiche-titre">
        {t('Cuisine sur place')}
      </Titre>
      <p>
        <EnFrancais>{`« ${cuisine.extrait} »`}</EnFrancais>
      </p>
      <p className="fiche-aide">
        {t('D’après ')}
        <LienExterne href={cuisine.source}>{hoteDeSource(cuisine.source) ?? cuisine.source}</LienExterne>
        {t(', lu le {date}.', { date: libelleVerification(cuisine.verifieLe) })}
      </p>
    </div>
  )
}
