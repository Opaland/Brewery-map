import { hoteDeSource, libelleVerification } from './core/fiche'
import { EnFrancais } from './EnFrancais'
import { t } from './i18n'
import { LienExterne } from './LienExterne'
import { Titre } from './Titre'

/** Une partie de la fiche faite des mots d'une page : la citation, la page, le jour (S780, S415). */
export function BlocCite({ testid, titre, phrase, bloc }: { testid: string; titre: string; phrase?: string; bloc: { extrait: string; source: string; verifieLe: string } }) {
  return (
    <div data-testid={testid}>
      <Titre partie className="fiche-titre">
        {titre}
      </Titre>
      {phrase !== undefined && <p>{phrase}</p>}
      <p>
        <EnFrancais>{`« ${bloc.extrait} »`}</EnFrancais>
      </p>
      <p className="fiche-aide">
        {t('D’après ')}
        <LienExterne href={bloc.source}>{hoteDeSource(bloc.source) ?? bloc.source}</LienExterne>
        {t(', lu le {date}.', { date: libelleVerification(bloc.verifieLe) })}
      </p>
    </div>
  )
}
