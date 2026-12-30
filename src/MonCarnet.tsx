import type { ReactNode, RefObject } from 'react'
import { ordreDuCarnet, resumeDuCarnet, type EntreeDuCarnet } from './core/carnet'
import { t } from './i18n'
import { Icone } from './Icone'
import { formaterDistance } from './core/distance'
import { libelleVerification } from './core/fiche'
import { etatDuCarnet } from './core/etat-du-carnet'
import type { Moment } from './core/recherche'
import { useMinute } from './crochets'
import { Badge } from './Badge'
import type { Brasserie } from './core/schema'

interface Props {
  entrees: readonly EntreeDuCarnet[]
  /** Faux tant que toutes les fiches ne sont pas arrivées : le carnet ne se dit pas vide trop tôt. */
  pret: boolean
  /** Le départ choisi, en mots ; absent, aucune distance n'est dite (S562). */
  depart?: string | undefined
  /** La réserve sur la position, quand elle est approximative (S726, #531). */
  precision?: string | null
  /** Le moment choisi sous « Quand ? » (S721) : le carnet le suit, comme la liste. */
  moment?: Moment | undefined
  /** Ouvre la fiche dans la liste. */
  onVoir: (nom: string) => void
  titre: RefObject<HTMLHeadingElement>
  /** Sur téléphone : le bouton du carnet vide, qui mène à la liste. */
  onListe?: (() => void) | undefined
  /** Des favoris, visites ou notes de brasseries disparues, montrés plus bas : le carnet n'est pas vide (S801, #629). */
  disparues: boolean
  /** Mène à « Ouvrir une sauvegarde » (S790) ; absent quand ce navigateur ne garde rien. */
  onReprendre?: (() => void) | undefined
  /** Ce que le carnet garde et permet : tournée, partage, sauvegarde, effacement. */
  children: ReactNode
}

/** L'état du moment, avec les mots de la liste (S562) ; rien quand la fiche n'en dit rien. */
function Etat({ fiche, instant, moment }: { fiche: Brasserie; instant: Date; moment: Moment | undefined }) {
  const etat = etatDuCarnet(fiche, instant, moment)
  if (etat === undefined) return null
  return (
    <p className="ligne-ouvert" data-testid="carnet-etat">
      {etat}
    </p>
  )
}

/**
 * L'écran « Mon carnet » (S495, #342) : ce que la personne a gardé, relu d'un
 * coup, sans rouvrir chaque fiche. Tout vient de l'appareil ; rien ne part.
 */
export function MonCarnet({ entrees, pret, depart, precision, moment, onVoir, titre, onListe, onReprendre, disparues, children }: Props) {
  const instant = useMinute()
  const reprendre = onReprendre !== undefined && (
    <span className="depart-actions">
      <button type="button" onClick={onReprendre} data-testid="carnet-vers-sauvegarde">
        {t('Reprendre une sauvegarde')}
      </button>
    </span>
  )
  return (
    <section className="carnet" aria-labelledby="titre-carnet" data-testid="mon-carnet">
      <h2 id="titre-carnet" tabIndex={-1} ref={titre}>
        {t('Mon carnet')}
      </h2>
      {entrees.length === 0 ? (
        <>
        <p className="champ-aide carnet-vide" data-testid="carnet-vide">
          {pret
            ? disparues
              ? t('Aucune brasserie de la liste dans votre carnet. Ouvrez-en une, puis « Favori », « J’y suis allé·e » ou écrivez une note : elle apparaîtra ici.')
              : t('Votre carnet est vide. Ouvrez une brasserie de la liste, puis « Favori », « J’y suis allé·e » ou écrivez une note : elle apparaîtra ici.')
            : t('Votre carnet arrive avec les fiches…')}
          {pret && onListe !== undefined && (
            <span className="depart-actions">
              <button type="button" onClick={onListe} data-testid="carnet-vers-liste">
                {t('Aller à la liste')}
              </button>
            </span>
          )}
        </p>
        {onReprendre !== undefined && (
          <div className="champ-aide carnet-vide" data-testid="carnet-reprise">
            {t('Vos favoris, visites et notes sont sur un autre appareil ? Enregistrez-y une sauvegarde, puis ouvrez-la ici.')}
            {reprendre}
          </div>
        )}
        </>
      ) : (
        <>
        <p className="champ-aide carnet-resume" data-testid="carnet-resume">
          {resumeDuCarnet(entrees)}
          {ordreDuCarnet(entrees.length, depart) !== undefined && <span data-testid="carnet-ordre">{ordreDuCarnet(entrees.length, depart)}</span>}
        </p>
        {precision != null && (
          <p className="champ-aide" data-testid="carnet-precision">
            {precision}
          </p>
        )}
        <ul className="carnet-liste" data-testid="carnet-liste" aria-labelledby="titre-carnet">
          {entrees.map((e) => (
            <li key={e.fiche.n} className="carnet-entree" data-testid="carnet-entree">
              <div className="carnet-qui">
                  <h3>{e.fiche.n}</h3>
                  <p className="ligne-lieu">
                    {e.fiche.c} ({e.fiche.d})
                    {e.km !== undefined && (
                      <>
                        {' '}
                        {/* Pas de « · » : la pastille sépare, et il restait seul en bout de ligne. */}
                        <span className="lecteur-seul">, </span>
                        <span className="ligne-distance" data-testid="carnet-distance">{formaterDistance(e.km)}</span>
                      </>
                    )}
                  </p>
              </div>
              <Etat fiche={e.fiche} instant={instant} moment={moment} />
              <p className="carnet-accueil" data-testid="carnet-accueil">
                <Badge brasserie={e.fiche} fermee={t('Fermée')} />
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
              {/* En dernier : au lecteur d'écran, l'état passe avant le
                  bouton (Inès) ; le CSS le pose à côté du nom. */}
              <div className="depart-actions carnet-voir">
                <button
                  type="button"
                  onClick={() => {
                    onVoir(e.fiche.n)
                  }}
                  data-testid="carnet-voir"
                  aria-label={t('Voir la fiche de {nom}', { nom: e.fiche.n })}
                >
                  {t('Voir la fiche')}
                </button>
              </div>
            </li>
          ))}
        </ul>
        {/* Le premier favori posé sur un téléphone neuf ne cache plus la reprise (S801, #629). */}
        {reprendre !== false && <div className="carnet-vide">{reprendre}</div>}
        </>
      )}
      {children}
    </section>
  )
}
