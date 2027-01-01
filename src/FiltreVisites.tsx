import { phraseVisitesConnues } from './core/visite'
import { t } from './i18n'

interface Props {
  /** Fiches en activité dont on sait si elles se visitent, puis les brasseries qui se visitent. */
  renseignees: number
  possibles: number
  total: number
  /** Toutes les fiches sont là : sans elles, le compte n’est pas celui de la France. */
  entier: boolean
  valeur: boolean
  onChange: (v: boolean) => void
}

/** Le filtre « visites » (S415, #384) : il dit combien de fiches le savent. */
export function FiltreVisites({ renseignees, possibles, total, entier, valeur, onChange }: Props) {
  return (
    <div className="champ">
      <label className="case">
        <input
          type="checkbox"
          checked={valeur}
          onChange={(e) => {
            onChange(e.target.checked)
          }}
          data-testid="se-visite"
        />
        {entier
          ? t('Seulement les brasseries qui se visitent ({n} dans toute la France)', { n: possibles })
          : t('Seulement les brasseries qui se visitent ({n})', { n: possibles })}
      </label>
      <span className="champ-aide" data-testid="visites-part">
        {phraseVisitesConnues(renseignees, total)}
      </span>
    </div>
  )
}
