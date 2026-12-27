import type { ReactNode, RefObject } from 'react'
import type { EntreeDuCarnet } from './core/carnet'
import { t } from './i18n'
import { Icone } from './Icone'
import { libelleVerification } from './core/fiche'
import { CATEGORIES } from './core/categories'

interface Props {
  entrees: readonly EntreeDuCarnet[]
  /** Faux tant que toutes les fiches ne sont pas arrivées : le carnet ne se dit pas vide trop tôt. */
  pret: boolean
  /** Ouvre la fiche dans la liste. */
  onVoir: (nom: string) => void
  titre: RefObject<HTMLHeadingElement>
  /** Sur téléphone : le bouton du carnet vide, qui mène à la liste. */
  onListe?: (() => void) | undefined
  /** Ce que le carnet garde et permet : tournée, partage, sauvegarde, effacement. */
  children: ReactNode
}

/**
 * L'écran « Mon carnet » (S495, #342) : ce que la personne a gardé, relu d'un
 * coup, sans rouvrir chaque fiche. Tout vient de l'appareil ; rien ne part.
 */
export function MonCarnet({ entrees, pret, onVoir, titre, onListe, children }: Props) {
  return (
    <section className="carnet" aria-labelledby="titre-carnet" data-testid="mon-carnet">
      <h2 id="titre-carnet" tabIndex={-1} ref={titre}>
        {t('Mon carnet')}
      </h2>
      {entrees.length === 0 ? (
        <p className="champ-aide carnet-vide" data-testid="carnet-vide">
          {pret
            ? t('Votre carnet est vide. Ouvrez une brasserie de la liste, puis « Ajouter à mes favoris », « J’y suis allé·e » ou écrivez une note : elle apparaîtra ici.')
            : t('Votre carnet arrive avec les fiches…')}
          {pret && onListe !== undefined && (
            <span className="depart-actions">
              <button type="button" onClick={onListe} data-testid="carnet-vers-liste">
                {t('Aller à la liste')}
              </button>
            </span>
          )}
        </p>
      ) : (
        <ul className="carnet-liste" data-testid="carnet-liste" aria-labelledby="titre-carnet">
          {entrees.map((e) => (
            <li key={e.nom} className="carnet-entree" data-testid="carnet-entree">
              <h3>{e.nom}</h3>
              <p className="ligne-lieu">
                {e.commune} ({e.departement})
              </p>
              <p className="carnet-accueil" data-testid="carnet-accueil">
                <span className={`badge cat-${String(e.categorie)}`}>
                  <span className="pastille" aria-hidden="true" />
                  {t(CATEGORIES[e.categorie])}
                </span>
                {e.fermee && <span className="badge-fermee">{t('Fermée')}</span>}
              </p>
              {(e.favori || e.visite !== undefined) && (
                <p className="carnet-marques">
                  {e.favori && (
                    <span data-testid="carnet-favori">
                      <Icone nom="favori" /> {t('Favori')}
                    </span>
                  )}
                  {e.visite !== undefined && (
                    <span data-testid="carnet-visite">
                      <Icone nom="visite" /> {t('Visitée le {date}', { date: libelleVerification(e.visite) })}
                    </span>
                  )}
                </p>
              )}
              {e.note !== undefined && (
                <p className="carnet-note" data-testid="carnet-note">
                  <span className="ligne-note-titre">{t('Ma note : ')}</span>
                  {e.note}
                </p>
              )}
              <div className="depart-actions">
                <button
                  type="button"
                  onClick={() => {
                    onVoir(e.nom)
                  }}
                  data-testid="carnet-voir"
                  aria-label={t('Voir la fiche de {nom}', { nom: e.nom })}
                >
                  {t('Voir la fiche')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {children}
    </section>
  )
}
