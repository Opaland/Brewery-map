import { t } from './i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChoixCommune } from './ChoixCommune'
import { communeLaPlusProche } from './core/communes'
import { libelleOrigine, ORIGINE_DEFAUT, sansDepart, type Origine } from './core/origine'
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
export function PointDeDepart({ origine, onChange, departement, relocaliser = false, demander = false, suggestion }: Props) {
  const [message, setMessage] = useState<string | null>(null)
  const [precision, setPrecision] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [reprendre, setReprendre] = useState(false)
  // Le champ de la commune, replié derrière « Une commune » (S401, #341) :
  // déplié, le bloc prenait 343 px et repoussait la liste sous la barre.
  const [communeOuverte, setCommuneOuverte] = useState(false)
  // Une commune proposée depuis la recherche (S295) ouvre le champ dans le
  // même rendu : le champ y prend le focus, il ne peut pas être caché à ce
  // moment-là. Refermer note le numéro de la dernière proposition vue.
  const [propositionVue, setPropositionVue] = useState(0)
  const rienChoisi = sansDepart(origine)
  // Sans départ (S488), le champ est ouvert d'office : il n'y a pas de liste
  // à garder dans le premier écran, et un toucher de moins.
  const ouverte = rienChoisi || communeOuverte || (suggestion !== undefined && suggestion.n > propositionVue)
  const replier = useCallback(() => {
    setCommuneOuverte(false)
    setPropositionVue(suggestion?.n ?? 0)
  }, [suggestion])
  const boutonCommune = useRef<HTMLButtonElement>(null)
  const champCommune = useRef<HTMLDivElement>(null)
  const focusAOuvrir = useRef(false)
  useEffect(() => {
    if (!ouverte || !focusAOuvrir.current) return
    focusAOuvrir.current = false
    champCommune.current?.querySelector('input')?.focus()
  }, [ouverte])
  // Le focus après un geste qui change le bloc (S488) : le bouton « Une
  // commune » n'existe qu'une fois le départ choisi, et « Choisir un autre
  // départ » disparaît avec lui. Posé après le rendu qui suit le geste.
  const bloc = useRef<HTMLFieldSetElement>(null)
  const focusApres = useRef<'commune' | 'bloc' | null>(null)
  useEffect(() => {
    const cible = focusApres.current
    if (cible === null) return
    focusApres.current = null
    if (cible === 'commune') boutonCommune.current?.focus()
    else bloc.current?.focus()
  }, [origine])
  const dejaRelocalise = useRef(false)
  // Chaque geste prend un numéro ; une réponse de localisation qui arrive
  // après un autre geste (une commune choisie entre-temps) est ignorée : le
  // dernier geste l'emporte (revue code S21).
  const geste = useRef(0)
  const departementVu = useRef(departement)
  useEffect(() => {
    departementVu.current = departement
  }, [departement])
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
  }, [origine])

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
    setMessage(null)
    setPrecision(null)
    setReprendre(false)
    localiser('geolocation' in navigator ? navigator.geolocation : undefined).then(
      ({ point, precisionM }) => {
        if (geste.current !== moi) return
        setEnCours(false)
        setPrecision(avertissementPrecision(precisionM))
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
        setMessage(e instanceof Error ? t(e.message) : String(e))
      },
    )
  }, [poser])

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
    <fieldset className={rienChoisi ? 'depart depart-a-choisir' : 'depart'} data-testid="depart" ref={bloc} tabIndex={-1}>
      <legend>
        {rienChoisi ? t('Par où commencer ?') : t('Point de départ : {origine}', { origine: libelleOrigine(origine) })}
      </legend>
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
      <details className="confidentialite">
        {/* Replié derrière une phrase courte : en entier, il remplissait le
            premier écran et repoussait la liste à 2,2 écrans (revue globale
            S22). La phrase visible dit déjà l'essentiel, avant le bouton. */}
        <summary>{t('Votre position reste dans cet appareil. Voir ce qui part sur le réseau')}</summary>
        <p className="champ-aide" data-testid="confidentialite">
          {t('« Autour de moi » utilise votre position seulement dans cet appareil, pour calculer les distances : ce site n’envoie vos coordonnées à personne, et seul le choix « Autour de moi » est gardé, pas la position. Pour vous situer, le navigateur peut interroger le service de localisation de son éditeur : ce site n’y a pas la main. La carte se centre sur le point de départ — votre position ou la commune choisie — et charge auprès d’OpenStreetMap les images de cette zone : ce serveur voit donc cette zone, à quelques kilomètres près, et votre adresse IP — comme pour toute carte en ligne. Le serveur de cette page (GitHub Pages) voit aussi votre adresse IP, comme tout site ouvert. Le point de départ fait demander à ce site, dès l’ouverture, la liste des communes de sa région — ou, avec « Autour de moi » et tant qu’aucun départ n’est choisi, celle de toute la France, la même pour tous.')}
        </p>
      </details>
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
        {!rienChoisi && (
        <button
          type="button"
          ref={boutonCommune}
          aria-expanded={ouverte}
          aria-controls="depart-commune"
          onClick={() => {
            if (ouverte) {
              replier()
            } else {
              focusAOuvrir.current = true
              setCommuneOuverte(true)
            }
          }}
          data-testid="depart-une-commune"
        >
          {t('Une commune')}
        </button>
        )}
        {/* S488 : « Revenir à Brignais » ramenait à un départ que personne
            n'avait choisi. Ce bouton oublie le départ : l'écran redevient
            « Par où commencer ? ». Écarté : « Choisir un autre départ », que
            Marie ne distinguait pas de « Une commune ». */}
        {!rienChoisi && (
          <button
            type="button"
            onClick={() => {
              focusApres.current = 'bloc'
              setCommuneOuverte(false)
              changer(ORIGINE_DEFAUT)
            }}
            data-testid="autre-depart"
          >
            {t('Effacer ce départ')}
          </button>
        )}
      </div>
      {precision !== null && origine.type === 'position' && (
        <p className="champ-aide" role="status" data-testid="localisation-precision">
          {precision}
        </p>
      )}
      {message !== null && (
        <p className="champ-aide" role="alert" data-testid="localisation-erreur">
          {message}
        </p>
      )}
      {/* Remonté à chaque nouveau départ : rien de l'ancien ne sert pendant
          le chargement du nouveau (revue code S21). */}
      <div id="depart-commune" ref={champCommune} hidden={!ouverte} data-testid="depart-commune">
        <ChoixCommune
          key={`${String(origine.point.lat)},${String(origine.point.lon)}`}
          depuis={origine.point}
          depuisPosition={origine.type === 'position'}
          sansDepart={rienChoisi}
          suggestion={suggestion}
          onChoisir={([nom, dep, lat, lon]) => {
            changer({ type: 'commune', cle: `${nom}|${dep}`, nom, point: { lat, lon } })
            // Le champ se replie ; le focus revient au bouton qui l'ouvre,
            // plutôt que de tomber en haut de la page.
            replier()
            focusApres.current = 'commune'
          }}
        />
      </div>
    </fieldset>
  )
}
