import { idAcces, phraseAcces, phraseAccesInconnu, reserveAcces } from './core/acces'
import { enActivite } from './core/activite'
import { hoteDeSource, libelleVerification } from './core/fiche'
import type { Brasserie } from './core/schema'
import { EnFrancais } from './EnFrancais'
import { t } from './i18n'
import { LienExterne } from './LienExterne'
import { Titre } from './Titre'

/** L'entrée et les toilettes, d'après leur source (S701, #383)  ; « à confirmer » quand aucune ne le dit. */
export function Acces({ brasserie }: { brasserie: Brasserie }) {
  const { acces } = brasserie
  if (!enActivite(brasserie)) return null
  if (acces === undefined) {
    const phrase = phraseAccesInconnu(brasserie)
    return phrase === '' ? null : (
      <p className="fiche-aide" data-testid="fiche-acces-inconnu">
        {phrase}
      </p>
    )
  }
  return (
    <div data-testid="fiche-acces">
      <Titre partie className="fiche-titre" id={idAcces(brasserie)} tabIndex={-1}>
        {t('L’entrée et les toilettes')}
      </Titre>
      <p>{phraseAcces(acces)}</p>
      {acces.extrait !== undefined && (
        <p>
          <EnFrancais>{`« ${acces.extrait} »`}</EnFrancais>
        </p>
      )}
      <p className="fiche-aide">
        {t('D’après ')}
        <LienExterne href={acces.source}>{acces.extrait === undefined ? 'acceslibre' : (hoteDeSource(acces.source) ?? acces.source)}</LienExterne>
        {t(', lu le {date}.', { date: libelleVerification(acces.verifieLe) })} {reserveAcces(brasserie, acces)}
      </p>
    </div>
  )
}
