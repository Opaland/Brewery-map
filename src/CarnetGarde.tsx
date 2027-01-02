import { ouvrirAide } from './ouvrirAide'
import { t } from './i18n'
import { LienExterne } from './LienExterne'
import { LimiteDeChargement } from './LimiteDeChargement'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { PHRASE_DU_RETOUR } from './core/itineraire'
import type { Point } from './core/distance'
import { AideGpx, GpxTournee, JoursDeTournee } from './GpxTournee'
import { ImageTournee } from './ImageTournee'
import { texteDeLaTournee, texteDesFavoris } from './core/favoris-texte'
import { usePartage } from './partager'
import { libelleVerification } from './core/fiche'
import type { Preferences } from './core/preferences'
import type { Brasserie } from './core/schema'
import { ETAPES_MAX, etapesAVerifier, preparerTournee } from './core/tournee'

const ArretsDeTournee = lazy(() => import('./ArretProche').then((m) => ({ default: m.ArretsDeTournee })))

/** Seuil de présentation (AGENTS.md §2) : plus long qu'un double toucher (300 ms au plus sur Android), trop court pour gêner. */
const DELAI_AVANT_OUI_MS = 700

/** Les visites et les notes gardées. */
type Contenu = Pick<Preferences, 'visites' | 'notes'>

interface ChoixDesEtapes {
  depart: Point | undefined
  /** Absentes : ce sont les plus proches. */
  cochees: readonly string[] | undefined
  onChoisir: (etapes: readonly string[] | undefined) => void
}

/** Cocher les étapes parmi ses favoris (S794, #612), sans en retirer un. */
function ChoisirLesEtapes({ etapes, parmi, choix }: { etapes: readonly string[]; parmi: readonly Brasserie[]; choix: ChoixDesEtapes }) {
  const plein = etapes.length >= ETAPES_MAX
  return (
    <details className="tournee-detail" data-testid="tournee-choix">
      <summary>{t('Choisir les étapes ({n} sur {total})', { n: etapes.length, total: parmi.length })}</summary>
      <div role="group" aria-label={t('Étapes de la tournée')}>
        {parmi.map(({ n: nom, c: commune }) => {
          const cochee = etapes.includes(nom)
          return (
            <label key={nom} className="case">
              <input
                type="checkbox"
                checked={cochee}
                disabled={plein && !cochee}
                onChange={() => {
                  // Par nom : l'ordre gardé ne dit rien du départ (revue adverse S794).
                  choix.onChoisir((cochee ? etapes.filter((e) => e !== nom) : [...etapes, nom]).sort())
                }}
              />
              {commune === '' ? nom : `${nom} · ${commune}`}
            </label>
          )
        })}
      </div>
      {plein && parmi.length > ETAPES_MAX && (
        <p className="champ-aide" data-testid="tournee-plein">
          {t('Quatre étapes au plus : décochez-en une pour en choisir une autre.')}
        </p>
      )}
      {choix.cochees !== undefined && (
        <button
          type="button"
          onClick={(e) => {
            // Le bouton disparaît : le focus revient au titre du repli.
            e.currentTarget.closest('details')?.querySelector('summary')?.focus()
            choix.onChoisir(undefined)
          }}
          data-testid="tournee-proches"
        >
          {t('Reprendre les plus proches')}
        </button>
      )}
    </details>
  )
}

interface PropsGarde {
  /** Les fiches favorites en activité, une fois toutes les fiches arrivées (S482). */
  fichesFavorites: readonly Brasserie[]
  /** Les favoris dont le nom n'est plus dans les données. */
  orphelins: readonly string[]
  onRetirerOrphelins: () => void
  /** Les brasseries de visites ou de notes qui ne sont plus dans les données (A16). */
  carnetOrphelins: readonly string[]
  /** Rend faux quand l'appareil n'a pas pu l'écrire. */
  onRetirerCarnetOrphelins: () => Promise<boolean>
  contenu: Contenu
  /** Vrai quand ce navigateur ne laisse rien garder (navigation privée…). */
  stockageDisponible: boolean
  versionFuture: boolean
  /** Le carnet est à l'écran : ni sur un autre écran du téléphone, ni replié. */
  montre: boolean
  onEffacer: () => void
  /** Ma tournée (S27, S794) : son départ, et les étapes cochées. */
  choix: ChoixDesEtapes
  /** Ce qui suit l'effacement dans le repli « gardés sur cet appareil » (S37 : la sauvegarde). */
  children?: ReactNode
}

