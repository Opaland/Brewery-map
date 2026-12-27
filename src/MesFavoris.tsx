import { Groupe } from './Groupe'
import { t } from './i18n'

interface PropsFiltres {
  /** Sur « Par où commencer ? » (S488), sans liste : ce qui la filtre ou la montre du doigt se tait. */
  surAccueil: boolean
  /** Les favoris encore présents dans les données. */
  nbFavoris: number
  seulement: boolean
  onSeulement: (v: boolean) => void
  /** Mon carnet (S35) : combien de visites, et le filtre « pas encore visitées ». */
  nbVisites: number
  pasVisitees: boolean
  onPasVisitees: (v: boolean) => void
  /** « Seulement les brasseries visitées ou avec ma note » (S350) : combien de brasseries visitées ou avec ma note. */
  nbCarnet: number
  carnetSeulement: boolean
  onCarnetSeulement: (v: boolean) => void
  /** Sur ordinateur, où il n'y a pas de barre des écrans : mène au carnet, plus bas dans la page. */
  onCarnet?: (() => void) | undefined
}

/**
 * Les trois cases qui filtrent la liste sur les favoris et le carnet. Elles
 * restent dans « Plus de filtres » : ce sont des filtres (S495, #342). Le
 * reste (tournée, partage, ce qui est gardé) est dans l'écran « Mon carnet ».
 */
export function MesFavoris({
  surAccueil,
  nbFavoris,
  seulement,
  onSeulement,
  nbVisites,
  pasVisitees,
  onPasVisitees,
  nbCarnet,
  carnetSeulement,
  onCarnetSeulement,
  onCarnet,
}: PropsFiltres) {
  return (
    <Groupe className="depart" testid="mes-favoris" titre={t('Mes favoris')}>
      <label className="case">
        <input
          type="checkbox"
          checked={seulement}
          onChange={(e) => {
            onSeulement(e.target.checked)
          }}
          data-testid="favoris-seulement"
        />
        {t('Afficher seulement mes favoris ({n})', { n: nbFavoris })}
      </label>
      {!surAccueil && (
      <label className="case">
        <input
          type="checkbox"
          checked={pasVisitees}
          onChange={(e) => {
            onPasVisitees(e.target.checked)
          }}
          data-testid="pas-visitees"
        />
        {nbVisites > 1 ? t('Seulement les brasseries pas encore visitées ({n} visitées)', { n: nbVisites }) : t('Seulement les brasseries pas encore visitées ({n} visitée)', { n: nbVisites })}
      </label>
      )}
      {/* Le carnet n'avait pas d'écran à lui (A26) : Cédric a choisi une case (22/10). */}
      <label className="case">
        <input
          type="checkbox"
          checked={carnetSeulement}
          onChange={(e) => {
            onCarnetSeulement(e.target.checked)
          }}
          data-testid="carnet-seulement"
        />
        {t('Seulement les brasseries visitées ou avec ma note ({n})', { n: nbCarnet })}
      </label>
      {nbFavoris === 0 && !surAccueil && (
        <p className="champ-aide">
          {t('Touchez une brasserie de la liste, puis « Favori ».')}
        </p>
      )}
      {onCarnet !== undefined && (
        <div className="depart-actions">
          <button type="button" onClick={onCarnet} data-testid="vers-carnet">
            {t('Voir mon carnet')}
          </button>
        </div>
      )}
    </Groupe>
  )
}
