import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { communesDeFrance, communesProches, RAYON_PRES_KM } from './communesFrance'
import type { CommuneFrance, CommuneIndexee } from './core/communes'
import { demandeUnique } from './core/demandeUnique'
import { libelleDepartement } from './core/departements'
import type { Point } from './core/distance'
import type { Proposition } from './core/ou-quoi'
import type { Brasserie } from './core/schema'
import { t } from './i18n'

// La recherche des trois groupes : à la première frappe (`core/ou-quoi.ts`).
const charger = demandeUnique(() => import('./core/ou-quoi'))

interface Props {
  texte: string
  onTexte: (texte: string) => void
  champ: RefObject<HTMLInputElement>
  /** D'où chercher d'abord les communes : le départ actuel. */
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
   * dire. Le fichier entier sert alors, dans son ordre (la population).
   */
  sansDepart: boolean
  /** La liste affichée pour ce texte, et s'il ne lui manque plus rien. */
  brasseries: readonly Brasserie[]
  pret: boolean
  /** Le texte est-il la commune de brasseries connues ? Alors on la cherche, même loin. */
  villeConnue: boolean
  departements: Iterable<string>
  departementChoisi: string | undefined
  onCommune: (c: CommuneFrance) => void
  onDepartement: (code: string) => void
  onBrasserie: (nom: string) => void
  /** Entrée sans option choisie (S727). */
  onValider: (texte: string) => void
  /** Change à chaque « Compter depuis » : le champ reprend le focus, la liste s'ouvre. */
  demande: number | undefined
  /** « Autour de moi », à côté du champ quand on choisit son départ. */
  bouton: ReactNode
  /** Ce qui suit la liste : les propositions, selon ce que la liste montre déjà. */
  apres: (montre: ReadonlySet<Proposition['genre']>) => ReactNode
}

type Etat = 'attente' | 'pret' | 'echec'
const RIEN: readonly CommuneIndexee[] = []

/**
 * Le champ unique « Où ? Quoi ? » (S765, #344) : une commune (le départ), un
 * département ou une brasserie. Motif ARIA « combobox » à groupes : flèches
 * pour parcourir, Entrée pour choisir, Échap ou Tab pour fermer. La liste de
 * dessous suit le texte à chaque frappe, comme avant.
 *
 * Les communes viennent des mêmes fichiers que l'ancien champ de la commune,
 * aux mêmes moments (S21, S433) : près du départ ; toute la France sans
 * départ, ou si rien ne répond près de lui.
 */
