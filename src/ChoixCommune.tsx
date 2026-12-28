import { t } from './i18n'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { abregee, chercherCommunes, exactDAbord, nomExact, type CommuneFrance, type CommuneIndexee } from './core/communes'
import type { Point } from './core/distance'
import { communesDeFrance, communesProches, RAYON_PRES_KM } from './communesFrance'

interface Props {
  /** D'où chercher d'abord : le départ actuel. */
  depuis: Point
  /**
   * Le départ est la position de la personne : rien ne se charge qui en
   * dépende. Les fichiers par département désigneraient sa zone au serveur
   * de la page (revues S21) ; le fichier entier, le même pour tous, sert
   * alors, rangé du plus proche au plus loin.
   */
  depuisPosition: boolean
  /**
   * Aucun départ n'a été choisi (S433) : « près du départ » ne veut rien
   * dire pour qui n'a pas choisi Brignais. Le fichier entier sert alors,
   * dans son ordre (la population) : « Nantes » trouve Nantes (44), et non
   * Nantes-en-Ratier parce qu'elle est à moins de 100 km de Brignais.
   */
  sansDepart?: boolean
  onChoisir: (c: CommuneFrance) => void
  /**
   * Un nom de commune tapé dans la recherche de brasseries, à proposer
   * comme départ (S295, Marie) ; `n` change à chaque demande.
   */
  suggestion?: { texte: string; n: number } | undefined
}

type Etat = 'attente' | 'pret' | 'echec'

/**
 * Chercher une commune de France (S21, demande de Cédric du 16/10 : « Je
 * veux pouvoir chercher partout », plus de liste déroulante). Motif ARIA
 * « combobox » : flèches pour parcourir, Entrée pour choisir, Échap pour
 * fermer.
 *
 * Les communes à moins de 100 km du départ d'abord, chargées dès
 * l'affichage ; si rien n'y répond (Lille depuis Lyon), ou sur demande, toute
 * la France.
 */