/**
 * Le menu de partage du téléphone, ou le presse-papiers. Le texte se
 * compose dans l'appareil, au geste ; rien ne part d'ici.
 */
function EnvoyerEnTexte({ composer, testid, children }: { composer: () => string; testid: string; children: string }) {
  const { etat, partager } = usePartage()
  return (
    <>
      <button
        type="button"
        onClick={() => {
          const text = composer()
          partager({ text }, text)
        }}
        data-testid={testid}
      >
        {children}
      </button>
      <span className="champ-aide" role="status" data-testid={`${testid}-etat`}>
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
    </>
  )
}

function FavorisEnTexte({ fiches }: { fiches: readonly Brasserie[] }) {
  return (
    <div className="depart-actions carnet-bloc">
      <h3>{t('Partager mes favoris')}</h3>
      {/* Dit avant le geste ce qui part, et ce qui ne part pas (Léa, S482). */}
      <p className="fiche-aide" data-testid="favoris-texte-aide">
        {t('Noms, communes, adresses et liens de vos favoris ; ni votre départ, ni vos visites, ni vos notes.')}
      </p>
      <EnvoyerEnTexte composer={() => texteDesFavoris(fiches, window.location.href)} testid="favoris-texte">
        {t('Partager la liste en texte')}
      </EnvoyerEnTexte>
    </div>
  )
}

/**
 * Un effacement qui se confirme : un toucher de travers ne doit rien coûter
 * (revue Marie S9). Le même pour tout le carnet et pour les notes d'une
 * brasserie disparue (S790, #605).
 */
function EffacerAvecAccord({
  id,
  libelle,
  question,
  oui,
  montre,
  onOui,
}: {
  id: { bouton: string; annuler: string; confirmer: string; question: string }
  libelle: string
  question: string
  oui: string
  /** Faux quand le bouton quitte l'écran : la question ne reste pas posée (S24, S563). */
  montre: boolean
  onOui: () => void
}) {
  const [confirmer, setConfirmer] = useState(false)
  // « Oui » attend un instant (S563) : au doigt, le navigateur recale le
  // toucher sur le bouton voisin, et le second d'un double toucher effaçait
  // tout.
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
  const [montreVu, setMontreVu] = useState(montre)
  if (montreVu !== montre) {
    setMontreVu(montre)
    // En partant seulement : le dépli s'annonce après coup, et un toucher rapide
    // perdait sa question.
    if (!montre) setConfirmer(false)
  }
  const boutonEffacer = useRef<HTMLButtonElement>(null)
  const boutonAnnuler = useRef<HTMLButtonElement>(null)
  return (
    <div className="depart-actions carnet-effacer">
      {confirmer ? (
        <>
          <p className="champ-aide" id={id.question}>
            {question}
          </p>
          {/* « Annuler » d'abord, avec le focus (S563) : un double
              toucher ou deux « Entrée » n'effacent rien. */}
          <button
            type="button"
            ref={boutonAnnuler}
            aria-describedby={id.question}
            onClick={() => {
              flushSync(() => {
                setConfirmer(false)
              })
              boutonEffacer.current?.focus()
            }}
            data-testid={id.annuler}
          >
            {t('Annuler')}
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmer(false)
              onOui()
            }}
            disabled={!arme}
            data-testid={id.confirmer}
          >
            {oui}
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
          data-testid={id.bouton}
        >
          {libelle}
        </button>
      )}
    </div>
  )
}

/**
 * Les visites et les notes de brasseries disparues, montrées avant de
 * pouvoir s'effacer (S790, #605) : l'écran n'en disait que le nom.
 */
