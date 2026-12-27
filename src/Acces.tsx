import { phraseAcces } from './core/acces'
import { enActivite } from './core/activite'
import { libelleVerification } from './core/fiche'
import type { Brasserie } from './core/schema'
import { t } from './i18n'
import { LienExterne } from './LienExterne'
import { Titre } from './Titre'

/** L'entrée et les toilettes, d'après leur source (S701, #383)  ; « à confirmer » quand aucune ne le dit. */
export function Acces({ brasserie }: { brasserie: Brasserie }) {
  const { acces } = brasserie
  if (!enActivite(brasserie)) return null
  if (acces === undefined) {
    // Le silence laissait chercher (Nadia, S701) ; « À confirmer » dit déjà tout d'une fiche de catégorie 0.
    return brasserie.cat === 0 ? null : (
      <p className="fiche-aide" data-testid="fiche-acces-inconnu">
        {t('L’entrée et les toilettes : à confirmer auprès de la brasserie.')}
      </p>
    )
  }
  return (
    <div data-testid="fiche-acces">
      <Titre partie className="fiche-titre">
        {t('L’entrée et les toilettes')}
      </Titre>
      <p>{phraseAcces(acces)}</p>
      <p className="fiche-aide">
        {t('D’après ')}
        <LienExterne href={acces.source}>acceslibre</LienExterne>
        {t(', lu le {date}. Nous ne savons pas qui l’a relevé, et ne l’avons pas vérifié sur place : en cas de doute, demandez à la brasserie.', { date: libelleVerification(acces.verifieLe) })}
      </p>
    </div>
  )
}
