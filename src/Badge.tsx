import { CATEGORIES } from './core/categories'
import { estDeOsm } from './core/osm-france'
import type { Brasserie } from './core/schema'
import { t } from './i18n'

/**
 * Ce qu'on peut y faire, avec ses réserves : le même dans la liste et dans
 * « Mon carnet » (S562). Le carnet disait « Vente ouverte maintenant » d'une
 * fiche de confiance faible sans le « Vérifiez avant d'y aller » de la liste.
 * `fermee` : le mot d'une brasserie qui a cessé son activité.
 */
export function Badge({ brasserie, fermee = t('fermée') }: { brasserie: Brasserie; fermee?: string }) {
  return (
    <span className={`badge cat-${String(brasserie.cat)}`}>
      <span className="pastille" aria-hidden="true" />
      {t(CATEGORIES[brasserie.cat])}
      {/* Distincte du vérifié sans ouvrir la fiche (revue persona S25). */}
      {estDeOsm(brasserie) && (
        <span className="badge-osm" data-testid="badge-osm">
          {' '}
          · OpenStreetMap
        </span>
      )}
      {/* Décision #39 : la confiance faible dit quoi faire, dès la ligne. */}
      {brasserie.conf === 'faible' && (
        <span className="badge-verifier" data-testid="badge-verifier">
          {' '}
          {t('Vérifiez avant d’y aller.')}
        </span>
      )}
      {/* Décision #35 : une fiche fermée ne paraît que cherchée par son nom. */}
      {brasserie.fermee !== undefined && (
        <span className="badge-fermee" data-testid="badge-fermee">
          {' '}
          · {fermee}
        </span>
      )}
    </span>
  )
}
