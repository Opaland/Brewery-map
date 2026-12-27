import { Groupe } from './Groupe'
import { ouvrirAide } from './ouvrirAide'
import { t } from './i18n'
import { LienExterne } from './LienExterne'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { PHRASE_DU_RETOUR } from './core/itineraire'
import type { EtapeImage } from './core/image-tournee'
import { AideGpx, GpxTournee, JoursDeTournee } from './GpxTournee'
import { ImageTournee } from './ImageTournee'
import { texteDesFavoris } from './core/favoris-texte'
import { usePartage } from './partager'
import type { Brasserie } from './core/schema'
import { etapesAVerifier } from './core/tournee'

/** Seuil de présentation (AGENTS.md §2) : plus long qu'un double toucher (300 ms au plus sur Android), trop court pour gêner. */
const DELAI_AVANT_OUI_MS = 700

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

interface PropsGarde {
  /** Les fiches favorites en activité, une fois toutes les fiches arrivées (S482). */
  fichesFavorites: readonly Brasserie[]
  /** Les favoris dont le nom n'est plus dans les données. */
  orphelins: readonly string[]
  onRetirerOrphelins: () => void
  /** Les brasseries de visites ou de notes qui ne sont plus dans les données (A16). */
  carnetOrphelins: readonly string[]
  onRetirerCarnetOrphelins: () => void
  /** Vrai quand ce navigateur ne laisse rien garder (navigation privée…). */
  stockageDisponible: boolean
  versionFuture: boolean
  /** Le carnet est à l'écran : ni sur un autre écran du téléphone, ni replié. */
  montre: boolean
  onEffacer: () => void
  /** Ma tournée (S27) : les étapes dans l'ordre, et le lien qui les ouvre. */
  tournee?: { etapes: readonly string[]; image: readonly EtapeImage[]; lien: string; fiches: readonly Brasserie[]; total: number; sansDepart?: boolean }
  /** Ce qui suit l'effacement dans le repli « gardés sur cet appareil » (S37 : la sauvegarde). */
  children?: ReactNode
}

/**
 * Le menu de partage du téléphone, ou le presse-papiers. Le texte se
 * compose dans l'appareil, au geste ; rien ne part d'ici.
 */
