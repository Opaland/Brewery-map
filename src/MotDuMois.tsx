import type { MotDuMoisPublie } from './core/mot-du-mois'
import { libelleVerification } from './core/fiche'
import { langueCourante, t } from './i18n'

const MOIS = {
  fr: new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  en: new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
}

/**
 * S381 (#324) : le dernier mot du mois accepté par Cédric, dans « Quoi de
 * neuf ? ». Le texte est celui de l'IA, en français : Cédric a refusé la
 * traduction par l'IA (#326, 04/12). En anglais, `lang="fr"` le dit au
 * lecteur d'écran, et la ligne d'origine le dit avant le texte (Emma).
 */
export function MotDuMois({ mot }: { mot: MotDuMoisPublie | null }) {
  if (mot === null) return null
  const paragraphes = mot.texte
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== '')
  const mois = MOIS[langueCourante()].format(new Date(`${mot.mois}-01T00:00:00Z`))
  return (
    <div className="mot-du-mois" data-testid="mot-du-mois">
      <p className="mot-du-mois-titre">
        <strong>{t('Le mot du mois, {mois}', { mois })}</strong>
      </p>
      <p className="mot-du-mois-origine" data-testid="mot-du-mois-origine">
        {t('Rédigé le {date} par une IA (Claude), puis relu par Cédric. Ses chiffres sont ceux de ce jour-là.', {
          date: libelleVerification(mot.redigeLe),
        })}
        {/* Emma (S381) : le dire avant le texte, et dire que c'est un choix. */}
        {langueCourante() === 'en' && <> {t('Le texte n’existe qu’en français.')}</>}
      </p>
      <div lang="fr" data-testid="mot-du-mois-texte">
        {paragraphes.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </div>
  )
}
