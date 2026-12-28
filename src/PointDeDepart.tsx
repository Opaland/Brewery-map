import { ouvrirAide } from './ouvrirAide'
import { t } from './i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChoixCommune } from './ChoixCommune'
import { communeLaPlusProche } from './core/communes'
import { libelleOrigine, ORIGINE_DEFAUT, sansDepart, type Origine, origineDeCommuneFrance } from './core/origine'
import { communesDeFrance } from './communesFrance'
import { avertissementPrecision, localiser } from './localisation'

interface Props {
  origine: Origine
  /** `parGeste` : la personne vient de choisir ce départ ; faux pour un « Autour de moi » gardé, repris à l'ouverture (S507). */
  onChange: (o: Origine, parGeste: boolean) => void
  /**
   * « Autour de moi » était le dernier choix (S21) : on relocalise à
   * l'ouverture, **seulement si le navigateur l'a déjà permis** — jamais de
   * fenêtre de permission sans geste (Léa, S8).
   */
  relocaliser?: boolean
  /** Le département parcouru : choisi pendant la localisation, il l'emporte sur la position qui arrive (S507). */
  departement?: string | undefined
  /**
   * Demander la position tout de suite, fenêtre comprise : la personne a
   * touché le raccourci « Autour de moi » de l'application installée (S46),
   * c'est son geste. Sans lui, rien n'était demandé (revue adverse S46).
   */
  demander?: boolean
  /** Une commune tapée dans la recherche, proposée comme départ (S295). */
  suggestion?: { texte: string; n: number } | undefined
  /** La réserve sur la position, pour qui la redit ailleurs : le carnet (S726). */
  onPrecision?: (precision: string | null) => void
}

/**
 * Le point de départ (S8, refait en S21). Tant que la personne n'a rien
 * choisi, le bloc propose d'abord « Autour de moi » ou sa commune (demande
 * de Cédric du 16/10) ; depuis S488, il est alors seul à l'écran (« Par où
 * commencer ? », choix de Cédric du 26/12), le champ de la commune ouvert. « Autour de moi » ne demande la position qu'au
 * toucher du bouton, jamais au chargement. La position sert à calculer les
 * distances **dans le téléphone** et n'est envoyée nulle part ; ce qui part
 * sur le réseau est dit tel quel (les images de la carte).
 */