export function ChoixCommune({ depuis, depuisPosition, sansDepart = false, onChoisir, suggestion }: Props) {
  // Le fichier entier d'emblée : la position (§0), ou aucun départ choisi (S433).
  const franceEntiere = depuisPosition || sansDepart
  const id = useId()
  const [texte, setTexte] = useState('')
  const [proches, setProches] = useState<CommuneIndexee[]>([])
  const [etatProches, setEtatProches] = useState<Etat>('attente')
  const [toutes, setToutes] = useState<CommuneIndexee[] | null>(null)
  const [echecToutes, setEchecToutes] = useState(false)
  const [partout, setPartout] = useState(false)
  const [active, setActive] = useState(-1)
  const [ouvert, setOuvert] = useState(false)
  const champ = useRef<HTMLInputElement>(null)

  // Le texte tapé ailleurs vient ici, et le focus avec : la personne choisit
  // la commune exacte dans la liste, rien n'est deviné pour elle. L'état
  // s'ajuste au rendu (motif React « état dérivé d'une prop »), le focus
  // dans un effet.
  const n = suggestion?.n
  const [nVu, setNVu] = useState(n)
  if (n !== nVu) {
    setNVu(n)
    if (suggestion !== undefined) {
      setTexte(suggestion.texte)
      // S390 (revue adverse) : comme à la frappe, seul un nom exact est présélectionné.
      setActive(-1)
      setOuvert(true)
    }
  }
  // Seulement après une demande faite pendant que le champ est là : au
  // remontage (un autre départ), une demande ancienne ne vole pas le focus
  // (revue adverse S295).
  const nAuMontage = useRef(n)
  useEffect(() => {
    if (n !== undefined && n !== nAuMontage.current) champ.current?.focus()
  }, [n])

  // Sans départ choisi, le fichier entier (1,2 Mo) ne se lit qu'à la demande :
  // au premier caractère tapé. Le champ est monté même replié ; le charger
  // au montage le faisait lire à chaque première visite (revue adverse S433).
  // `communesDeFrance` ne le lit qu'une fois.
  const attendu = sansDepart && texte === ''
  useEffect(() => {
    if (attendu) return
    let vivant = true
    ;(franceEntiere ? communesDeFrance() : communesProches(depuis)).then(
      (index) => {
        if (!vivant) return
        setProches(index)
        setEtatProches('pret')
      },
      () => {
        if (vivant) setEtatProches('echec')
      },
    )
    return () => {
      vivant = false
    }
  }, [depuis, franceEntiere, attendu])

  // Sans départ choisi, l'ordre du fichier (la population), pas la distance à Brignais (S433).
  const pres = useMemo(() => chercherCommunes(proches, texte, 8, sansDepart ? undefined : depuis), [proches, texte, depuis, sansDepart])
  // Rien près du départ, ou demandé : toute la France. Pas d'élargissement
  // automatique sur un nom « non exact » : pendant la frappe, tout préfixe
  // l'est, et le fichier de toute la France (1,2 Mo) partait dès la 2e
  // lettre (revue adverse S26). Le bouton nomme le texte tapé (audit, M2).
  const chercherPartout = partout || (etatProches !== 'attente' && pres.length === 0)

  useEffect(() => {
    if (!chercherPartout || toutes !== null || texte.trim().length < 2) return
    let vivant = true
    communesDeFrance().then(
      (index) => {
        if (!vivant) return
        setToutes(index)
        setEchecToutes(false)
      },
      () => {
        if (vivant) setEchecToutes(true)
      },
    )
    return () => {
      vivant = false
    }
  }, [chercherPartout, toutes, texte])

  // « Aix » : Aix-en-Provence avant Aix (19), et rien de présélectionné (S727,
  // #478). Seulement avec le fichier entier, rangé par population.
  const composee = useMemo(() => (sansDepart ? abregee(proches, texte) : undefined), [sansDepart, proches, texte])
  const resultatsBruts = useMemo(() => {
    if (composee !== undefined) return [composee, ...exactDAbord(pres, texte).filter((c) => c !== composee)].slice(0, 8)
    if (!chercherPartout || toutes === null) return exactDAbord(pres, texte)
    const loin = chercherCommunes(toutes, texte, 8)
    const deja = new Set(pres.map((c) => `${c[0]}|${c[1]}`))
    const tous = [...pres, ...loin.filter((c) => !deja.has(`${c[0]}|${c[1]}`))]
    // Le nom exact d'abord, d'où qu'il soit : « Lyon » avant Lyons-la-Forêt.
    return exactDAbord(tous, texte).slice(0, 8)
  }, [composee, chercherPartout, toutes, pres, texte])
  const resultats = resultatsBruts
  // S390 (#334) : une commune n'est présélectionnée que si elle porte
  // exactement le nom tapé ; sinon aucune (-1), et Entrée cherche partout
  // au lieu de partir de Paris-l'Hôpital pour « Paris ».
  const premiere = resultats[0]
  const exact = premiere !== undefined && nomExact(premiere, texte)
  // L'option active reste dans la liste quand celle-ci rétrécit (revue code S21).
  const actif = active >= 0 ? Math.min(active, Math.max(resultats.length - 1, 0)) : exact ? 0 : -1

  // L'option active reste à l'écran : sur un petit écran, la liste s'ouvrait
  // sous le pli et sous le compte collant (revue adverse UI/UX, 320 px). Le
  // défilement respecte la marge du bas (`scroll-padding-bottom`).
  const montree = ouvert && texte.trim().length >= 2 && resultats.length > 0
  // Sur ordinateur, les filtres défilent dans leur zone : sur une fenêtre
  // basse, la liste s'ouvrait sous son bord (S725, #536). La zone défile de ce
  // qu'il faut, sans faire sortir le champ.
  useEffect(() => {
    const zone = champ.current?.closest<HTMLElement>('.filtres')
    const bloc = champ.current?.closest('.choix-commune')
    if (!montree || !zone || !bloc || getComputedStyle(zone).overflowY !== 'auto') return
    const { top, bottom } = zone.getBoundingClientRect()
    // Le bas de la zone est estompé sur cette hauteur.
    const voile = parseFloat(getComputedStyle(zone).scrollPaddingBottom) || 0
    const manque = bloc.getBoundingClientRect().bottom - Math.min(bottom, window.innerHeight) + voile
    if (manque > 0) zone.scrollTop += Math.min(manque, bloc.getBoundingClientRect().top - top)
  }, [montree, resultats])
  useEffect(() => {
    if (!montree || actif < 0) return
    document.getElementById(`${id}-option-${String(actif)}`)?.scrollIntoView({ block: 'nearest' })
  }, [montree, actif, id])

  const choisir = (c: CommuneFrance) => {
    onChoisir(c)
    setTexte('')
    setOuvert(false)
    setPartout(false)
  }

  const montrer = ouvert && texte.trim().length >= 2
  const idListe = `${id}-liste`
  // Une liste qui défile chez elle repart du haut quand la saisie change (revue adverse S725).
  useEffect(() => {
    const liste = document.getElementById(idListe)
    if (liste !== null) liste.scrollTop = 0
  }, [idListe, resultats])
  const idOption = (i: number) => `${id}-option-${String(i)}`

  let statut = ''
  if (montrer) {
    // Le fichier entier arrive : « Aucune commune ne correspond » serait faux (revue adverse S433).
    if (franceEntiere && etatProches === 'attente') statut = t('Recherche dans toute la France…')
    else if (chercherPartout && toutes === null && !echecToutes) statut = t('Recherche dans toute la France…')
    else if (chercherPartout && echecToutes)
      statut = t('La liste de toutes les communes n’a pas pu se charger (connexion ?).')
    else if (etatProches === 'echec' && !chercherPartout)
      statut = t('Les communes proches n’ont pas pu se charger (connexion ?).')
    else if (resultats.length === 0) statut = t('Aucune commune ne correspond.')
    else
      statut = `${resultats.length > 1 ? t('{n} communes', { n: resultats.length }) : t('{n} commune', { n: resultats.length })} ${
        chercherPartout || franceEntiere
          ? t('en France')
          : // Les départements à moins de 100 km, pas chaque commune : la
            // Villefranche de l'Allier en est, à 150 km (vu en S23).
            t('dans les départements à moins de {km} km', { km: RAYON_PRES_KM })
      }.${
        composee !== undefined && actif < 0 && resultats.length > 1 ? ` ${t('Plusieurs communes commencent par « {texte} » : choisissez dans la liste.', { texte: texte.trim() })}` : ''
      }${
        // Une option active (flèches) : Entrée la choisit, elle ne cherche plus ailleurs (S623).
        (composee !== undefined && resultats.length > 1) || exact || actif >= 0
          ? ''
          : ` ${
              // Persona Emma : dire ce que fait Entrée quand le nom exact peut être plus loin.
              !chercherPartout && !franceEntiere
                ? t('Aucune ne s’appelle exactement « {texte} » près du départ : Entrée cherche dans toute la France.', {
                    texte: texte.trim(),
                  })
                : t('Aucune ne s’appelle exactement « {texte} » : choisissez dans la liste.', { texte: texte.trim() })
            }`
      }`
  }

  return (
    <div className="choix-commune">
      <label className="champ">
        <span>{t('Ou partir d’une commune, partout en France')}</span>
        <input
          ref={champ}
          type="search"
          role="combobox"
          aria-expanded={montrer && resultats.length > 0}
          aria-controls={idListe}
          aria-autocomplete="list"
          aria-activedescendant={montrer && resultats.length > 0 && actif >= 0 ? idOption(actif) : undefined}
          value={texte}
          placeholder={t('ex. Lyon, Annecy, Lille…')}
          autoComplete="off"
          onChange={(e) => {
            setTexte(e.target.value)
            setActive(-1)
            setOuvert(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && resultats.length > 0) {
              e.preventDefault()
              setOuvert(true)
              setActive((actif + 1) % resultats.length)
            } else if (e.key === 'ArrowUp' && resultats.length > 0) {
              e.preventDefault()
              setActive(actif < 0 ? resultats.length - 1 : (actif - 1 + resultats.length) % resultats.length)
            } else if (e.key === 'Enter' && montrer) {
              const c = actif >= 0 ? resultats[actif] : undefined
              if (c !== undefined) {
                e.preventDefault()
                choisir(c)
              } else if (!chercherPartout && !franceEntiere) {
                // Aucun nom exact près du départ : chercher dans toute la France.
                e.preventDefault()
                setPartout(true)
              }
            } else if (e.key === 'Escape') {
              setOuvert(false)
            }
          }}
          data-testid="commune-depart"
        />
      </label>
      <p className="champ-aide" role="status" data-testid="commune-statut">
        {statut}
      </p>
      {montrer && resultats.length > 0 && (
        <ul className="choix-commune-liste" role="listbox" tabIndex={-1} id={idListe} aria-label={t('Communes')}>
          {resultats.map((c, i) => (
            <li
              key={`${c[0]}|${c[1]}`}
              id={idOption(i)}
              role="option"
              aria-selected={i === actif}
              className={i === actif ? 'active' : undefined}
              onMouseDown={(e) => {
                // Garde le focus dans le champ jusqu'au choix.
                e.preventDefault()
              }}
              onClick={() => {
                choisir(c)
              }}
            >
              {c[0]} <span className="choix-commune-dep">({c[1]})</span>
            </li>
          ))}
        </ul>
      )}
      {montrer && !chercherPartout && !franceEntiere && etatProches === 'pret' && (
        <button
          type="button"
          className="lien-bouton"
          onClick={() => {
            setPartout(true)
          }}
          data-testid="chercher-partout"
        >
          {t('Chercher « {texte} » dans toute la France', { texte: texte.trim() })}
        </button>
      )}
    </div>
  )
}