export function ChampOuQuoi({ texte, onTexte, champ, depuis, depuisPosition, sansDepart, brasseries, pret, villeConnue, departements, departementChoisi, onCommune, onDepartement, onBrasserie, onValider, demande, bouton, apres }: Props) {
  const franceEntiere = depuisPosition || sansDepart
  const id = useId()
  const [ouvert, setOuvert] = useState(false)
  const [active, setActive] = useState(-1)
  const [partout, setPartout] = useState(false)
  // La personne a tapé ici : un nom posé par un lien partagé ne fait rien lire.
  const [tape, setTape] = useState(false)
  const [regle, setRegle] = useState<typeof import('./core/ou-quoi')>()
  const [proches, setProches] = useState<{ cle: string; index: readonly CommuneIndexee[]; etat: Etat }>({ cle: '', index: RIEN, etat: 'attente' })
  const [toutes, setToutes] = useState<readonly CommuneIndexee[] | null>(null)
  const [echecToutes, setEchecToutes] = useState(false)
  const racine = useRef<HTMLDivElement>(null)
  const idListe = `${id}-liste`

  // « Compter depuis » : le champ s'ouvre sur son texte. L'état s'ajuste au
  // rendu (motif React « état dérivé »), le focus dans un effet.
  const [demandeVue, setDemandeVue] = useState(demande)
  if (demande !== demandeVue) {
    setDemandeVue(demande)
    setTape(true)
    setActive(-1)
    setOuvert(true)
  }
  const demandeAuMontage = useRef(demande)
  useEffect(() => {
    if (demande !== undefined && demande !== demandeAuMontage.current) champ.current?.focus()
  }, [demande, champ])

  useEffect(() => {
    // Sans réseau ni copie : rien ne se propose, la liste suit quand même le texte.
    if (tape && regle === undefined) charger().then(setRegle, () => undefined)
  }, [tape, regle])

  // Sans départ choisi, le fichier entier ne se lit qu'à la demande : au
  // premier caractère tapé (revue adverse S433).
  const attendu = sansDepart && !tape
  const cle = franceEntiere ? 'france' : `${String(depuis.lat)},${String(depuis.lon)}`
  useEffect(() => {
    if (attendu) return
    let vivant = true
    ;(franceEntiere ? communesDeFrance() : communesProches(depuis)).then(
      (index) => {
        if (vivant) setProches({ cle, index, etat: 'pret' })
      },
      () => {
        if (vivant) setProches({ cle, index: RIEN, etat: 'echec' })
      },
    )
    return () => {
      vivant = false
    }
  }, [depuis, franceEntiere, attendu, cle])
  const index = proches.cle === cle ? proches.index : RIEN
  const etatProches: Etat = proches.cle === cle ? proches.etat : 'attente'

  const assez = texte.trim().length >= 2
  // Toute la France quand le fichier proche manque ; quand le texte est la
  // commune de brasseries et qu'aucune proche ne porte ce nom (« lille ») ; ou
  // quand rien près du départ ni rien d'autre ne répond. Pas pour un nom de
  // brasserie (S437), ni sur un nom « non exact » : pendant la frappe, tout
  // préfixe l'est (revue adverse S26). Décidé sur les communes proches
  // seules : sur le résultat, une commune trouvée loin retirait la raison de
  // l'avoir cherchée (revue adverse S765).
  const calcul = useMemo(() => {
    if (regle === undefined || !assez) return undefined
    const chercher = (loin: readonly CommuneIndexee[] | null) =>
      regle.chercherPourLeChamp({ texte, proches: index, toutes: loin, ...(sansDepart ? {} : { depuis }), sansDepart })
    const grouper = (communes: readonly CommuneFrance[]) =>
      regle.proposer({
        texte,
        communes,
        departements,
        ...(departementChoisi === undefined ? {} : { departementChoisi }),
        brasseries,
      })
    let communes = chercher(null)
    let groupes = grouper(communes.communes)
    const autre = groupes.some((g) => g.genre !== 'commune')
    const chercherPartout =
      !franceEntiere &&
      (partout ||
        etatProches === 'echec' ||
        (etatProches === 'pret' && pret && /\p{L}/u.test(texte) && (villeConnue ? !communes.procheExacte : communes.pres === 0 && !autre)))
    if (chercherPartout && toutes !== null) {
      communes = chercher(toutes)
      groupes = grouper(communes.communes)
    }
    return { ...communes, groupes, chercherPartout }
  }, [regle, assez, texte, index, franceEntiere, partout, etatProches, pret, villeConnue, toutes, sansDepart, depuis, departements, departementChoisi, brasseries])
  const options = calcul?.groupes.flatMap((g) => g.options) ?? []
  const genres = new Set(options.map((o) => o.genre))
  const chercherPartout = calcul?.chercherPartout ?? false
  const procheExacte = calcul?.procheExacte ?? false
  useEffect(() => {
    if (!chercherPartout || toutes !== null || !assez || !tape) return
    let vivant = true
    communesDeFrance().then(
      (i) => {
        if (!vivant) return
        setToutes(i)
        setEchecToutes(false)
      },
      () => {
        if (vivant) setEchecToutes(true)
      },
    )
    return () => {
      vivant = false
    }
  }, [chercherPartout, toutes, assez, tape, texte])

  // Présélectionnée (Entrée la prend) : seulement au nom exact (S390) ; et
  // sans départ, seulement si la liste est vide ou si c'est le nom d'une
  // brasserie (Entrée ne faisait rien, revue Inès S765) — pour une commune,
  // Entrée propose, comme avant (S727).
  const exacte = options[0]?.exact === true && (!sansDepart || options[0].genre === 'brasserie' || (pret && brasseries.length === 0))
  const actif = active >= 0 ? Math.min(active, options.length - 1) : exacte ? 0 : -1
  const montre = ouvert && options.length > 0
  const idOption = (i: number) => `${id}-option-${String(i)}`
  // Entrée irait chercher plus loin : le statut le dit, et le bouton le propose.
  const peutChercherPlusLoin = !franceEntiere && !chercherPartout && etatProches === 'pret' && !procheExacte
  const boutonPartout = ouvert && assez && !franceEntiere && !chercherPartout && etatProches === 'pret' && calcul !== undefined

  // Toucher ailleurs que le champ et sa liste (« Autour de moi » compris) la ferme. Au `click`, pas à la perte du focus :
  // la page remonterait avant que le toucher n'atteigne sa cible.
  useEffect(() => {
    if (!ouvert) return
    const dehors = (e: MouseEvent) => {
      const cible = e.target
      if (cible === champ.current || (cible instanceof Node && document.getElementById(idListe)?.contains(cible) === true)) return
      if (cible instanceof Element && cible.closest('[data-testid="chercher-partout"]') !== null) return
      setOuvert(false)
    }
    document.addEventListener('click', dehors, true)
    return () => {
      document.removeEventListener('click', dehors, true)
    }
  }, [ouvert, champ, idListe])

  // Sur ordinateur, les filtres défilent dans leur zone : sur une fenêtre
  // basse, la liste s'ouvrait sous son bord (S725, #536). La zone défile de ce
  // qu'il faut, sans faire sortir le champ.
  useEffect(() => {
    const zone = champ.current?.closest<HTMLElement>('.filtres')
    const bloc = racine.current
    if (!montre || !zone || !bloc || getComputedStyle(zone).overflowY !== 'auto') return
    const { top, bottom } = zone.getBoundingClientRect()
    // Le bas de la zone est estompé sur cette hauteur.
    const voile = parseFloat(getComputedStyle(zone).scrollPaddingBottom) || 0
    const liste = document.getElementById(idListe)?.getBoundingClientRect().bottom ?? 0
    const manque = liste - Math.min(bottom, window.innerHeight) + voile
    if (manque > 0) zone.scrollTop += Math.min(manque, bloc.getBoundingClientRect().top - top)
  }, [montre, options.length, champ, idListe])
  useEffect(() => {
    if (montre && actif >= 0) document.getElementById(`${id}-option-${String(actif)}`)?.scrollIntoView({ block: 'nearest' })
  }, [montre, actif, id])
  // Une liste qui défile chez elle repart du haut quand la saisie change (revue adverse S725).
  useEffect(() => {
    const liste = document.getElementById(idListe)
    if (liste !== null) liste.scrollTop = 0
  }, [idListe, texte])

  const fermer = () => {
    setOuvert(false)
    setActive(-1)
  }
  const choisir = (o: Proposition) => {
    fermer()
    setPartout(false)
    if (o.genre === 'commune') onCommune(o.commune)
    else if (o.genre === 'departement') onDepartement(o.code)
    else onBrasserie(o.nom)
  }

  let statut = ''
  // Rien n'est lu tant que rien n'est tapé : ne rien annoncer (lien partagé).
  if (ouvert && assez && !attendu && calcul !== undefined) {
    // Le fichier entier arrive : ne rien annoncer de partiel (revue adverse S433).
    if ((franceEntiere && etatProches === 'attente') || (chercherPartout && toutes === null && !echecToutes)) statut = t('Recherche dans toute la France…')
    else if (chercherPartout && echecToutes) statut = t('La liste de toutes les communes n’a pas pu se charger (connexion ?).')
    else if (etatProches === 'echec' && !chercherPartout) statut = t('Les communes proches n’ont pas pu se charger (connexion ?).')
    else {
      const nombre = (genre: Proposition['genre']) => options.filter((o) => o.genre === genre).length
      const communes = nombre('commune')
      const deps = nombre('departement')
      const noms = nombre('brasserie')
      const phrases: string[] = []
      if (communes > 0) {
        const n = communes > 1 ? t('{n} communes', { n: communes }) : t('{n} commune', { n: communes })
        phrases.push(
          `${n} ${
            chercherPartout || franceEntiere
              ? t('en France')
              : // Les départements à moins de 100 km, pas chaque commune : la
                // Villefranche de l'Allier en est, à 150 km (vu en S23).
                t('dans les départements à moins de {km} km', { km: RAYON_PRES_KM })
          }.`,
        )
      }
      if (deps > 0) phrases.push(deps > 1 ? t('{n} départements.', { n: deps }) : t('{n} département.', { n: deps }))
      // « proposées » : la liste est bornée, le total est celui du compte (revue Inès S765).
      if (noms > 0) phrases.push(noms > 1 ? t('{n} brasseries proposées.', { n: noms }) : t('{n} brasserie proposée.', { n: noms }))
      if (calcul.composee && actif < 0 && communes > 1) phrases.push(t('Plusieurs communes commencent par « {texte} » : choisissez dans la liste.', { texte: texte.trim() }))
      // Seulement quand seules des communes répondent : à côté d'une brasserie,
      // la phrase disait un échec à chaque lettre (revues Marie et Inès S765).
      else if (communes > 0 && deps === 0 && noms === 0 && actif < 0 && !procheExacte && !options.some((o) => o.genre === 'commune' && o.exact)) {
        phrases.push(
          peutChercherPlusLoin
            ? // Persona Emma : dire ce que fait Entrée quand le nom exact peut être plus loin.
              t('Aucune ne s’appelle exactement « {texte} » près du départ : Entrée cherche dans toute la France.', { texte: texte.trim() })
            : t('Aucune ne s’appelle exactement « {texte} » : choisissez dans la liste.', { texte: texte.trim() }),
        )
      }
      statut = phrases.join(' ')
    }
  }

  const titres: Record<Proposition['genre'], string> = { commune: t('Communes'), departement: t('Départements'), brasserie: t('Brasseries') }
  let rang = 0
  return (
    <>
      <div className="ou-quoi" ref={racine}>
        <div className="ou-quoi-ligne">
          <label className="champ">
            <span>{t('Où ? Quoi ?')}</span>
            <input
              ref={champ}
              type="search"
              role="combobox"
              aria-expanded={montre}
              aria-controls={idListe}
              aria-autocomplete="list"
              aria-describedby={`${id}-aide`}
              aria-activedescendant={montre && actif >= 0 ? idOption(actif) : undefined}
              value={texte}
              placeholder={t('Lyon, Gers…')}
              autoComplete="off"
              onChange={(e) => {
                onTexte(e.target.value)
                setTape(true)
                setActive(-1)
                setOuvert(true)
              }}
              onClick={() => {
                setOuvert(true)
              }}
              // Chargée avant la première lettre : la liste n'arrive pas après les boutons.
              onFocus={() => {
                charger().then(setRegle, () => undefined)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  setTape(true)
                  if (!ouvert) setOuvert(true)
                  else if (options.length > 0) {
                    setActive(e.key === 'ArrowDown' ? (actif + 1) % options.length : actif <= 0 ? options.length - 1 : actif - 1)
                  }
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  const o = montre ? options[actif] : undefined
                  if (o !== undefined) {
                    choisir(o)
                    return
                  }
                  onValider(texte)
                  // Rien n'est encore montré : la liste reste ouverte pour ce qui arrive.
                  if (!montre && (calcul === undefined || (etatProches === 'attente' && !attendu))) return
                  // Aucun nom exact près du départ : chercher dans toute la France.
                  if (montre && peutChercherPlusLoin) setPartout(true)
                  else fermer()
                } else if (e.key === 'Escape') {
                  // La première fois, Échap ferme la liste sans effacer le texte.
                  if (montre) e.preventDefault()
                  fermer()
                } else if (e.key === 'Tab') {
                  // Vers l'avant, le bouton « dans toute la France » reste à atteindre.
                  if (e.shiftKey || !boutonPartout) fermer()
                }
              }}
              data-testid="recherche"
            />
          </label>
          {bouton}
        </div>
        <span id={`${id}-aide`} className="lecteur-seul">
          {t('Une ville, un département, une région ou une brasserie.')}
        </span>
        <p className="champ-aide" role="status" data-testid="commune-statut">
          {statut}
        </p>
        <div className="ou-quoi-liste" role="listbox" tabIndex={-1} id={idListe} aria-label={t('Propositions')} hidden={!montre}>
          {montre &&
            calcul?.groupes.map((g) => (
              <div key={g.genre} role="group" aria-label={titres[g.genre]} data-testid={`groupe-${g.genre}`}>
                <div className="ou-quoi-titre" aria-hidden="true">
                  {titres[g.genre]}
                </div>
                {g.options.map((o) => {
                  const i = rang++
                  return (
                    <div
                      key={i}
                      id={idOption(i)}
                      role="option"
                      aria-selected={i === actif}
                      className={i === actif ? 'ou-quoi-option active' : 'ou-quoi-option'}
                      onMouseDown={(e) => {
                        // Garde le focus dans le champ jusqu'au choix.
                        e.preventDefault()
                      }}
                      onClick={() => {
                        choisir(o)
                      }}
                    >
                      {o.genre === 'commune' ? (
                        <>
                          {o.commune[0]} <span className="ou-quoi-lieu">({o.commune[1]})</span>
                        </>
                      ) : o.genre === 'departement' ? (
                        libelleDepartement(o.code)
                      ) : (
                        <>
                          {o.nom} <span className="ou-quoi-lieu">{o.lieu}</span>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
        </div>
        {boutonPartout && (
          <button
            type="button"
            className="lien-bouton"
            onClick={() => {
              setPartout(true)
              setTape(true)
              champ.current?.focus()
            }}
            data-testid="chercher-partout"
            onBlur={(e) => {
              if (!(e.relatedTarget instanceof Node && racine.current?.contains(e.relatedTarget) === true)) fermer()
            }}
          >
            {t('Chercher « {texte} » dans toute la France', { texte: texte.trim() })}
          </button>
        )}
      </div>
      {apres(montre ? genres : new Set())}
    </>
  )
}