export function PointDeDepart({ origine, onChange, departement, relocaliser = false, demander = false, suggestion, onPrecision }: Props) {
  const [message, setMessage] = useState<string | null>(null)
  const [precision, setPrecision] = useState<string | null>(null)
  useEffect(() => {
    onPrecision?.(precision)
  }, [precision, onPrecision])
  const [enCours, setEnCours] = useState(false)
  const [reprendre, setReprendre] = useState(false)
  // Un départ choisi tient sur une ligne (S642) : son nom et « Changer ». Les
  // façons d'en changer se déplient ; elles repoussaient la liste (S401, #341).
  const [deplie, setDeplie] = useState(false)
  // Une commune proposée depuis la recherche (S295) ouvre le champ dans le
  // même rendu : le champ y prend le focus, il ne peut pas être caché à ce
  // moment-là. Refermer note le numéro de la dernière proposition vue.
  const [propositionVue, setPropositionVue] = useState(0)
  const rienChoisi = sansDepart(origine)
  // Sans départ (S488), tout est ouvert d'office : il n'y a pas de liste à
  // garder dans le premier écran, et un toucher de moins.
  // Sauf dans un département (S671) : il y a une liste, et le bloc la
  // repoussait à 559 px sur 844.
  const uneLigne = !rienChoisi || departement !== undefined
  const ouverte = !uneLigne || deplie || (suggestion !== undefined && suggestion.n > propositionVue)
  const derniereSuggestion = useRef(0)
  useEffect(() => {
    derniereSuggestion.current = suggestion?.n ?? 0
  }, [suggestion])
  const replier = useCallback(() => {
    setDeplie(false)
    setPropositionVue(derniereSuggestion.current)
    // Replié, le message n'a plus de sens : il revenait au bloc suivant (S671).
    setMessage(null)
  }, [])
  const boutonChanger = useRef<HTMLButtonElement>(null)
  // Le focus après un geste qui change le bloc (S488) : « Changer » n'existe
  // qu'une fois le départ choisi, et « Effacer ce départ » disparaît avec lui.
  // Posé après le rendu qui suit le geste.
  const bloc = useRef<HTMLDivElement>(null)
  const focusApres = useRef<'changer' | 'bloc' | null>(null)
  useEffect(() => {
    const cible = focusApres.current
    if (cible === null) return
    focusApres.current = null
    if (cible === 'changer') boutonChanger.current?.focus({ preventScroll: true })
    else bloc.current?.focus()
  }, [origine])
  const dejaRelocalise = useRef(false)
  // Chaque geste prend un numéro ; une réponse de localisation qui arrive
  // après un autre geste (une commune choisie entre-temps) est ignorée : le
  // dernier geste l'emporte (revue code S21).
  const geste = useRef(0)
  const departementVu = useRef(departement)
  useEffect(() => {
    // On entre dans un département : sa liste d'abord, bloc sur une ligne (S671).
    if (departementVu.current === undefined && departement !== undefined) replier()
    departementVu.current = departement
  }, [departement, replier])
  // Le départ que ce composant vient de demander. Un départ changé ailleurs
  // (« Partir de Lille » dans la recherche, S441) est un geste aussi : il
  // annule la localisation en cours et efface son message (revue adverse).
  const demande = useRef(origine)
  const poser = useCallback(
    (o: Origine, parGeste: boolean) => {
      demande.current = o
      onChange(o, parGeste)
    },
    [onChange],
  )
  useEffect(() => {
    if (origine === demande.current) return
    demande.current = origine
    geste.current += 1
    setMessage(null)
    setPrecision(null)
    setEnCours(false)
    setReprendre(false)
    // Pris ailleurs (la recherche, « Partir de Brignais ») : même ligne unique.
    replier()
  }, [origine, replier])

  const changer = useCallback(
    (o: Origine) => {
      geste.current += 1
      setMessage(null)
      setPrecision(null)
      setEnCours(false)
      setReprendre(false)
      poser(o, true)
    },
    [poser],
  )

  const autourDeMoi = useCallback((parGeste: boolean) => {
    geste.current += 1
    const moi = geste.current
    const departementAuGeste = departementVu.current
    setEnCours(true)
    // Le raccourci de l'application installée part bloc replié : qu'on voie la localisation.
    if (parGeste) setDeplie(true)
    setMessage(null)
    setPrecision(null)
    setReprendre(false)
    localiser('geolocation' in navigator ? navigator.geolocation : undefined).then(
      ({ point, precisionM }) => {
        if (geste.current !== moi) return
        setEnCours(false)
        setPrecision(avertissementPrecision(precisionM))
        // Le bouton touché disparaît avec le bloc déplié : le focus passe à
        // « Changer », sauf si la personne est partie ailleurs entre-temps.
        const actif = document.activeElement
        if (parGeste && (actif === null || actif === document.body || bloc.current?.contains(actif) === true)) focusApres.current = 'changer'
        replier()
        poser({ type: 'position', point }, parGeste && departementVu.current === departementAuGeste)
        // « Près de … » : la commune la plus proche, calculée ici. Le fichier
        // de toute la France, le même pour tous : un fichier choisi selon la
        // position la dirait au serveur (revues S21). Sans lui, on s'en passe.
        communesDeFrance().then(
          (index) => {
            if (geste.current !== moi) return
            const c = communeLaPlusProche(
              index.map((i) => i.commune),
              point,
            )
            // Le nom de la commune vient plus tard : ce n'est pas un nouveau geste.
            if (c !== undefined) poser({ type: 'position', point, pres: c[0] }, false)
          },
          () => undefined,
        )
      },
      (e: unknown) => {
        if (geste.current !== moi) return
        setEnCours(false)
        // Personne n'a rien touché, et une liste est là : ne pas la pousser
        // sous le doigt (S671). La phrase attend dans le bloc.
        if (!parGeste && departementVu.current !== undefined) {
          setReprendre(true)
          return
        }
        setMessage(e instanceof Error ? t(e.message) : String(e))
        // Le message, et de quoi réessayer ou choisir une commune.
        setDeplie(true)
      },
    )
  }, [poser, replier])

  useEffect(() => {
    if (!demander || dejaRelocalise.current) return
    dejaRelocalise.current = true
    autourDeMoi(true)
  }, [demander, autourDeMoi])

  useEffect(() => {
    if (!relocaliser || dejaRelocalise.current) return
    dejaRelocalise.current = true
    // Sans API des permissions (Safari ancien), on ne demande rien : le
    // bouton reste là.
    // Sans permission déjà donnée (ou sans API des permissions, Safari
    // ancien), rien n'est demandé : l'écran dit comment reprendre.
    if (!('permissions' in navigator)) {
      void Promise.resolve().then(() => {
        setReprendre(true)
      })
      return
    }
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((p) => {
        if (p.state === 'granted') autourDeMoi(false)
        else setReprendre(true)
      })
      .catch(() => {
        setReprendre(true)
      })
  }, [relocaliser, autourDeMoi])

  return (
    // Focalisable par le code seulement : le focus y vient quand l'écran
    // redevient « Par où commencer ? » ; sa légende est alors lue.
    <div role="group" aria-labelledby="depart-titre" className={uneLigne ? 'depart depart-choisi' : 'depart depart-a-choisir'} data-testid="depart" ref={bloc} tabIndex={-1}>
      <p id="depart-titre" className="groupe-titre">
        {!uneLigne ? t('Par où commencer ?') : rienChoisi ? t('Aucun point de départ') : t('Point de départ : {origine}', { origine: libelleOrigine(origine) }).replace(' :', '\u00a0:')}
      </p>
      {uneLigne && (
        <div className="depart-actions depart-changer">
          <button
            type="button"
            ref={boutonChanger}
            aria-expanded={ouverte}
            aria-controls="depart-choix"
            aria-label={rienChoisi ? t('Choisir un point de départ') : t('Changer le point de départ')}
            onClick={() => {
              if (ouverte) replier()
              else setDeplie(true)
            }}
            data-testid="changer-depart"
          >
            {rienChoisi ? t('Choisir') : t('Changer')}
          </button>
        </div>
      )}
      <div id="depart-choix" className="depart-choix" hidden={!ouverte} data-testid="depart-choix">
        {rienChoisi && reprendre && (
          <p className="champ-aide" data-testid="depart-reprendre">
            {t('La dernière fois, vous partiez de votre position : touchez « Autour de moi » pour la reprendre.')}
          </p>
        )}
        {/*
          Avant le bouton, pour être lu avant le geste (revue Léa S8). Exact sur
          ce qui part : pas les coordonnées, mais les images de la carte, qui
          désignent la zone où l'on est (revue code S8 : à quelques kilomètres
          près, zoom 14 au plus).
        */}
        {/* La phrase dit l'essentiel avant le bouton ; le détail est dans
            l'aide, seul endroit où il s'écrit (S640). */}
        <p className="champ-aide depart-vie-privee" data-testid="depart-vie-privee">
          {t('Votre position reste dans cet appareil.')}{' '}
          <button
            type="button"
            className="lien-bouton"
            onClick={() => {
              ouvrirAide('vie-privee')
            }}
            data-testid="voir-vie-privee"
          >
            {t('Voir ce qui part sur le réseau')}
          </button>
        </p>
        <div className="depart-actions">
          <button
            type="button"
            className="bouton-principal"
            onClick={() => {
              autourDeMoi(true)
            }}
            disabled={enCours}
            data-testid="autour-de-moi"
          >
            {enCours ? t('Localisation…') : t('Autour de moi')}
          </button>
        </div>
        {message !== null && (
          <p className="champ-aide" role="alert" data-testid="localisation-erreur">
            {message}
          </p>
        )}
        {/* Remonté à chaque nouveau départ : rien de l'ancien ne sert pendant
            le chargement du nouveau (revue code S21). */}
        <div data-testid="depart-commune">
          <ChoixCommune
            key={`${String(origine.point.lat)},${String(origine.point.lon)}`}
            depuis={origine.point}
            depuisPosition={origine.type === 'position'}
            sansDepart={rienChoisi}
            suggestion={suggestion}
            onChoisir={(c) => {
              changer(origineDeCommuneFrance(c))
              // Le bloc se replie ; le focus revient au bouton qui l'ouvre,
              // plutôt que de tomber en haut de la page.
              replier()
              focusApres.current = 'changer'
            }}
          />
        </div>
        {/* S488 : « Revenir à Brignais » ramenait à un départ que personne
            n'avait choisi. Ce bouton oublie le départ : l'écran redevient
            « Par où commencer ? ». Écarté : « Choisir un autre départ », trop
            près de « Changer ». */}
        {!rienChoisi && (
          <div className="depart-actions">
            <button
              type="button"
              onClick={() => {
                focusApres.current = 'bloc'
                setDeplie(false)
                changer(ORIGINE_DEFAUT)
              }}
              data-testid="autre-depart"
            >
              {t('Effacer ce départ')}
            </button>
          </div>
        )}
      </div>
      {precision !== null && origine.type === 'position' && (
        <p className="champ-aide" role="status" data-testid="localisation-precision">
          {precision}
        </p>
      )}
    </div>
  )
}
