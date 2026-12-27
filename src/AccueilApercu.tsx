import { CATEGORIES, ORDRE_CATEGORIES } from './core/categories'
import type { Apercu } from './core/apercu'
import { langueCourante, t } from './i18n'
import { ouvrirAide } from './ouvrirAide'
import { Picto } from './Picto'

/**
 * À côté de « Par où commencer ? », sur ordinateur (S643, #536) : combien de
 * brasseries, et ce que l'application en dit. Des nombres comptés sur les
 * fiches chargées, jamais écrits à la main. Écarté : une carte de France,
 * qui coûterait MapLibre et ses tuiles à qui n'a rien demandé.
 */
export function AccueilApercu({ apercu }: { apercu: Apercu }) {
  return (
    <aside className="accueil-apercu" aria-labelledby="titre-apercu" data-testid="accueil-apercu">
      <h2 id="titre-apercu">
        {t('{n} brasseries, dans {d} départements', { n: apercu.total.toLocaleString(langueCourante()).replace('\u202f', '\u00a0'), d: apercu.departements })}
      </h2>
      <p>{t('Ce qu’on peut y faire, d’après leurs sources :')}</p>
      <ul className="aide-categories">
        {ORDRE_CATEGORIES.map((cat) => (
          <li key={cat} className={`cat-${String(cat)}`}>
            <span className="pastille" aria-hidden="true">
              <Picto cat={cat} />
            </span>
            <span>{t(CATEGORIES[cat])}</span>
            <strong>{apercu.parCategorie[cat]}</strong>
          </li>
        ))}
      </ul>
      <p className="champ-aide">
        {t('« À confirmer » : pas établi en entier, la fiche dit pourquoi.')}
        {apercu.osm > 0 && ` ${t('{n} d’entre elles sont seulement repérées sur OpenStreetMap.', { n: apercu.osm })}`}
      </p>
      <button
        type="button"
        className="lien-bouton"
        onClick={() => {
          ouvrirAide('confiance')
        }}
        data-testid="apercu-aide"
      >
        {t('Comment les fiches sont vérifiées')}
      </button>
    </aside>
  )
}