function CarnetDisparu({ noms, contenu, montre, onRetirer }: { noms: readonly string[]; contenu: Contenu; montre: boolean; onRetirer: () => Promise<boolean> }) {
  const [garde, setGarde] = useState<boolean>()
  const dit = useRef<HTMLParagraphElement>(null)
  const [montreVu, setMontreVu] = useState(montre)
  if (montreVu !== montre) {
    setMontreVu(montre)
    setGarde(undefined)
  }
  const effacer = async () => {
    const ecrit = await onRetirer()
    flushSync(() => {
      setGarde(ecrit)
    })
    // Le bouton est parti avec le bloc : le focus tombait sur `body`.
    dit.current?.focus()
  }
  if (noms.length === 0)
    return garde === undefined ? null : (
      <p className="champ-aide" tabIndex={-1} ref={dit} data-testid="carnet-orphelins-dit">
        {garde
          ? t('Ces visites et ces notes sont effacées de cet appareil.')
          : t('Cet appareil n’a pas pu enregistrer l’effacement : ces visites et ces notes reviendront à la prochaine ouverture.')}
      </p>
    )
  return (
    <div className="champ-aide" data-testid="carnet-orphelins">
      <p>
        {noms.length === 1
          ? t('Votre carnet garde une visite ou une note sur une brasserie qui n’est plus dans l’application (renommée ou retirée). Elle ne s’affiche plus qu’ici :')
          : t('Votre carnet garde des visites ou des notes sur {n} brasseries qui ne sont plus dans l’application (renommées ou retirées). Elles ne s’affichent plus qu’ici :', { n: noms.length })}
      </p>
      <ul>
        {noms.map((nom) => {
          const visite = contenu.visites.find((v) => v.nom === nom)
          const note = contenu.notes.find((n) => n.nom === nom)
          return (
            <li key={nom}>
              <strong>{nom}</strong>
              {visite !== undefined && <p>{t('Visitée le {date}', { date: libelleVerification(visite.date) })}</p>}
              {note !== undefined && (
                <p className="carnet-note">
                  {t('Ma note : ')}
                  {note.texte}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <EffacerAvecAccord
        id={{ bouton: 'retirer-carnet-orphelins', annuler: 'annuler-carnet-orphelins', confirmer: 'confirmer-carnet-orphelins', question: 'orphelins-consequence' }}
        libelle={t('Effacer ces visites et ces notes')}
        question={t('Effacer ces visites et ces notes de cet appareil ? Sans sauvegarde, elles ne pourront pas être retrouvées.')}
        oui={t('Oui, les effacer')}
        montre={montre}
        onOui={() => {
          void effacer()
        }}
      />
    </div>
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
  contenu,
  stockageDisponible,
  versionFuture,
  montre,
  onEffacer,
  choix,
  children,
}: PropsGarde) {
  const tournee = useMemo(() => preparerTournee(fichesFavorites, choix.depart, choix.cochees), [fichesFavorites, choix.depart, choix.cochees])
  const aVerifier = etapesAVerifier(tournee.fiches)
  const [deplie, setDeplie] = useState(false)
  return (
    <div className="carnet-garde" data-testid="carnet-garde">
      {/* Les favoris en texte (S482) : adresses et liens, ce que l'image de
          la tournée ne porte pas. */}
      {fichesFavorites.length > 0 && <FavorisEnTexte fiches={fichesFavorites} />}
      {/* Ma tournée (S27 ; idée vue sur les circuits des distilleries
          écossaises et la route du cidre). */}
      {/* Sans départ (S488), pas de tournée : le dire, plutôt que de la cacher. */}
      {choix.depart === undefined && fichesFavorites.length >= 2 && (
        <p className="champ-aide" data-testid="tournee-sans-depart">
          {t('Choisissez un point de départ pour préparer une tournée de vos favoris.')}
        </p>
      )}
      {tournee.parmi.length >= 2 && (
        <div className="tournee carnet-bloc" data-testid="tournee">
          <h3>{t('Ma tournée')}</h3>
          {/* Le choix garde sa place quand il reste une étape : ni replié, ni sans focus (S794). */}
          {tournee.etapes.length < 2 ? (
            <p className="champ-aide" data-testid="tournee-trop-court">{t('Cochez au moins deux étapes pour préparer la tournée.')}</p>
          ) : (
          <p className="champ-aide">
            {t('Ma tournée :')}{' '}
            {tournee.etapes.join(' → ')}
            {tournee.parmi.length > tournee.etapes.length && !tournee.aLaMain
              ? ` ${t('(les {n} plus proches sur {total} : Google Maps n’en ouvre pas plus d’un coup sur téléphone)', { n: tournee.etapes.length, total: tournee.parmi.length })}`
              : ''}
            .
          </p>
          )}
          {tournee.parmi.length > 2 && <ChoisirLesEtapes etapes={tournee.etapes} parmi={tournee.parmi} choix={choix} />}
          {tournee.etapes.length >= 2 && (
          <>
          {/* Une tournée enchaîne plusieurs brasseries : penser au retour (S410, #379). */}
          <p className="champ-aide" data-testid="tournee-retour">
            {t(PHRASE_DU_RETOUR)}
          </p>
          {/* D'où repartir sans conduire (S819) : le fichier des arrêts n'est
              demandé que carnet à l'écran. Sur ordinateur il l'est d'emblée : une
              tournée posée s'y voit dès l'ouverture. */}
          {montre && (
            <LimiteDeChargement secours={null}>
              <Suspense>
                <ArretsDeTournee etapes={tournee.fiches} />
              </Suspense>
            </LimiteDeChargement>
          )}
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
            {tournee.aLaMain
              ? t('Rien de ce que vous emportez n’écrit votre départ ni votre position, mais il se devine : la première étape, sauf dans le texte, est la plus proche de lui. Google Maps, lui, part de votre position s’il y a accès. Vérifiez avant de partir que chaque brasserie vous accueille.')
              : t('Rien de ce que vous emportez n’écrit votre départ ni votre position, mais il se devine : ce sont les étapes les plus proches, la plus proche d’abord sauf dans le texte. Google Maps, lui, part de votre position s’il y a accès. Vérifiez avant de partir que chaque brasserie vous accueille.')}
          </p>
          <details className="tournee-detail" data-testid="tournee-detail">
            <summary>{t('Ce que contiennent le lien, l’image et le fichier')}</summary>
            <p className="champ-aide">
              {t('L’ordre se calcule dans cet appareil, de proche en proche depuis votre départ. Le lien ne contient que les brasseries. L’image ne nomme que les étapes, dans l’ordre.')}
            </p>
            <AideGpx etapes={tournee.fiches} />
          </details>
          {/* Pour le groupe (S795, #612) : l'image n'a ni adresse ni lien. */}
          <div className="depart-actions">
            <p className="fiche-aide" data-testid="tournee-texte-aide">
              {t('Pour le groupe : noms, adresses et liens des étapes, par ordre alphabétique ; ni votre départ, ni l’ordre de la route.')}
            </p>
            <EnvoyerEnTexte composer={() => texteDeLaTournee(tournee.fiches, window.location.href)} testid="tournee-texte">
              {t('Envoyer la tournée en texte')}
            </EnvoyerEnTexte>
          </div>
          <div className="depart-actions">
            {/* L'image de la tournée (S34), composée dans ce téléphone. */}
            <ImageTournee etapes={tournee.image} />
            {/* Le même trajet pour une application de vélo ou de randonnée (S407). */}
            <GpxTournee etapes={tournee.fiches} />
          </div>
          </>
          )}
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
      <CarnetDisparu noms={carnetOrphelins} contenu={contenu} montre={montre} onRetirer={onRetirerCarnetOrphelins} />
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
            setDeplie(e.currentTarget.open)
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
          <EffacerAvecAccord
            id={{ bouton: 'tout-effacer', annuler: 'annuler-effacer', confirmer: 'confirmer-effacer', question: 'effacer-consequence' }}
            libelle={t('Effacer favoris, visites, notes et réglages')}
            question={t('Tout effacer de cet appareil ? Sans sauvegarde, rien ne pourra être retrouvé.')}
            oui={t('Oui, tout effacer')}
            montre={montre && deplie}
            onOui={onEffacer}
          />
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