function FavorisEnTexte({ fiches }: { fiches: readonly Brasserie[] }) {
  const { etat, partager: remettre } = usePartage()
  const partager = () => {
    const text = texteDesFavoris(fiches, window.location.href)
    remettre({ text }, text)
  }
  return (
    <div className="depart-actions carnet-bloc">
      <h3>{t('Partager mes favoris')}</h3>
      {/* Dit avant le geste ce qui part, et ce qui ne part pas (Léa, S482). */}
      <p className="fiche-aide" data-testid="favoris-texte-aide">
        {t('Noms, communes, adresses et liens de vos favoris ; ni votre départ, ni vos visites, ni vos notes.')}
      </p>
      <button type="button" onClick={partager} data-testid="favoris-texte">
        {t('Partager la liste en texte')}
      </button>
      <span className="champ-aide" role="status" data-testid="favoris-texte-etat">
        {etat.dit !== '' && (
          <span key={etat.n}>
            {etat.dit === 'partage'
              ? t('Liste remise au menu de partage.')
              : etat.dit === 'copie'
                ? t('Liste copiée.')
                : t('Copie impossible ici.')}
          </span>
        )}
      </span>
    </div>
  )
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

/**
 * Ce que le carnet garde et permet (S9, S27, S37, S482) : le partage des
 * favoris, la tournée, les noms disparus, et ce qui est gardé sur l'appareil.
 * La phrase dit où vivent ces choix : sur l'appareil, nulle part ailleurs —
 * et comment les effacer.
 */
export function CarnetGarde({
  fichesFavorites,
  orphelins,
  onRetirerOrphelins,
  carnetOrphelins,
  onRetirerCarnetOrphelins,
  stockageDisponible,
  versionFuture,
  montre,
  onEffacer,
  tournee,
  children,
}: PropsGarde) {
  // Effacer se confirme : un toucher de travers ne doit pas coûter tous les
  // favoris (revue Marie S9).
  const [confirmer, setConfirmer] = useState(false)
  const aVerifier = etapesAVerifier(tournee?.fiches ?? [])
  // « Oui, tout effacer » attend un instant (S563) : au doigt, le navigateur
  // recale le toucher sur le bouton voisin, et le second d'un double toucher
  // effaçait tout.
  const [arme, setArme] = useState(false)
  useEffect(() => {
    if (!confirmer) return
    const minuterie = window.setTimeout(() => {
      setArme(true)
    }, DELAI_AVANT_OUI_MS)
    return () => {
      window.clearTimeout(minuterie)
      setArme(false)
    }
  }, [confirmer])
  // On quitte l'écran : la question ne reste pas posée (S24, S563).
  const [montreVu, setMontreVu] = useState(montre)
  if (montreVu !== montre) {
    setMontreVu(montre)
    setConfirmer(false)
  }
  const boutonEffacer = useRef<HTMLButtonElement>(null)
  const boutonAnnuler = useRef<HTMLButtonElement>(null)
  return (
    <div className="carnet-garde" data-testid="carnet-garde">
      {/* Les favoris en texte (S482) : adresses et liens, ce que l'image de
          la tournée ne porte pas. */}
      {fichesFavorites.length > 0 && <FavorisEnTexte fiches={fichesFavorites} />}
      {/* Ma tournée (S27 ; idée vue sur les circuits des distilleries
          écossaises et la route du cidre). */}
      {/* Sans départ (S488), pas de tournée : le dire, plutôt que de la cacher. */}
      {tournee?.sansDepart === true && tournee.total >= 2 && (
        <p className="champ-aide" data-testid="tournee-sans-depart">
          {t('Choisissez un point de départ pour préparer une tournée de vos favoris.')}
        </p>
      )}
      {tournee !== undefined && tournee.etapes.length >= 2 && (
        <div className="tournee carnet-bloc" data-testid="tournee">
          <h3>{t('Ma tournée')}</h3>
          <p className="champ-aide">
            {t('Ma tournée :')}{' '}
            {tournee.etapes.join(' → ')}
            {tournee.total > tournee.etapes.length
              ? ` ${t('(les {n} plus proches sur {total} : Google Maps n’en ouvre pas plus d’un coup sur téléphone)', { n: tournee.etapes.length, total: tournee.total })}`
              : ''}
            .
          </p>
          {/* Une tournée enchaîne plusieurs brasseries : penser au retour (S410, #379). */}
          <p className="champ-aide" data-testid="tournee-retour">
            {t(PHRASE_DU_RETOUR)}
          </p>
          {/* Le lien envoie des lieux que la carte n'a pas situés : le dire avant lui (S508, Hugo). */}
          {aVerifier.length > 0 && (
            <p className="champ-aide" data-testid="tournee-a-verifier">
              {t('À vérifier dans Google Maps avant de partir, car cette carte n’en situe pas l’adresse : {liste}.', { liste: aVerifier.map((b) => b.n).join(', ') })}
            </p>
          )}
          <LienExterne className="bouton-lien" href={tournee.lien} testid="tournee-lien">
            {t('Ouvrir la tournée dans Google Maps')}
          </LienExterne>
          {/* Les jours où toutes sont annoncées ouvertes (S407, #376). */}
          <JoursDeTournee etapes={tournee.fiches} />
          {/* Dit avant les gestes, à la vue (Léa, S34, S407) ; le détail se replie (S649). */}
          <p className="champ-aide" data-testid="tournee-vie-privee">
            {t('Rien de ce que vous emportez n’écrit votre départ ni votre position, mais il se devine : ce sont les étapes les plus proches, la plus proche d’abord. Google Maps, lui, part de votre position s’il y a accès. Vérifiez avant de partir que chaque brasserie vous accueille.')}
          </p>
          <details className="tournee-detail" data-testid="tournee-detail">
            <summary>{t('Ce que contiennent le lien, l’image et le fichier')}</summary>
            <p className="champ-aide">
              {t('L’ordre se calcule dans cet appareil, de proche en proche depuis votre départ. Le lien ne contient que les brasseries. L’image ne nomme que les étapes, dans l’ordre.')}
            </p>
            <AideGpx etapes={tournee.fiches} />
          </details>
          <div className="depart-actions">
            {/* L'image de la tournée (S34), composée dans ce téléphone. */}
            <ImageTournee etapes={tournee.image} />
            {/* Le même trajet pour une application de vélo ou de randonnée (S407). */}
            <GpxTournee etapes={tournee.fiches} />
          </div>
        </div>
      )}
      {orphelins.length > 0 && (
        <div className="champ-aide" data-testid="favoris-orphelins">
          <p>
            {orphelins.length === 1
              ? t('Un favori n’est plus dans la liste des brasseries (renommée ou retirée) : {liste}.', { liste: orphelins.join(', ') })
              : t('{n} favoris ne sont plus dans la liste des brasseries (renommée ou retirée) : {liste}.', {
                  n: orphelins.length,
                  liste: orphelins.join(', '),
                })}
          </p>
          <div className="depart-actions">
            <button type="button" onClick={onRetirerOrphelins} data-testid="retirer-orphelins">
              {t('Les retirer de mes favoris')}
            </button>
          </div>
        </div>
      )}
      {carnetOrphelins.length > 0 && (
        <div className="champ-aide" data-testid="carnet-orphelins">
          <p>
            {carnetOrphelins.length === 1
              ? t('Votre carnet garde une visite ou une note sur une brasserie qui n’est plus dans l’application (renommée ou retirée) : {liste}. Elles ne s’affichent plus nulle part.', {
                  liste: carnetOrphelins.join(', '),
                })
              : t('Votre carnet garde des visites ou des notes sur {n} brasseries qui ne sont plus dans l’application (renommées ou retirées) : {liste}. Elles ne s’affichent plus nulle part.', {
                  n: carnetOrphelins.length,
                  liste: carnetOrphelins.join(', '),
                })}
          </p>
          <div className="depart-actions">
            <button type="button" onClick={onRetirerCarnetOrphelins} data-testid="retirer-carnet-orphelins">
              {t('Effacer ces visites et ces notes')}
            </button>
          </div>
        </div>
      )}
      {/* Replié derrière une phrase : déplié, ce bloc faisait 294 px avant la
          liste sur téléphone (S24). Sans stockage, l'avertissement reste
          visible : il change ce que la personne doit savoir. */}
      {stockageDisponible ? (
        <details
          className="confidentialite"
          data-testid="stockage-details"
          // Refermé, il ne garde pas « Oui, tout effacer » prêt à un toucher
          // (revue adverse S24).
          onToggle={(e) => {
            if (!e.currentTarget.open) setConfirmer(false)
          }}
        >
          <summary>{t('Gardés sur cet appareil seulement')}</summary>
          <p className="champ-aide" data-testid="stockage-texte">
            {t('Vos favoris, vos visites, vos notes et vos réglages : l’application ne les envoie à personne. « Effacer » les retire, avec le fond de carte déjà vu.')}{' '}
            <button
              type="button"
              className="lien-bouton"
              onClick={() => {
                ouvrirAide('vie-privee')
              }}
              data-testid="carnet-vie-privee"
            >
              {t('Tout sur votre vie privée')}
            </button>
          </p>
          {children}
          <div className="depart-actions carnet-effacer">
            {confirmer ? (
              <>
                <p className="champ-aide" id="effacer-consequence">
                  {t('Tout effacer de cet appareil ? Sans sauvegarde, rien ne pourra être retrouvé.')}
                </p>
                {/* « Annuler » d'abord, avec le focus (S563) : un double
                    toucher ou deux « Entrée » n'effacent rien. */}
                <button
                  type="button"
                  ref={boutonAnnuler}
                  aria-describedby="effacer-consequence"
                  onClick={() => {
                    flushSync(() => {
                      setConfirmer(false)
                    })
                    boutonEffacer.current?.focus()
                  }}
                  data-testid="annuler-effacer"
                >
                  {t('Annuler')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmer(false)
                    onEffacer()
                  }}
                  disabled={!arme}
                  data-testid="confirmer-effacer"
                >
                  {t('Oui, tout effacer')}
                </button>
              </>
            ) : (
              <button
                type="button"
                ref={boutonEffacer}
                onClick={() => {
                  // Le focus fait défiler : les deux réponses ne restent pas sous la barre du bas.
                  flushSync(() => {
                    setConfirmer(true)
                  })
                  boutonAnnuler.current?.focus()
                }}
                data-testid="tout-effacer"
              >
                {t('Effacer favoris, visites, notes et réglages')}
              </button>
            )}
          </div>
        </details>
      ) : versionFuture ? (
        <div className="confidentialite">
          <p className="champ-aide" data-testid="stockage-texte">
            {t('Une version plus récente de Mousse de Poche a gardé vos favoris, vos visites, vos notes et vos réglages sur cet appareil : cette page les lit sans les modifier. Rechargez-la pour retrouver la dernière version.')}
          </p>
          {children}
        </div>
      ) : (
        <p className="champ-aide" data-testid="stockage-texte">
          {t('Ce navigateur ne permet pas de garder vos favoris, vos visites, vos notes et vos réglages (navigation privée, ou stockage bloqué) : ils seront oubliés en fermant la page.')}
        </p>
      )}
    </div>
  )
}
