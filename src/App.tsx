import { ouvrirAide } from './ouvrirAide'
import { AccueilApercu } from './AccueilApercu'
import { AnglaisAbsent } from './AnglaisAbsent'
import { demandeUnique } from './core/demandeUnique'
import { compterApercu } from './core/apercu'
import { AideDifferee } from './AideDifferee'
import { flushSync } from 'react-dom'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ecranLarge, useCarnetEntreOnglets, useConnexion, useEcranLarge, useEnteteSortie, useHauteurBarre, useHauteurEcrans, useListeApresFiltre, useMinute } from './crochets'
import { compterTypes, TYPES_BIERE, type TypeCherche } from './core/bieres'
import { typeTape } from './core/styles-de-biere'
import { CATEGORIES, ORDRE_CATEGORIES, RACCOURCIS_CATEGORIES, raccourciActif, seulementSurPlace, type Raccourci } from './core/categories'
import { chargerSuite, FICHES_PREMIER_ECRAN } from './core/donnees'
import type { LieuTape } from './core/tournures'
import { communeExacte, communesConnues, DEPART_BRIGNAIS, libelleOrigine, origineDeCommune, origineDeCommuneFrance, libellePartirDe, pointDeDepart, sansDepart, type Origine } from './core/origine'
import { communeDuDepartement } from './communesFrance'
import { aDesDonneesPersonnelles } from './core/persistance'
import {
  basculerFavori,
  basculerVisite,
  dateDuJour,
  ecrireNote,
  nomsDuCarnet,
  origineDesPreferences,
  PREFERENCES_DEFAUT,
  RAYON,
  rayonPourInclure,
  versStockage,
  type Preferences,
  type Visite,
  VERSION_PREFERENCES,
} from './core/preferences'
import {
  favorisCaches,
  favorisFermes,
  listeCourte,
  normaliser,
  plusProche,
  videAussiSans,
  videParLeTexte,
  rechercher,
  rechercherPartout,
  sansDepartNiRecherche,
  compterParDepartement,
  libelleRaison,
  raisonsDEcart,
  favorisASignaler,
  fichesEnActivite,
  momentDemande,
  ouvertesAuMoment,
  QUANDS,
  type Criteres,
  type Filtres,
  type Quand,
} from './core/recherche'
import { texteDuCompte } from './core/compte'
import { departementTape, libelleDepartement, departementDuLien } from './core/departements'
import { filtresActifs, filtresTus, phraseCarnetCacheParOsm, phraseOuvertesAuMoment, resumeDesFiltres, unFiltreSeCache, type EtatFiltres } from './core/filtres'
import { libelleVerification } from './core/fiche'
import { DONNEES, NOUVEAUTES } from './core/nouveautes'
import { DERNIERE } from './core/releases'
import motDuMois from 'virtual:mot-du-mois'
import { MotDuMois } from './MotDuMois'
import { lireRaccourci } from './core/raccourcis'
import { t } from './i18n'
import { Groupe } from './Groupe'
import { LienExterne } from './LienExterne'
import { favorisSuivis, notesSuivies, visitesSuivies, type NomsDevenus } from './core/noms-devenus'
import { ficheDuLien } from './core/partage'
import { ecranDeLEtat, etatDEcran, etatDeFiche, etatDeVue, ficheDeLEtat, vueDeLEtat, gesteDEcran, gesteHistorique, type Ecran } from './core/retour'
import { entreesDuCarnet } from './core/carnet'
import { communeCommencePar, communeDeBrasseries, DEBUTS_VAGUES, nomExact, type CommuneFrance, type CommuneIndexee } from './core/communes'
import { communesDeFrance } from './communesFrance'
import { distanceKm, formaterDistance } from './core/distance'
import { lienAjout } from './core/signalement'
import type { Brasserie, Categorie } from './core/schema'
import { CarteDifferee } from './CarteDifferee'
import { FiltreType } from './FiltreType'
import { Installer } from './Installer'
import { MiseAJour } from './MiseAJour'
import { LimiteDeChargement } from './LimiteDeChargement'
import { Icone } from './Icone'
import { Liste } from './Liste'
import { MesFavoris } from './MesFavoris'
import { PointDeDepart } from './PointDeDepart'
import { ChampOuQuoi } from './ChampOuQuoi'
import { abonner, oublierLangue, useDemandeDeLangue, useLangue } from './langue'
import { appliquerTheme } from './theme'
import { oublierLesLieux } from './cacheTuiles'
import type { Stockage } from './stockage'
import { rechargerLaPage } from './recharger'

// L'affichette et son QR (S38) : chargés au premier clic, hors du chemin
// d'ouverture (revue adverse S38 : ~57 ko de source dans le paquet principal).
const AffichetteDifferee = lazy(() => import('./Affichette'))
// L'écran « Mon carnet » (S721) : hors du premier écran, demandé dès l'ouverture
// pour que la barre du bas le trouve prêt. Demandé par `lazy` au premier rendu
// et par l'effet d'ouverture : un seul `import()`. Avec deux, WebKit demandait
// parfois le fichier deux fois (S735, #250).
const chargerCarnet = demandeUnique(() => import('./EcranCarnet'))
const EcranCarnet = lazy(chargerCarnet)



// La carte (MapLibre) pèse l'essentiel du JavaScript : chargée à part, elle ne
// retarde pas la liste, qui suffit seule à trouver une brasserie.

/**
 * Les communes des fiches du premier écran, pour relire un départ gardé à
 * l'ancien format (sans coordonnées, S8 à S20). Une commune de la suite
 * (le 71 était déjà dans le fichier du 15/10) est relue à l'arrivée de la
 * suite, plus bas (revue adverse S294).
 */
const COMMUNES = communesConnues(FICHES_PREMIER_ECRAN)

/**
 * Les choix de « Quand ? » (S487). Des appels littéraux : le test des
 * traductions les retrouve, et l'audit des e2e retrouve chaque `data-testid`
 * (§4ter).
 */
const LIBELLE_MOMENT: Readonly<Record<Quand, () => string>> = {
  tout: () => t('Peu importe'),
  maintenant: () => t('Maintenant'),
  soir: () => t('Ce soir'),
  sam: () => t('Samedi'),
  dim: () => t('Dimanche'),
}
const TESTID_MOMENT: Readonly<Record<Quand, string>> = {
  tout: 'moment-tout',
  maintenant: 'moment-maintenant',
  soir: 'moment-soir',
  sam: 'moment-sam',
  dim: 'moment-dim',
}

/** Les visites reçues d'un autre onglet, relues par les mêmes règles que le stockage. */

type Couche = { brasseries: readonly Brasserie[]; extrait: string; devenus: NomsDevenus } | null

const SANS_LIEU: LieuTape = { formes: [], departement: false, sur: false }

export function App({
  stockage,
  couche = null,
  coucheTardive,
}: {
  stockage: Stockage
  couche?: Couche
  /** La même couche, si elle arrive après l'attente de `main.tsx` (A14). */
  coucheTardive?: Promise<Couche>
}) {
  const ini = stockage.initiales
  const langue = useLangue()
  const { absent: anglaisAbsent, demander: demanderLangue } = useDemandeDeLangue()
  // Une fiche partagée (S27, `#fiche=…`) : son nom dans la recherche, et la
  // fiche ouverte — trouvée à toute distance, comme un nom tapé.
  const [ficheOuverte, setFicheOuverte] = useState(() => ficheDuLien(window.location.hash))
  const [texte, setTexte] = useState(ficheOuverte ?? '')
  const [lienPartage, setLienPartage] = useState(ficheOuverte !== undefined)
  /**
   * La fiche vue depuis « Mon carnet » (#522) : la liste ne montre qu'elle,
   * et les filtres, masqués, ne changent pas. Une première version mettait le
   * nom dans la recherche et levait les filtres, pour les rendre au retour :
   * un effacement, un rechargement ou une case cochée entre-temps rendait un
   * état faux (revue adverse). `entrees` : ce qu'il faut reculer dans l'historique
   * pour retrouver la liste.
   */
  const [vueDuCarnet, setVueDuCarnet] = useState<{ nom: string; entrees: 1 | 2 } | null>(null)
  const [rayonKm, setRayonKm] = useState<number>(ini.rayonKm)
  const [origine, setOrigine] = useState<Origine>(() => origineDesPreferences(ini.depart, COMMUNES))
  // Aucun départ choisi (S488, choix de Cédric du 26/12) : aucune distance
  // n'est comptée, et sans rien de cherché l'écran ne montre que « Par où
  // commencer ? » (`accueil`, plus bas).
  const sansDep = sansDepart(origine)
  const depart = pointDeDepart(origine)
  // Ce que « Autour de moi » dit de sa précision, redit dans le carnet (#531).
  const [precision, setPrecision] = useState<string | null>(null)
  // Le départ du premier rendu, pour savoir si la personne en a changé.
  const origineInitiale = useRef(origine)
  // « Autour de moi » gardé mais pas encore relocalisé (permission non
  // donnée, GPS lent) : l'écran reste sans départ, le stockage garde le choix
  // tant que la personne n'en a pas fait d'autre. Sans cela, l'ouverture
  // réécrivait « aucun départ » et le choix était perdu (revue code S21).
  const [autourEnAttente, setAutourEnAttente] = useState(ini.depart.type === 'autour')
  const choisirOrigine = (o: Origine) => {
    setAutourEnAttente(false)
    setOrigine(o)
  }
  const [categories, setCategories] = useState<readonly Categorie[]>(ini.categories)
  const [selection, setSelection] = useState<string | null>(ficheOuverte ?? null)
  // Le geste « retour » referme la fiche au lieu de quitter l'application
  // (S435, #462) : la règle est dans `core/retour.ts`.
  const auMontage = useRef(true)
  useEffect(() => {
    // Sur l'entrée d'un écran (S495), la fiche se range dans cette entrée :
    // ni pousser ni reculer, qui feraient changer d'écran (Échap sur la
    // carte refermait la fiche cachée, et « retour » la rouvrait).
    const ecranDeLEntree = ecranDeLEtat(window.history.state)
    if (ecranDeLEntree !== undefined && ficheDuLien(window.location.hash) === undefined) {
      auMontage.current = false
      if ((ficheDeLEtat(window.history.state) ?? null) !== selection) window.history.replaceState(etatDEcran(ecranDeLEntree, selection), '')
      return
    }
    const geste = gesteHistorique({
      selection,
      ficheDeLEntree: ficheDeLEtat(window.history.state),
      lienDansLAdresse: ficheDuLien(window.location.hash) !== undefined,
      auMontage: auMontage.current,
    })
    auMontage.current = false
    if (geste === 'reculer') window.history.back()
    else if (geste === 'oublier') window.history.replaceState(null, '')
    else if (selection !== null && geste === 'pousser') {
      // Sans cela, le navigateur remet au retour le défilement du moment
      // de l'ouverture : refermer une fiche lue plus bas faisait sauter la
      // page (revue adverse S435). Le réglage vaut pour l'entrée d'avant,
      // et la nouvelle en hérite. Jamais remis à « auto » : dès `popstate`,
      // WebKit le lisait avant de remettre le sien, et la page sautait sur
      // iPhone (S503) ; un rechargement repart du haut dans les deux cas.
      window.history.scrollRestoration = 'manual'
      window.history.pushState(etatDeFiche(selection), '')
    } else if (selection !== null && geste === 'remplacer') window.history.replaceState(etatDeFiche(selection), '')
  }, [selection])
  // Ce que le lien partagé a mis dans la recherche, pour l'en retirer quand
  // « retour » quitte son entrée (revue adverse S435).
  const nomDuLienActif = useRef<string | undefined>(undefined)
  useEffect(() => {
    nomDuLienActif.current = lienPartage && ficheOuverte !== undefined && texte === ficheOuverte ? ficheOuverte : undefined
  }, [lienPartage, ficheOuverte, texte])
  useEffect(() => {
    const suivre = () => {
      // Un lien `#fiche=…` collé : c'est `hashchange`, plus bas, qui l'ouvre.
      if (ficheDuLien(window.location.hash) !== undefined) return
      if (nomDuLienActif.current !== undefined) {
        setTexte('')
        setLienPartage(false)
      }
      const nom = ficheDeLEtat(window.history.state) ?? null
      if (nom === null) {
        // La fiche se referme : si le focus y était, il va à sa ligne, qui
        // reste, plutôt qu'au haut de la page. Ailleurs (le champ de
        // recherche), il ne bouge pas (Inès, revue S435).
        const ligne = document.querySelector<HTMLButtonElement>('li.ouverte > .ligne')
        const actif = document.activeElement
        if (ligne !== null && (actif === null || actif === document.body || ligne.parentElement?.contains(actif) === true)) {
          ligne.focus({ preventScroll: true })
          ligne.scrollIntoView({ block: 'nearest' })
        }
      }
      setSelection(nom)
    }
    window.addEventListener('popstate', suivre)
    return () => {
      window.removeEventListener('popstate', suivre)
    }
  }, [])
  // Un lien `#fiche=…` collé dans l'onglet déjà ouvert : l'adresse change
  // sans recharger la page, et le lien était ignoré (A17).
  useEffect(() => {
    const suivre = () => {
      const nom = ficheDuLien(window.location.hash)
      if (nom === undefined) return
      setVueDuCarnet(null)
      setFicheOuverte(nom)
      setTexte(nom)
      setLienPartage(true)
      setSelection(nom)
    }
    window.addEventListener('hashchange', suivre)
    return () => {
      window.removeEventListener('hashchange', suivre)
    }
  }, [])
  const [type, setType] = useState<TypeCherche | undefined>(ini.type)
  const [favoris, setFavoris] = useState<readonly string[]>(ini.favoris)
  // Un raccourci de l'application installée (S46), lu une fois puis retiré
  // de l'adresse : un lien partagé ensuite ne le porte pas.
  const [raccourci] = useState(() => lireRaccourci(window.location.search))
  // Le département d'une page de département (`?dep=56`, S466) : lu une
  // fois et retiré de même.
  const [departementLie] = useState(() => departementDuLien(window.location.search))
  useEffect(() => {
    if (raccourci === undefined && departementLie === undefined) return
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  }, [raccourci, departementLie])
  const [favorisSeulement, setFavorisSeulement] = useState(ini.favorisSeulement || raccourci === 'favoris')
  // « Mes favoris » est une vue, pas un réglage : tant que la personne n'a
  // pas touché la case, ce qui est gardé reste son choix d'avant. Sans cela,
  // tous les lancements suivants s'ouvraient sur les seuls favoris (revue
  // adverse S46).
  const [favorisParRaccourci, setFavorisParRaccourci] = useState(raccourci === 'favoris')
  const [avecOsm, setAvecOsm] = useState(ini.avecOsm)
  // Mon carnet (S35) : les brasseries visitées, avec leur date, sur
  // l'appareil seulement.
  const [visites, setVisites] = useState(ini.visites)
  const [pasVisitees, setPasVisitees] = useState(ini.pasVisitees)
  // « Seulement les brasseries visitées ou avec ma note » (S350, A26) : les visitées et les notées.
  const [carnetSeulement, setCarnetSeulement] = useState(ini.carnetSeulement)
  // « Quand ? » (S487, à la place des cases « ce week-end », S70, et
  // « maintenant », S436) : pas gardé d'une visite à l'autre, le moment
  // change. L'instant est celui de la minute en cours : la liste suit
  // l'horloge. Tant qu'une fiche est ouverte, l'instant jugé ne bouge pas :
  // au tic de la minute, la brasserie qui ferme sortait de la liste, et sa
  // fiche avec, sous les yeux de la personne (revue adverse S436).
  const [quand, setQuand] = useState<Quand>('tout')
  const [choixSurLaCarte, setChoixSurLaCarte] = useState(0)
  const minute = useMinute()
  const [instantJuge, setInstantJuge] = useState(minute)
  if (selection === null && instantJuge !== minute) setInstantJuge(minute)
  // Le moment ne change d'identité que s'il change de valeur : « samedi »
  // reste le même d'une minute à l'autre, et la liste n'est pas recalculée.
  const momentALInstant = momentDemande(quand, instantJuge)
  const [moment, setMoment] = useState(momentALInstant)
  if (JSON.stringify(moment) !== JSON.stringify(momentALInstant)) setMoment(momentALInstant)
  // L'affichette à imprimer (S38) : montée le temps de l'impression, avec
  // un numéro pour qu'un second clic sur la même brasserie réimprime.
  const [affichette, setAffichette] = useState<{ brasserie: Brasserie; n: number } | null>(null)
  // Mes notes (S36) : une par brasserie, pour soi, sur l'appareil.
  const [notes, setNotes] = useState(ini.notes)
  // Les étapes cochées de la tournée (S794, #612) ; rien : les plus proches.
  const [etapesCochees, setEtapesCochees] = useState<readonly string[] | undefined>(ini.etapes)
  // Le thème au choix (S45).
  const [theme, setTheme] = useState(ini.theme)
  useEffect(() => {
    appliquerTheme(theme)
  }, [theme])
  // Le repli des filtres ne s'ouvre pas pour un département venu d'un lien :
  // comme pour « Voir le département » (S462), le compte le nomme, et la
  // liste reste dans le premier écran du téléphone (S401).
  const [departementChoisi, setDepartement] = useState<string | undefined>(departementLie)
  // Sur téléphone, les filtres secondaires sont repliés (S29 : la première
  // brasserie était à 2,1 écrans). Ouverts sur ordinateur, où ils tiennent
  // à côté du départ, et à l'ouverture si l'un d'eux est actif : un filtre
  // réglé ne se cache pas dès l'arrivée.
  const [filtresOuverts, setFiltresOuverts] = useState(
    () =>
      ecranLarge() || unFiltreSeCache({ ...ini, favorisSeulement, sansOsm: couche !== null && !ini.avecOsm }),
  )
  // Passé à 900 px de large (tablette tournée), le repli s'ouvre : les
  // filtres y tiennent à côté du départ (revue adverse S29). À chaque
  // passage, pas une fois (S629).
  const large = useEcranLarge(setFiltresOuverts)
  // Les écrans du téléphone (S495, #342) : la liste, la carte ou le carnet,
  // un à la fois sous 900 px ; au-delà, tout est montré et la barre n'existe
  // pas. L'écran n'est pas gardé d'une visite à l'autre.
  const telephone = !large
  // Page rechargée sur la carte ou le carnet : l'entrée d'historique le dit,
  // l'écran revient, et « retour » ramène toujours à la liste.
  const [ecran, setEcran] = useState<Ecran>(() => ecranDeLEtat(window.history.state) ?? 'liste')
  const titreCarte = useRef<HTMLHeadingElement>(null)
  const titreCarnet = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // Sans réseau ni copie : le message du carnet le dira.
    chargerCarnet().catch(() => undefined)
  }, [])
  // Le défilement de chaque écran, rendu quand on y revient ; et le titre à
  // focaliser après un changement fait par la barre (clavier, lecteur d'écran).
  const defilements = useRef<Record<Ecran, number>>({ liste: 0, carte: 0, carnet: 0 })
  const focusApresEcran = useRef(false)
  const ecranPeint = useRef<Ecran>(ecran)
  useLayoutEffect(() => {
    if (ecranPeint.current === ecran) return
    ecranPeint.current = ecran
    const voulu = defilements.current[ecran]
    window.scrollTo(0, voulu)
    if (!focusApresEcran.current) return
    focusApresEcran.current = false
    // Retour par la barre ou le geste : le reste d'un défilement animé (la
    // fiche qui arrivait) peut encore ajouter un pas, 18 px vus sur la CI.
    // Reposé à l'image suivante (S733), sauf si l'entrée d'arrivée ouvre une
    // fiche (« avance », lien), qui se met elle-même à l'écran.
    if (vueDeLEtat(window.history.state) === undefined && ficheDuLien(window.location.hash) === undefined) {
      requestAnimationFrame(() => {
        // Un petit écart seulement (9 à 33 px mesurés) : au-delà, quelqu'un a
        // défilé entre-temps, et on ne le défait pas (S734, main rouge).
        if (ecranPeint.current === ecran && Math.abs(window.scrollY - voulu) <= 50) window.scrollTo(0, voulu)
      })
    }
    const id = ecran === 'liste' ? 'titre-liste' : ecran === 'carte' ? 'titre-carte' : 'titre-carnet'
    document.getElementById(id)?.focus({ preventScroll: true })
  }, [ecran])
  /** Change d'écran : le défilement quitté se garde, l'historique suit (`core/retour.ts`). */
  const montrer = useCallback((vers: Ecran) => {
    defilements.current[ecranPeint.current] = window.scrollY
    focusApresEcran.current = true
    const etat: unknown = window.history.state
    const fiche = ficheDeLEtat(etat)
    const geste = gesteDEcran(vers, ecranDeLEtat(etat))
    if (geste === 'reculer' && fiche !== undefined) {
      // La fiche restée ouverte reprend son entrée : un « retour » la refermera.
      window.history.replaceState(etatDeFiche(fiche), '')
    } else if (geste === 'reculer') {
      // `popstate`, plus bas, pose l'écran.
      window.history.back()
      return
    } else if (vers !== 'liste') {
      // Une fiche ouverte : son entrée devient celle de l'écran, qui la porte.
      if (geste === 'pousser' && fiche === undefined) window.history.pushState(etatDEcran(vers), '')
      else window.history.replaceState(etatDEcran(vers, fiche), '')
    }
    setEcran(vers)
  }, [])
  useEffect(() => {
    const suivre = () => {
      // Le geste « retour » porte aussi le focus sur le titre de l'écran : il restait sur `body` (Inès, revue S495).
      focusApresEcran.current = true
      setEcran(ecranDeLEtat(window.history.state) ?? 'liste')
    }
    window.addEventListener('popstate', suivre)
    return () => {
      window.removeEventListener('popstate', suivre)
    }
  }, [])
  /**
   * Revient à la liste pour y ouvrir une fiche (depuis la carte ou le
   * carnet). L'entrée de l'écran quitté devient celle de la fiche : reculer
   * puis pousser se croiseraient (`history.back` est asynchrone), et un seul
   * « retour » doit refermer la fiche, sur la liste.
   */
  const versLaFiche = useCallback((nom: string) => {
    if (ecranPeint.current === 'liste') return
    focusApresEcran.current = false
    if (ecranDeLEtat(window.history.state) !== undefined) window.history.replaceState(etatDeFiche(nom), '')
    // La fiche se met elle-même à l'écran : pas de défilement rendu.
    defilements.current.liste = window.scrollY
    setEcran('liste')
  }, [])
  /** Ce que dit l'écran après un geste sur les favoris ou l'effacement. */
  // Chaque annonce est un nouveau nœud (S317) : à texte égal, la région
  // vivante ne bougeait pas, et un second échec n'était pas lu (revue adverse S303).
  // `criteres` : pour l'annonce d'un geste sur une fiche (favori, carnet),
  // la signature des critères au moment du geste ; elle ne s'affiche plus
  // quand les critères changent (A25 : elle restait collée au compte).
  // `auChamp` : sous le champ « Où ? Quoi ? », pas dans la barre du compte, que
  // cette longue phrase décollait en fin de page, hors de l'écran (S802, #595).
  const [annonce, setAnnonceCompte] = useState<{ texte: string; n: number; criteres?: string; aFiger?: boolean; auChamp?: boolean }>({ texte: '', n: 0 })
  const setAnnonce = useCallback((texte: string, criteres?: string) => {
    setAnnonceCompte((a) => ({ texte, n: a.n + 1, ...(criteres === undefined ? {} : { criteres }) }))
  }, [])
  // Une annonce déjà écrite resterait dans l'autre langue, quel que soit le
  // bouton touché (S788, #606).
  useEffect(
    () =>
      abonner(() => {
        setAnnonce('')
      }),
    [setAnnonce],
  )
  // Ce geste change les critères : l'annonce prend ceux du rendu qui suit, et
  // s'efface au changement d'après, comme les autres (S737).
  const annoncerAvecLesCriteres = (texte: string, auChamp = false) => {
    setAnnonceCompte((a) => ({ texte, n: a.n + 1, aFiger: true, auChamp }))
  }
  const annoncerFiltresLeves = () => {
    annoncerAvecLesCriteres(t('Filtres levés : vos favoris, visites et notes sont gardés.'))
  }
  // Dire « ajoutée à vos favoris » n'a de sens que sur l'écran du geste (S563).
  const oublierLeGeste = useCallback(() => {
    setAnnonceCompte((a) => (a.criteres === undefined ? a : { texte: '', n: a.n }))
  }, [])
  const ecranDuGeste = useRef(ecran)
  useEffect(() => {
    if (ecranDuGeste.current !== ecran) oublierLeGeste()
    ecranDuGeste.current = ecran
  }, [ecran, oublierLeGeste])
  const compte = useRef<HTMLParagraphElement>(null)
  const annonceDuChamp = useRef<HTMLParagraphElement>(null)
  const recherche = useRef<HTMLInputElement>(null)
  /**
   * Après un geste qui fait disparaître le bouton touché, le focus va au
   * compte, qui dit ce qui s'est passé. Barre décollée (texte agrandi, S304),
   * le compte est en fin de page et le navigateur y emmenait la page : on
   * vise alors `repli`, près du geste (S319). Le compte, région « status »,
   * annonce quand même. Écarté : `preventScroll` sur le compte, qui laisse le
   * focus hors de l'écran et fait sauter la page à la touche Tab suivante.
   * Le repli est cadré par son haut : à 200 %, une ligne dépasse la hauteur
   * de l'écran, et le cadrage du navigateur en coupait le nom (revue S319).
   * Le clavier virtuel qu'ouvrirait le champ de recherche n'est pas mesuré
   * (Playwright ne le simule pas) : à essayer sur un vrai téléphone.
   */
  const focusApresGeste = (repli: HTMLElement | null | undefined) => {
    const decollee = barre.current?.hasAttribute('data-decollee') === true
    if (!decollee || !repli) {
      const cible = compte.current
      // Collé en bas, le compte est à l'écran, mais dans la marge de
      // défilement qui porte sa hauteur : le navigateur le croyait caché et
      // faisait sauter la page de 401 px (S806, #630).
      cible?.focus({ preventScroll: true })
      // Barre décollée, ou liste vidée (il remonte en tête) : là, on y va.
      requestAnimationFrame(() => {
        const r = cible?.getBoundingClientRect()
        if (r !== undefined && (decollee || r.top < 0 || r.bottom > window.innerHeight)) cible?.scrollIntoView({ block: 'nearest' })
      })
      return
    }
    repli.focus({ preventScroll: true })
    // Après le rendu : la ligne retirée, au-dessus, fait encore remonter la
    // voisine quand elle disparaît.
    requestAnimationFrame(() => {
      repli.scrollIntoView({ block: 'start' })
    })
  }
  const { enLigne, horsLigne } = useConnexion()

  /** Vrai depuis que l'échec d'une écriture a été dit, jusqu'à la prochaine réussie (S801). */
  const ecritureRatee = useRef(false)
  // À part de la barre du compte : longue, l'alerte la décollait en fin de page
  // sur petit écran, et l'annonce suivante l'effaçait (Odile, S801).
  const [alerteEcriture, setAlerteEcriture] = useState('')
  const ecritureReprise = useCallback(() => {
    ecritureRatee.current = false
    setAlerteEcriture('')
  }, [])
  // Chaque changement est gardé sur l'appareil (S9). Le texte tapé et la
  // fiche ouverte ne le sont pas : ce sont des gestes, pas des réglages.
  // On n'écrit que ce qui diffère de ce qui est déjà gardé (revue code S9) :
  // écrire au montage réécrivait les valeurs par défaut juste après un
  // effacement, et figeait un stockage relu en partie.
  const dejaGarde = useRef(JSON.stringify(versStockage(ini)))
  // Ce qui est gardé, calculé une fois : écrit par l'effet ci-dessous, et
  // enregistré tel quel par la sauvegarde (S37).
  const garde: Preferences = useMemo(
    () =>
      versStockage({
        version: VERSION_PREFERENCES,
        rayonKm,
        categories: [...categories],
        ...(type === undefined ? {} : { type }),
        depart: autourEnAttente && sansDep ? { type: 'autour' } : origine,
        favoris: [...favoris],
        ...(etapesCochees === undefined ? {} : { etapes: [...etapesCochees] }),
        favorisSeulement: favorisParRaccourci ? ini.favorisSeulement : favorisSeulement,
        avecOsm,
        visites: [...visites],
        pasVisitees,
        carnetSeulement,
        notes: [...notes],
        theme,
      }),
    [rayonKm, categories, type, origine, sansDep, autourEnAttente, favoris, etapesCochees, favorisSeulement, favorisParRaccourci, ini.favorisSeulement, avecOsm, visites, pasVisitees, carnetSeulement, notes, theme],
  )
  useEffect(() => {
    const texte = JSON.stringify(garde)
    if (texte === dejaGarde.current) return
    dejaGarde.current = texte
    void stockage.garder(garde).then((ecrit) => {
      // Une seule fois tant que rien ne s'écrit (S801, #629). Sans stockage du
      // tout, « Mon carnet » le dit déjà. Phrases dans le fichier du carnet :
      // le premier écran n'a plus de place.
      if (ecrit !== ecritureRatee.current || !stockage.disponible) return
      if (ecrit) ecritureReprise()
      else ecritureRatee.current = true
      // Phrases introuvables (fichier du carnet absent) : le prochain échec réessaie.
      chargerCarnet().then(
        (m) => { (ecrit ? setAnnonce : setAlerteEcriture)(m.phraseDEcriture(ecrit)) },
        () => { ecritureRatee.current = false },
      )
    })
  }, [stockage, garde, setAnnonce, ecritureReprise])

  // Le carnet passe d'un onglet à l'autre (S24, S35 ; crochet sorti en S237).
  const remettreAZeroRef = useRef<() => void>(() => undefined)
  const { annoncerEffacement, tenirPourPartage } = useCarnetEntreOnglets(
    { favoris, visites, notes },
    { favoris: setFavoris, visites: setVisites, notes: setNotes, effacement: () => { remettreAZeroRef.current() } },
  )

  const ensembleFavoris = useMemo(() => new Set(favoris), [favoris])
  const datesDeVisite = useMemo(() => new Map(visites.map((v) => [v.nom, v.date])), [visites])
  const textesDeNote = useMemo(() => new Map(notes.map((n) => [n.nom, n.texte])), [notes])
  const exclure = useMemo(
    () => (pasVisitees ? new Set(visites.map((v) => v.nom)) : undefined),
    [pasVisitees, visites],
  )
  const ensembleCarnet = useMemo(() => nomsDuCarnet(visites, notes), [visites, notes])
  // La fiche ouverte reste dans la liste : effacer sa note pour la
  // réécrire, ou décocher sa visite, la faisait disparaître en pleine
  // frappe, focus compris (revue adverse S350).
  const carnet = useMemo(
    () => (carnetSeulement ? (selection === null ? ensembleCarnet : new Set([...ensembleCarnet, selection])) : undefined),
    [carnetSeulement, ensembleCarnet, selection],
  )

  // Toute la France (S25) : la couche OpenStreetMap, chargée avant l'écran
  // (`main.tsx`), ou absente si elle n'a pas pu se charger.
  // Arrivée après les 3 s d'attente, elle n'était plus prise qu'au
  // rechargement, et les favoris OSM restaient invisibles (A14).
  // En attendant, l'écran dit qu'elle arrive, pas qu'elle a échoué (revue
  // Bernard S333 : « n'ont pas pu se charger » sur une connexion lente).
  const [tardive, setTardive] = useState<Couche | 'attente'>(() =>
    couche === null && coucheTardive !== undefined ? 'attente' : null,
  )
  useEffect(() => {
    if (couche !== null || coucheTardive === undefined) return
    let actif = true
    void coucheTardive.then((c) => {
      if (actif) setTardive(c)
    })
    return () => {
      actif = false
    }
  }, [couche, coucheTardive])
  const coucheVue = couche ?? tardive
  const osm = useMemo(
    () =>
      coucheVue === 'attente'
        ? { etat: 'attente' as const, brasseries: [] as readonly Brasserie[], extrait: '' }
        : coucheVue === null
          ? { etat: 'echec' as const, brasseries: [] as readonly Brasserie[], extrait: '' }
          : { etat: 'pret' as const, ...coucheVue },
    [coucheVue],
  )
  // Les fiches vérifiées hors de la région de départ arrivent juste après le
  // premier rendu (S294) : toujours demandées, quelle que soit la position.
  const [suite, setSuite] = useState<
    { etat: 'attente' } | { etat: 'pret'; fiches: readonly Brasserie[] } | { etat: 'echec' }
  >({ etat: 'attente' })
  useEffect(() => {
    let actif = true
    chargerSuite().then(
      (fiches) => {
        if (!actif) return
        setSuite({ etat: 'pret', fiches })
        // Un départ gardé à l'ancien format dans une commune de la suite
        // (le 71 était déjà dans le fichier du 15/10) : relu maintenant, si
        // la personne n'a pas choisi d'autre départ entre-temps (revue
        // adverse S294).
        if (ini.depart.type === 'commune' && ini.depart.lat === undefined) {
          const relue = origineDesPreferences(ini.depart, communesConnues([...FICHES_PREMIER_ECRAN, ...fiches]))
          if (relue.type === 'commune') setOrigine((o) => (o === origineInitiale.current ? relue : o))
        }
      },
      () => {
        if (actif) setSuite({ etat: 'echec' })
      },
    )
    return () => {
      actif = false
    }
  }, [ini.depart]) // Les réglages lus au démarrage : ne changent pas.
  const fiches = useMemo(
    () => (suite.etat === 'pret' ? [...FICHES_PREMIER_ECRAN, ...suite.fiches] : FICHES_PREMIER_ECRAN),
    [suite],
  )
  /** Combien de brasseries proposent chaque type ; les fermées, que la liste ne montre pas, n'y sont pas (S424, #413). */
  const fichesActives = useMemo(() => fichesEnActivite(fiches), [fiches])
  const nbParType = useMemo(() => compterTypes(fichesActives), [fichesActives])
  const nbRenseignees = useMemo(() => fichesActives.filter((b) => b.beers.length > 0).length, [fichesActives])
  /** Les départements du fichier, pour dire où il s'arrête (revue globale S22). */
  const departements = useMemo(() => [...new Set(fiches.map((b) => b.d))].sort(), [fiches])
  const toutes = useMemo(() => [...fiches, ...osm.brasseries], [fiches, osm.brasseries])
  // Ce qui est cherché : sans la couche OSM si la personne l'a décochée
  // (revue persona S25 : « À confirmer » seul ne la séparait pas du vérifié).
  // Un lien partagé vers un point OSM l'ouvre même couche décochée (A2) :
  // sinon « Aucune brasserie ne correspond », sans dire pourquoi.
  const lienActif = lienPartage && ficheOuverte !== undefined && texte === ficheOuverte
  const lienVersOsm =
    lienActif && !fiches.some((b) => b.n === ficheOuverte)
  const cherchees = avecOsm || lienVersOsm ? toutes : fiches
  // La phrase du compte suit la règle du juge (S468) : l'accueil seul quand
  // on ne cherche qu'à boire sur place.
  const accueilSeul = seulementSurPlace(categories)

  const parDepartement = useMemo(() => compterParDepartement(cherchees), [cherchees])
  const apercu = useMemo(() => compterApercu(fiches, avecOsm ? osm.brasseries : []), [fiches, osm.brasseries, avecOsm])
  // Un département qui n'a plus de brasserie (couche OSM décochée) tombe :
  // gardé, il filtrait la liste sans plus paraître dans le menu (revue S27).
  const departement =
    departementChoisi !== undefined && parDepartement.has(departementChoisi) ? departementChoisi : undefined
  const [suggestion, setSuggestion] = useState<{ texte: string; n: number }>()
  // S441 (Chloé) : le nom exact d'une seule commune des fiches se propose
  // comme départ en un geste, sans passer par la liste des communes.
  const communesDesFiches = useMemo(() => communesConnues(fiches), [fiches])
  // « Lille 59 » aussi : le département tapé départage, même si aucune commune ne commence par ce texte.
  const exacte = sansDep && normaliser(texte).length >= 3 ? communeExacte(communesDesFiches, texte) : undefined
  // Un départ choisi lève le département : le dernier geste dit où l'on
  // cherche (S507, #501). Gardé, il laissait une liste à 585 km sous
  // « Distance maximale depuis Lyon : 30 km ».
  // Une commune sans brasserie à portée élargit la distance, une fois les
  // fiches arrivées (S783, #587) ; le curseur bougé entre-temps l'emporte.
  const [aElargir, setAElargir] = useState<string>()
  const partirDeLa = (o: Origine) => {
    setDepartement(undefined)
    choisirOrigine(o)
    setAElargir(o.type === 'commune' ? o.cle : undefined)
  }
  const partirDe = (c: NonNullable<typeof exacte>) => {
    const [nom = c.nom, dep = ''] = c.cle.split('|')
    setTexte('')
    // Tout de suite, depuis le milieu des fiches de la commune : la liste
    // change au geste. Puis le point de la liste des communes de France,
    // comme par le champ de la commune, si son fichier vient ET si ce départ est encore
    // celui-là : une réponse tardive n'écrase pas un geste fait entre-temps
    // (revue adverse S441 ; même règle que la localisation, S21).
    partirDeLa(origineDeCommune(c))
    focusApresGeste(recherche.current)
    void communeDuDepartement(nom, dep).then((trouvee) => {
      if (trouvee === undefined) return
      setOrigine((o) => (o.type === 'commune' && o.cle === c.cle ? { ...o, point: { lat: trouvee[2], lon: trouvee[3] } } : o))
    })
  }
  // Un nom de ville tapé dans la recherche de brasseries (S295, S437) :
  // tant qu'aucun départ n'est choisi, et à partir de trois lettres.
  const texteCompare = normaliser(texte)
  const peutProposerUnDepart = sansDep && texteCompare.length >= 3
  // « ipa » tapé seul mène au filtre par type (S721, #549).
  const typeNomme = typeTape(texte)
  // Pas sans départ : un type seul ramène à « Par où commencer ? », le filtre
  // posé sans se voir. Ni pour un nom de commune (« Les Rousses », « Sours »).
  const typePropose = typeNomme === type || sansDep || communeExacte(communesDesFiches, texte) !== undefined ? undefined : TYPES_BIERE.find((ty) => ty.type === typeNomme && (nbParType.get(ty.type) ?? 0) > 0)
  // Les communes des brasseries cherchées, couche OpenStreetMap comprise :
  // « Quimper » n'a pas de fiche vérifiée, Quimperlé a un point (#463).
  const communeDUneBrasserie = peutProposerUnDepart && communeDeBrasseries(cherchees, texte, true)
  // Une seule règle pour reconnaître une commune (#586) : « st etienne » aussi.
  const villeConnue = texteCompare.length >= 3 && communeDeBrasseries(cherchees, texte)
  // Les filtres seuls (S771) : le menu des départements les lit aussi, sans
  // rejuger les horaires à chaque frappe.
  const filtres = useMemo<Filtres>(
    () => ({
      categories,
      ...(type === undefined ? {} : { type }),
      ...(favorisSeulement ? { seulement: ensembleFavoris } : {}),
      ...(exclure === undefined ? {} : { exclure }),
      ...(carnet === undefined ? {} : { carnet }),
      ...(moment === undefined ? {} : { moment }),
    }),
    [categories, type, favorisSeulement, ensembleFavoris, exclure, carnet, moment],
  )
  const criteres = useMemo<Criteres>(
    () => ({ ...filtres, origine: depart, rayonKm, texte, ...(departement === undefined ? {} : { departement }) }),
    [filtres, depart, rayonKm, texte, departement],
  )
  const resultatsDesFiltres = useMemo(() => rechercher(cherchees, criteres), [cherchees, criteres])
  // Les nombres du menu suivent les filtres en cours (revue S27, fait en
  // S31). Un département à 0 reste dans le menu : le retirer aurait fait
  // tomber le choix au premier filtre décoché. Les mêmes filtres que la
  // liste, sans les recopier (S771).
  const parDepartementFiltre = useMemo(() => compterParDepartement(cherchees, filtres), [cherchees, filtres])
  const ficheDuCarnet = vueDuCarnet === null ? undefined : toutes.find((b) => b.n === vueDuCarnet.nom)
  const enVue = ficheDuCarnet !== undefined
  const nomEnVue = ficheDuCarnet?.n
  // La fiche d'un lien partagé (S787, #602), tant que son nom est dans la
  // recherche. Des filtres gardés l'écartaient et l'écran l'annonçait
  // « ouverte » : elle est alors montrée seule, comme celle du carnet, et la
  // raison est dite. Les filtres ne changent pas.
  const ficheDuLienPartage = useMemo(() => (lienActif ? toutes.find((b) => b.n === ficheOuverte) : undefined), [lienActif, toutes, ficheOuverte])
  const raisonsDuLien = useMemo(() => (ficheDuLienPartage === undefined ? [] : raisonsDEcart(ficheDuLienPartage, criteres)), [ficheDuLienPartage, criteres])
  const lienForce = !enVue && raisonsDuLien.length > 0
  const lienAbsent = lienActif && ficheDuLienPartage === undefined && suite.etat === 'pret' && osm.etat === 'pret'
  const ficheSeule = ficheDuCarnet ?? (lienForce ? ficheDuLienPartage : undefined)
  const resultats = useMemo(
    () => (ficheSeule === undefined ? resultatsDesFiltres : [{ brasserie: ficheSeule, ...(depart === undefined ? {} : { distanceKm: distanceKm(depart, ficheSeule) }) }]),
    [ficheSeule, resultatsDesFiltres, depart],
  )
  // Ce qui se propose quand rien n'est trouvé (S605, S622) : chargé à ce
  // moment-là, et lu seulement alors ; sinon le même texte proposait un
  // département ou non, selon ce qui avait été tapé avant.
  const rienTrouve = resultats.length === 0 && texteCompare !== ''
  const [propositions, setPropositions] = useState<typeof import('./core/propositions')>()
  useEffect(() => {
    // Une région (S773) se propose aussi quand son nom trouve quelque chose :
    // les brasseries de Bain-de-Bretagne ne sont pas celles de la Bretagne.
    if ((!rienTrouve && texteCompare.length < 3) || propositions !== undefined) return
    // Sans réseau ni copie : rien ne se propose, la recherche reste telle quelle.
    import('./core/propositions').then(setPropositions, () => undefined)
  }, [rienTrouve, texteCompare, propositions])
  // « Blonde Lyon » (S764) : le style se lit à part, et le reste nomme le lieu.
  const styleLieu = useMemo(() => (rienTrouve ? propositions?.styleEtLieu(texte) : undefined), [rienTrouve, propositions, texte])
  const typeDuLieu = TYPES_BIERE.find((ty) => ty.type === styleLieu?.type)
  const lieu = useMemo(() => (rienTrouve ? (styleLieu?.lieu ?? propositions?.lieuTape(texte)) : undefined) ?? SANS_LIEU, [rienTrouve, propositions, styleLieu, texte])
  // « Bretagne », « ipa en Bretagne » (S773, #578) : ses départements.
  // Avant toutes les fiches, un style sans résultat ne se juge pas : le geste
  // l'aurait perdu sans un mot (code review).
  const region = useMemo(() => {
    const r = propositions?.regionAProposer(texte, cherchees, filtres)
    return r?.styleTape === true && r.style === undefined && suite.etat === 'attente' ? undefined : r
  }, [propositions, texte, cherchees, filtres, suite.etat])
  // Le département que la recherche nomme, s'il n'est pas déjà choisi (S462).
  // « brasseries Ardèche », « dans le Morbihan » aussi (S622).
  const departementNomme = [texte, ...(lieu.departement ? lieu.formes : [])]
    .map((l) => departementTape(l, parDepartement.keys()))
    .find((d) => d !== undefined)
  // Le style n'est annoncé que si le geste en montre ; sinon le lieu seul, et
  // le type posé avant tombe : il viderait la liste sans un mot (S764).
  // Avant toutes les fiches, rien ne se juge encore : le style se garde, et se
  // juge à leur arrivée (`typeAJuger`) ; il se perdait sans un mot (S802).
  const typeDuDepartement =
    typeDuLieu !== undefined && departementNomme !== undefined && (suite.etat === 'attente' || rechercher(cherchees, { ...criteres, texte: '', departement: departementNomme, type: typeDuLieu.type }).length > 0) ? typeDuLieu : undefined
  const departementCherche = departementNomme === departement && typeDuDepartement === undefined ? undefined : departementNomme
  // Le département déjà choisi, retapé : son nom ne trouve aucune brasserie,
  // et le compte accusait les filtres (revues adverse et Marie, S462).
  const departementRetape = departementNomme !== undefined && departementNomme === departement && departementCherche === undefined ? departementNomme : undefined
  /**
   * Aller à un département tapé. Le type qui n'y montre rien tombe, et
   * l'écran le dit : il menait à une liste vide (S764, puis #577 pour le
   * département tapé seul). Écarté : l'écrire sur le bouton, qui mènerait
   * encore à du vide. Jugé seulement avec toutes les fiches : avant la suite,
   * les départements lointains n'ont que des points OpenStreetMap, sans bières,
   * et un type juste tombait (revue adverse S772).
   */
  // `voulu` sans défaut : `undefined` veut dire « aucun type », pas « le type
  // en cours » (revue adverse S773).
  const montreDans = (code: string, ty: typeof type) => {
    const c: Criteres = { ...criteres, texte: '', departement: code }
    delete c.type
    return rechercher(cherchees, ty === undefined ? c : { ...c, type: ty }).length > 0
  }
  const annoncerTypeRetire = (code: string, ty: typeof type) => {
    const libelle = TYPES_BIERE.find((x) => x.type === ty)?.libelle ?? ''
    annoncerAvecLesCriteres(t('Filtre par type « {type} » retiré : il ne laissait aucune brasserie à montrer dans le département {dep}.', { type: t(libelle), dep: libelleDepartement(code) }), true)
  }
  /** Le département et le type posés avant toutes les fiches, par un lien ou par un geste : jugés à leur arrivée (S802, #595). */
  const [typeAJuger, setTypeAJuger] = useState(() => (departementLie === undefined || ini.type === undefined ? undefined : { code: departementLie, type: ini.type }))
  if (typeAJuger !== undefined && suite.etat === 'pret' && osm.etat !== 'attente') {
    setTypeAJuger(undefined)
    const { code, type: pose } = typeAJuger
    // Un autre type ou un autre département choisi entre-temps l'emporte.
    if (departementChoisi === code && type === pose && !montreDans(code, pose) && montreDans(code, undefined)) {
      setType(undefined)
      annoncerTypeRetire(code, pose)
    }
  }
  /** Rend vrai si le type en cours est tombé, et que l'écran le dit. */
  const poserDepartement = (code: string, voulu: typeof type): boolean => {
    const garde = suite.etat !== 'pret' || voulu === undefined || montreDans(code, voulu) || !montreDans(code, undefined) ? voulu : undefined
    setDepartement(code)
    setType(garde)
    setTexte('')
    if (suite.etat === 'attente') setTypeAJuger(garde === undefined ? undefined : { code, type: garde })
    const retire = suite.etat === 'pret' && type !== undefined && garde === undefined && !montreDans(code, type)
    if (retire) annoncerTypeRetire(code, type)
    return retire
  }
  const allerAuDepartement = (code: string, voulu: typeof type) => {
    const retire = flushSync(() => poserDepartement(code, voulu))
    // Le bouton ou la liste disparaît : le focus revient à la recherche, ou à
    // l'annonce, juste dessous, qu'il amène à l'écran (S802).
    if (retire) annonceDuChamp.current?.focus()
    else focusApresGeste(recherche.current)
  }
  // « Par où commencer ? » seul (S488), sauf une fiche vue depuis le carnet (S495).
  const departementLieEnAttente = suite.etat === 'attente' && departementLie !== undefined && departementChoisi === departementLie
  const accueil = sansDepartNiRecherche(criteres) && !departementLieEnAttente && !enVue
  const barre = useHauteurBarre(!accueil, telephone)
  useEnteteSortie()
  // « Par où commencer ? » vient seul : pas de barre des écrans, et le carnet
  // est dans son repli.
  const cache = (e: Ecran) => telephone && !accueil && ecran !== e
  const barreEcrans = useHauteurEcrans(telephone && !accueil)
  const surLeCarnet = telephone && ecran === 'carnet'
  // Pour le champ « Où ? Quoi ? » (S765) : la liste du texte, et les
  // départements qui ont des brasseries.
  const brasseriesDuTexte = useMemo(() => resultats.map((r) => r.brasserie), [resultats])
  const codesDepartements = useMemo(() => [...parDepartement.keys()], [parDepartement])
  const listeApresFiltre = useListeApresFiltre(
    useMemo(() => resultats.map((r) => r.brasserie.n).join('\n'), [resultats]),
    barre,
  )
  // La fiche ouverte sort de la liste (recherche, filtre, favori retiré) :
  // elle se referme pour de bon, et son entrée d'historique part avec
  // elle. Sinon « retour » ne refermait plus rien de visible (revue adverse
  // et Inès, S435). Seulement pour une fiche ouverte ici : un lien partagé
  // garde sa fiche le temps que la suite des fiches arrive (S294).
  // Pas pendant la vue d'une fiche du carnet : elle est seule dans la liste, et
  // une autre fiche restée ouverte passait pour sortie (revue adverse S495).
  const selectionSortie = !enVue && selection !== null && !resultats.some((r) => r.brasserie.n === selection)
  // Sur la carte, l'entrée est celle de l'écran : reculer en faisait sortir
  // (revue adverse S779). La fiche se referme dans cette entrée, sans reculer.
  if (selectionSortie && telephone && ecran === 'carte' && !lienPartage) setSelection(null)
  useEffect(() => {
    // Reculer suffit : `popstate`, plus haut, referme la fiche. Jamais sur
    // l'entrée d'une fiche du carnet : au retour par « avance », la vue n'est
    // pas encore posée et une fiche cachée par les filtres passait pour
    // sortie (S733).
    if (
      selectionSortie &&
      vueDeLEtat(window.history.state) === undefined &&
      ficheDeLEtat(window.history.state) !== undefined &&
      ficheDuLien(window.location.hash) === undefined
    )
      window.history.back()
  }, [selectionSortie])
  // Liste vide : le texte est peut-être une ville sans aucune brasserie
  // (« Vannes »). Le fichier des communes de France, le même pour tous et
  // gardé d'avance par le service worker, n'est lu que dans ce cas : une
  // brasserie trouvée ne le fait pas demander (S437). Une brasserie cachée
  // par un filtre, si : la liste est vide. Laissé ainsi (S502, #483) : le
  // texte peut aussi être une ville, et le service worker garde le fichier.
  // Tant que les fiches ou la couche arrivent, la liste n'est pas encore
  // « vide » : un nom de brasserie d'une autre région faisait lire le
  // fichier sur une connexion lente (revue adverse S437).
  // Une faute de frappe (S605, #465) : le texte le plus proche qui mène à une
  // brasserie, filtres compris : proposer un nom que la liste ne montrerait
  // pas ne sert à rien (revue adverse).
  const candidatProche = useMemo(() => {
    if (propositions === undefined || resultats.length > 0 || suite.etat === 'attente' || osm.etat === 'attente') return undefined
    if (departementNomme !== undefined || region !== undefined || !videParLeTexte(cherchees, criteres)) return undefined
    const lieu = criteres.departement === undefined ? cherchees : cherchees.filter((b) => b.d === criteres.departement)
    const corrige = propositions.texteProche(lieu, texte)
    return corrige !== undefined && rechercher(cherchees, { ...criteres, texte: corrige }).length > 0 ? corrige : undefined
  }, [propositions, resultats, suite.etat, osm.etat, cherchees, criteres, texte, departementNomme, region])
  const chercherEnFrance =
    peutProposerUnDepart &&
    !communeDUneBrasserie &&
    resultats.length === 0 &&
    suite.etat !== 'attente' &&
    osm.etat !== 'attente'
  // « près de Lyon » ou « Quimpr » (S622) : des communes à proposer. Avec un
  // départ choisi aussi : la liste est vide, et rien d'autre n'aide.
  const partoutEnFrance = useMemo(() => {
    const c = { ...criteres }
    delete c.departement
    return c
  }, [criteres])
  const texteIntrouvable = useMemo(() => rienTrouve && videParLeTexte(cherchees, partoutEnFrance), [rienTrouve, cherchees, partoutEnFrance])
  const chercherUnLieu =
    rienTrouve &&
    region === undefined &&
    // « Ipa Vienne » : la ville et le département, aucun n'est deviné (S764).
    (departementNomme === undefined || typeDuLieu !== undefined) &&
    (lieu.formes.length > 0 || texteCompare.length >= 5) &&
    // Un nom de brasserie juste, caché par un filtre ou hors du département
    // choisi, n'est pas une ville mal écrite (relecture adverse S622).
    texteIntrouvable &&
    suite.etat !== 'attente' &&
    osm.etat !== 'attente'
  const [communesFrance, setCommunesFrance] = useState<readonly CommuneIndexee[]>()
  // Le texte validé par Entrée, ou la touche « Rechercher » du clavier (S727).
  const [texteValide, setTexteValide] = useState<string>()
  const villeValidee = peutProposerUnDepart && texteValide === texte && resultats.length > 0
  useEffect(() => {
    if ((!chercherEnFrance && !chercherUnLieu && !villeValidee && candidatProche === undefined) || communesFrance !== undefined) return
    let attendu = true
    communesDeFrance().then(
      (index) => {
        if (attendu) setCommunesFrance(index)
      },
      // Sans réseau ni copie : pas de proposition, la recherche reste telle quelle.
      () => undefined,
    )
    return () => {
      attendu = false
    }
  }, [chercherEnFrance, chercherUnLieu, villeValidee, candidatProche, communesFrance])
  const communeDeFrance = useMemo(
    () => chercherEnFrance && communesFrance !== undefined && communeCommencePar(communesFrance, texte),
    [chercherEnFrance, communesFrance, texte],
  )
  // « bar » ou « pub » nomment un lieu où boire, pas une ville (S720, #478) ;
  // « mont », « saint » ou « ville » commencent trop de noms, et un style
  // (« sour ») n'est une ville qu'écrit comme elle (« Les Rousses ») (S727).
  // Présentation seulement ; « Bar-le-Duc » tapé en entier se propose toujours.
  const motCommun =
    ['bar', 'pub'].includes(texteCompare) ||
    DEBUTS_VAGUES.has(texteCompare) ||
    (typeNomme !== undefined && !villeConnue)
  const communeTapee = !motCommun && (communeDUneBrasserie || communeDeFrance)
  // « Calais » n'est pas « palais » mal tapé : un texte qui commence le nom
  // d'une commune de France n'est jamais corrigé. Sans le fichier des
  // communes, rien ne se propose (revue adverse S605).
  // « Laval » rend Saint-Germain-Laval : la liste n'est pas vide, et le fichier
  // des communes n'est pas lu. À la touche Entrée, il l'est (S727, #478) ; à
  // chaque nom de brasserie tapé, il resterait 1,2 Mo pour rien (S437).
  const nommable = villeValidee && !motCommun && !communeDUneBrasserie && exacte === undefined
  const communesNommees = useMemo(
    () => (nommable && communesFrance !== undefined ? communesFrance.map((c) => c.commune).filter((c) => nomExact(c, texte)).slice(0, 3) : []),
    [nommable, communesFrance, texte],
  )
  const communesProposees = useMemo(
    () => (chercherUnLieu && communesFrance !== undefined && propositions !== undefined ? propositions.communesAProposer(communesFrance, texte, departementNomme === undefined ? lieu : { ...lieu, sur: false }) : communesNommees)
        // Partir de là doit montrer quelque chose, filtres compris (S605, CA2) :
        // sans brasserie à portée du curseur, pas de proposition ; au-delà du
        // rayon choisi, `partirDeLa` l'élargit jusqu'à la plus proche.
        .flatMap((commune: CommuneFrance) => {
          const depuis: Criteres = { ...partoutEnFrance, texte: '', origine: { lat: commune[2], lon: commune[3] }, rayonKm: RAYON.max }
          const rayonAvec = (c: Criteres) => rayonPourInclure(Math.min(...rechercher(cherchees, c).map((r) => r.distanceKm ?? Infinity)))
          // Le style tapé, s'il s'en trouve à portée ; sinon le lieu seul (S764).
          const avecStyle = typeDuLieu === undefined ? undefined : rayonAvec({ ...depuis, type: typeDuLieu.type })
          if (avecStyle !== undefined) return [{ commune, style: typeDuLieu }]
          if (typeDuLieu !== undefined) delete depuis.type
          return rayonAvec(depuis) === undefined ? [] : [{ commune, style: undefined }]
        }),
    [chercherUnLieu, communesFrance, propositions, texte, lieu, typeDuLieu, departementNomme, communesNommees, cherchees, partoutEnFrance],
  )
  // « proche Lyon » n'est pas « roche Lyon » mal tapé (Marie, S622).
  const lieuTrouve = (lieu.sur || typeDuLieu !== undefined) && communesProposees.length > 0
  const proche =
    !lieuTrouve && candidatProche !== undefined && !communeTapee && exacte === undefined && communesFrance !== undefined && !communeCommencePar(communesFrance, texte)
      ? candidatProche
      : undefined
  // Pas `criteres` en entier : marquer une visite change `exclure`, mettre
  // en favori change `seulement`, et l'annonce de ce geste s'effaçait aussitôt.
  // Une commune par sa clé : son point se précise après le geste (S441, S783).
  const signatureCriteres = JSON.stringify([origine.type === 'commune' ? origine.cle : origine, rayonKm, texte, categories, type, favorisSeulement, pasVisitees, carnetSeulement, departement, quand, avecOsm, vueDuCarnet?.nom])
  // Ajusté au rendu (motif React « état dérivé »), une seule fois par geste.
  if (annonce.aFiger === true) setAnnonceCompte({ ...annonce, aFiger: false, criteres: signatureCriteres })
  const annonceVisible = annonce.criteres === undefined || annonce.criteres === signatureCriteres
  // Hors de l'écran de la liste, le champ est caché : elle reste au compte.
  const annonceAuChamp = annonce.auChamp === true && annonce.texte !== '' && annonceVisible && !cache('liste')
  const annonceAuCompte = annonce.texte !== '' && annonceVisible && !annonceAuChamp
  // Les critères ont changé : l'annonce est vidée, pas seulement cachée. Elle
  // revenait quand on remettait les critères d'avant (S737).
  if (!annonceVisible && annonce.aFiger !== true && annonce.texte !== '') setAnnonceCompte({ texte: '', n: annonce.n })
  // La liste serait-elle vide aussi sans le moment, ou sans le carnet ? Alors
  // ce n'est pas lui qu'il faut accuser (A11, S315). Calculé seulement quand
  // la liste est vide.
  const videSansMoment = useMemo(
    () => resultats.length === 0 && criteres.moment !== undefined && videAussiSans(cherchees, criteres, 'moment'),
    [resultats, cherchees, criteres],
  )
  // Combien le moment en annonce d'ouvertes, et combien d'« À confirmer »
  // annoncent ouvrir : le compte le dit (S487, CA8).
  const auMoment = useMemo(() => ouvertesAuMoment(resultats, criteres), [resultats, criteres])
  // Dans un département, les mots tapés qui vident la liste à eux seuls (S481).
  const reponseAilleurs = useMemo(() => rienTrouve && departement !== undefined && rechercher(cherchees, partoutEnFrance).length > 0, [rienTrouve, departement, cherchees, partoutEnFrance])
  const videParTexte = useMemo(
    () => resultats.length === 0 && criteres.departement !== undefined && videParLeTexte(cherchees, criteres),
    [resultats, cherchees, criteres],
  )
  const videSansCarnet = useMemo(
    () => resultats.length === 0 && criteres.exclure !== undefined && videAussiSans(cherchees, criteres, 'exclure'),
    [resultats, cherchees, criteres],
  )
  // Ce que la case OSM décochée, et elle seule, retire du carnet affiché
  // (S385, revue adverse : compter les fiches OSM du carnet comptait aussi
  // celles qu'un département ou un nom tapé écarte) : la différence des deux
  // recherches, comme videAussiSans (S315).
  const nbCarnetCacheParOsm = useMemo(
    () =>
      criteres.carnet !== undefined && !avecOsm && !lienVersOsm && osm.etat === 'pret' && resultats.length > 0
        ? rechercher(toutes, criteres).length - resultats.length
        : 0,
    [criteres, avecOsm, lienVersOsm, osm.etat, resultats.length, toutes],
  )
  const videSansCarnetSeul = useMemo(
    () => resultats.length === 0 && criteres.carnet !== undefined && videAussiSans(cherchees, criteres, 'carnet'),
    [resultats, cherchees, criteres],
  )

  // Pour la tournée (S27) et le texte à partager (S482). Pas
  // de tournée sans toutes les fiches : les favoris de la suite en seraient
  // absents, sans le dire (S294, revue adverse).
  const fichesFavorites = useMemo(
    () => (suite.etat === 'pret' ? fichesEnActivite(toutes).filter((b) => ensembleFavoris.has(b.n)) : []),
    [toutes, ensembleFavoris, suite.etat],
  )
  const partout = rechercherPartout({ texte, ...(departement === undefined ? {} : { departement }), ...(carnet === undefined ? {} : { carnet }) })
  // Ajusté au rendu (motif React « état dérivé »), une fois par commune
  // choisie : la liste vide ne se peint pas (S783).
  if (aElargir !== undefined && suite.etat !== 'attente' && osm.etat !== 'attente') {
    setAElargir(undefined)
    const ici = origine.type === 'commune' && origine.cle === aElargir
    // Sans la suite des fiches, « la plus proche » serait fausse.
    if (ici && depart !== undefined && suite.etat === 'pret' && resultats.length === 0 && !partout) {
      const p = plusProche(cherchees, depart, criteres)
      const r = p === undefined ? undefined : rayonPourInclure(p.distanceKm)
      if (r !== undefined && r > rayonKm) {
        setRayonKm(r)
        annoncerAvecLesCriteres(t('Distance élargie à {n} km : rien ne correspond à moins de {avant} km.', { n: r, avant: rayonKm }))
      }
    }
  }
  // Un département venu d'un lien (S466) dont les fiches arrivent encore :
  // ni compte partiel, ni écran « Par où commencer ? » le temps qu'elles viennent.
  // « Par où commencer ? » seul (S488) : la même règle que `rechercher`, qui
  // ne rend alors rien (§4).
  /** Le département montré par le menu de l'accueil, pas encore ouvert. */
  const [departementAVoir, setDepartementAVoir] = useState('')
  // L'écran change d'un coup (liste ou accueil) : si le bouton touché a
  // disparu avec l'ancien, le focus tombait en haut de la page. Il va au
  // bloc du départ, ou au compte, qui dit la nouvelle liste (WCAG 2.4.3).
  /** Le carnet replié de l'accueil : gardé ouvert quand on revient d'une de ses fiches (S495). */
  const [carnetDeplie, setCarnetDeplie] = useState(false)
  const accueilVu = useRef(accueil)
  useEffect(() => {
    if (accueilVu.current === accueil) return
    accueilVu.current = accueil
    if (document.activeElement !== null && document.activeElement !== document.body) return
    if (accueil) document.querySelector<HTMLElement>('[data-testid="depart"]')?.focus()
    else compte.current?.focus({ preventScroll: true })
  }, [accueil])
  // L'accueil prend la place de l'écran montré (« Tout effacer » depuis le
  // carnet) : l'entrée de cet écran part, et le départ choisi ouvre la liste.
  useEffect(() => {
    // `popstate`, plus haut, pose l'écran.
    // Avec une fiche ouverte, `selectionSortie` recule déjà : deux reculs quittaient l'application.
    const etat: unknown = window.history.state
    // Le défilement de la liste d'avant ne vaut plus rien : l'accueil se lit d'en haut.
    if (accueil) defilements.current.liste = 0
    if (accueil && ecranDeLEtat(etat) !== undefined && ficheDeLEtat(etat) === undefined) window.history.back()
  }, [accueil])
  // Avec sa raison, et aussi hors du mode « seulement » : un favori hors du
  // rayon passait pour disparu (S301, issue #53).
  // Une brasserie OSM, couche décochée, est cherchée dans `toutes` et dite
  // comme telle (revue adverse S301).
  const caches = useMemo(() => {
    const horsCouche = avecOsm ? new Set<string>() : new Set(osm.brasseries.map((b) => b.n))
    return favorisASignaler(favorisCaches(toutes, favoris, criteres, horsCouche), favorisSeulement).map(
      (c) => `${c.nom} (${c.raisons.map(libelleRaison).join(' ; ')})`,
    )
  }, [toutes, avecOsm, osm.brasseries, favoris, criteres, favorisSeulement])
  const fermes = useMemo(() => favorisFermes(cherchees, favoris), [cherchees, favoris])
  // Un favori dont le nom n'est plus dans les données (renommée, retirée) :
  // dit et retirable, plutôt que compté en silence (revue code S9).
  // Pas avant la couche OSM ni la suite des fiches (S294) : un favori qui en
  // vient passerait pour disparu.
  const nomsConnus = useMemo(() => new Set(toutes.map((b) => b.n)), [toutes])
  // Le carnet compte ce qu'on peut voir : une visite d'une brasserie OSM,
  // couche décochée, ne gonfle pas le nombre (revue adverse S35).
  const nomsCherches = useMemo(() => new Set(cherchees.map((b) => b.n)), [cherchees])
  // Un point OpenStreetMap devenu une fiche a changé de nom (S553) : ce que
  // la personne avait gardé, et le lien qu'on lui a envoyé, suivent.
  const actuels = useMemo(
    () => (osm.etat === 'pret' ? new Map(Object.entries(osm.devenus)) : undefined),
    [osm],
  )
  // Pendant le rendu plutôt qu'après : l'écran ne montre jamais l'ancien nom
  // comme disparu. Une seconde passe ne change rien (plus aucun ancien nom,
  // donc les mêmes listes), donc le rendu se stabilise.
  if (actuels !== undefined && actuels.size > 0) {
    const f = favorisSuivis(favoris, actuels)
    const v = visitesSuivies(visites, actuels)
    const n = notesSuivies(notes, actuels)
    if (f !== favoris) setFavoris(f)
    if (v !== visites) setVisites(v)
    if (n !== notes) setNotes(n)
    const e = etapesCochees === undefined ? undefined : favorisSuivis(etapesCochees, actuels)
    if (e !== etapesCochees) setEtapesCochees(e)
    const ouverte = selection === null ? undefined : actuels.get(selection)
    if (ouverte !== undefined) setSelection(ouverte)
    const liee = ficheOuverte === undefined ? undefined : actuels.get(ficheOuverte)
    if (liee !== undefined) {
      setFicheOuverte(liee)
      if (texte === ficheOuverte) setTexte(liee)
    }
  }
  const orphelins = osm.etat === 'pret' && suite.etat === 'pret' ? favoris.filter((f) => !nomsConnus.has(f)) : []
  const nbFavorisConnus = favoris.length - orphelins.length
  // Les visites et notes d'une fiche renommée ou retirée : dites, et
  // retirables, comme les favoris (A16 : gardées, invisibles, sans remède).
  // Ce que la case compte, et ce qui dit le carnet vide : les brasseries
  // qu'on peut voir, pas les orphelines (revue de Bernard, S350).
  const nbCarnet = [...ensembleCarnet].filter((n) => nomsCherches.has(n)).length
  // Ce que la couche OSM décochée cache du carnet (S357) : un carnet qu'elle
  // seule cache n'est pas vide.
  const nbCarnetSansOsm = useMemo(() => {
    if (avecOsm) return 0
    const nomsOsm = new Set(osm.brasseries.map((b) => b.n))
    return [...ensembleCarnet].filter((n) => nomsOsm.has(n) && !nomsCherches.has(n)).length
  }, [avecOsm, osm.brasseries, ensembleCarnet, nomsCherches])
  const carnetOrphelins =
    osm.etat === 'pret' && suite.etat === 'pret'
      ? [...ensembleCarnet].filter((n) => !nomsConnus.has(n))
      : []
  // « Ou parcourir un département » (S27 ; idée vue sur biere-tourisme.fr) :
  // découvrir une région sans donner sa position. Dans « Plus de filtres »,
  // ou dans « Par où commencer ? » tant qu'aucun départ n'est choisi (S488).
  /** Choisir un moment juge à l'heure qu'il est, d'où qu'on le choisisse. */
  const choisirMoment = (q: Quand) => {
    setInstantJuge(minute)
    setQuand(q)
  }
  const choixDepartement = (valeur: string, choisir: (code: string) => void, nombres: ReadonlyMap<string, number>) => (
    <label className="champ">
      <span>{t('Ou parcourir un département')}</span>
      <select
        value={valeur}
        onChange={(e) => {
          choisir(e.target.value)
        }}
        data-testid="departement"
      >
        <option value="">{sansDep ? t('Choisir un département…') : t('Non : autour du point de départ')}</option>
        {[...parDepartement.keys()]
          .sort((a, b) => a.localeCompare(b))
          .map((code) => (
            <option key={code} value={code}>
              {libelleDepartement(code)} ({nombres.get(code) ?? 0})
            </option>
          ))}
      </select>
    </label>
  )
  const suiteAbsente = suite.etat === 'echec' && (
    <div className="champ-aide" role="status" data-testid="suite-absente">
      <p>
        {t('Les fiches vérifiées hors d’Auvergne-Rhône-Alpes n’ont pas pu se charger (connexion ?) : seules celles de la région sont là.')}
      </p>
      <div className="depart-actions">
        <button
          type="button"
          onClick={() => {
            void rechargerLaPage()
          }}
        >
          {t('Recharger la page')}
        </button>
      </div>
    </div>
  )
  // L'historique du navigateur et le lecteur d'écran nomment la page par son titre (S563).
  useEffect(() => {
    const base = t('Mousse de Poche — brasseries artisanales')
    const nom = !telephone || accueil || ecran === 'liste' ? undefined : ecran === 'carte' ? t('Carte') : t('Mon carnet')
    // Une fiche vue depuis le carnet est seule à l'écran : c'est elle que l'on lit (#525).
    const montre = nomEnVue ?? nom
    document.title = montre === undefined ? base : `${montre} · Mousse de Poche`
  }, [telephone, accueil, ecran, nomEnVue, langue])
  const etatFiltres: EtatFiltres = {
    categories,
    favorisSeulement,
    sansOsm: osm.etat === 'pret' && !avecOsm,
    pasVisitees,
    carnetSeulement,
    ...(quand === 'tout' ? {} : { quand }),
    ...(departement === undefined ? {} : { departement }),
    ...(type === undefined ? {} : { type }),
  }

  // Sans stockage, seul « Mon carnet » disait que rien n'est gardé (S809).
  const nonGarde = () => (stockage.disponible ? '' : ` ${t('Elle sera oubliée en fermant la page.')}`)
  const basculerUnFavori = (nom: string) => {
    const retrait = favoris.includes(nom)
    setFavoris((avant) => basculerFavori(avant, nom))
    if (!retrait) stockage.proteger()
    setAnnonce(retrait ? t('« {nom} » retirée de vos favoris.', { nom }) : t('« {nom} » ajoutée à vos favoris.', { nom }) + nonGarde(), signatureCriteres)
    // Retirée en mode « seulement mes favoris », la ligne disparaît avec le
    // focus dedans : sa voisine sert de repli, la suivante d'abord.
    if (retrait && favorisSeulement && !enVue && nom !== ficheDuLienPartage?.n) {
      // Dans l'ordre de toutes les lignes, groupes confondus : avec un moment
      // (S487), une ligne seule dans son groupe n'a pas de sœur, et le focus
      // tombait sur le compte (relecture adverse).
      const lignes = [...document.querySelectorAll<HTMLButtonElement>('[data-testid="liste"] li > .ligne')]
      const i = lignes.findIndex((l) => l.parentElement?.classList.contains('ouverte') === true)
      focusApresGeste(i < 0 ? undefined : (lignes[i + 1] ?? lignes[i - 1]))
    }
  }

  /** Les filtres gardés, à leur valeur de départ : une seule liste pour « Tout afficher » et « Tout effacer » (S776). */
  const remettreLesFiltres = useCallback(() => {
    const d = PREFERENCES_DEFAUT
    setCategories(d.categories)
    setType(d.type)
    setFavorisSeulement(d.favorisSeulement)
    // Sinon la vue « Mes favoris » réécrivait sa valeur de départ par-dessus l'effacement (A13).
    setFavorisParRaccourci(false)
    setAvecOsm(d.avecOsm)
    setPasVisitees(d.pasVisitees)
    setCarnetSeulement(d.carnetSeulement)
  }, [])
  /**
   * Les réglages par défaut, sans réécrire le stockage (vide). Sert à
   * l'effacement ici et à celui fait dans un autre onglet : sans cela,
   * l'autre onglet réécrivait ses réglages et défaisait l'effacement (revue
   * adverse S24).
   */
  // La visite qu'on vient de retirer, à remettre à son jour. Ici et non dans la
  // fiche : « Tout effacer » l'efface aussi (Léa, S646).
  const [visiteRetiree, setVisiteRetiree] = useState<Visite>()
  const remettreAZero = useCallback(() => {
    setVisiteRetiree(undefined)
    ecritureReprise()
    const d = PREFERENCES_DEFAUT
    dejaGarde.current = JSON.stringify(versStockage(d))
    tenirPourPartage(d)
    remettreLesFiltres()
    // Gardés nulle part, mais « tout » les comprend, comme « Tout afficher » (Marie, S802).
    setDepartement(undefined)
    setQuand('tout')
    setRayonKm(d.rayonKm)
    setOrigine(origineDesPreferences(d.depart, COMMUNES))
    setAutourEnAttente(false)
    setFavoris(d.favoris)
    setVisites(d.visites)
    setNotes(d.notes)
    setEtapesCochees(d.etapes)
    setTheme(d.theme)
    setVueDuCarnet(null)
  }, [remettreLesFiltres, tenirPourPartage, ecritureReprise])
  useEffect(() => {
    remettreAZeroRef.current = remettreAZero
  }, [remettreAZero])

  const toutEffacer = () => {
    // L'un après l'autre : si seuls les caches résistent, la phrase dit ce
    // qui a été effacé, au lieu de « rien n'a changé » (A12).
    stockage
      .effacer()
      .then(() => {
        oublierLangue()
        flushSync(remettreAZero)
        annoncerEffacement()
        // Déjà sans départ, l'écran ne change pas : l'effet d'`accueil` ne
        // rendait pas le focus, tombé sur `body` avec le bouton touché (S563).
        if (accueil) document.querySelector<HTMLElement>('[data-testid="depart"]')?.focus()
        return oublierLesLieux().then(
          () => {
            setAnnonce(t('Favoris, visites, notes, réglages et fond de carte gardé effacés de cet appareil.'))
          },
          () => {
            setAnnonce(t('Favoris, visites, notes et réglages effacés de cet appareil ; ce qui montre la région consultée (fond de carte, communes) n’a pas pu l’être en entier : recommencez l’effacement.'))
          },
        )
      })
      .catch(() => {
        setAnnonce(t('L’effacement a échoué : rien n’a changé. Réessayez.'))
      })
  }

  const basculerUneVisite = (nom: string, date = dateDuJour(new Date())) => {
    setVisiteRetiree(visites.find((v) => v.nom === nom))
    const retrait = visites.some((v) => v.nom === nom)
    setVisites((avant) => basculerVisite(avant, nom, date))
    if (!retrait) stockage.proteger()
    setAnnonce(retrait ? t('« {nom} » retirée de vos visites.', { nom }) : t('« {nom} » marquée comme visitée.', { nom }) + nonGarde(), signatureCriteres)
  }

  const retirerOrphelins = () => {
    setFavoris((avant) => avant.filter((f) => nomsConnus.has(f)))
  }
  /** Écrit sans attendre l'effet : l'écran doit savoir si c'est gardé avant de le dire (S790, #605). */
  const poserCarnet = (p: Preferences) => {
    // L'effet ne l'écrit pas une seconde fois : raté, l'échec se dirait deux fois (S801).
    dejaGarde.current = JSON.stringify(p)
    setFavoris(p.favoris)
    setVisites(p.visites)
    setNotes(p.notes)
    return stockage.garder(p).then((ecrit) => {
      if (ecrit) ecritureReprise()
      return ecrit
    })
  }

  const basculer = (cat: Categorie) => {
    setCategories((avant) =>
      avant.includes(cat) ? avant.filter((c) => c !== cat) : [...avant, cat],
    )
  }

  // La carte choisit toujours (pas de bascule) : re-toucher un marqueur
  // laisse sa fiche ouverte. C'est la liste qui referme. La mise à l'écran
  // de la fiche est faite par la liste elle-même.
  // Le focus suit sur la ligne ouverte : sinon le choix fait à la carte ne
  // s'entendait pas, la fiche s'ouvrant loin dans l'ordre de lecture (revue
  // Inès S18). Un compteur, pour qu'un même marqueur re-touché refocalise.
  const [focaliser, setFocaliser] = useState(0)
  const choisirDepuisLaCarte = (nom: string) => {
    // Sur téléphone, la fiche est dans l'écran de la liste (S495).
    versLaFiche(nom)
    setSelection(nom)
    setFocaliser((n) => n + 1)
  }
  // « Y aller » depuis l'aperçu de la carte (S461, #469) : la fiche s'ouvre
  // sur sa partie « Y aller ». Un compteur, comme `focaliser`.
  const [versYAller, setVersYAller] = useState(0)
  const yAllerDepuisLaCarte = (nom: string) => {
    versLaFiche(nom)
    setSelection(nom)
    setVersYAller((n) => n + 1)
  }

  /** Lève tous les filtres, sans toucher au carnet, au départ ni à la distance (S393). */
  const leverLesFiltres = () => {
    remettreLesFiltres()
    setDepartement(undefined)
    setQuand('tout')
  }
  // L'écran « Mon carnet » (S495) : tout ce qui est gardé, couche OSM
  // comprise, une fois toutes les fiches arrivées.
  // Sans départ choisi, ni distance ni ordre de proximité (S562, même règle que S488).
  const entreesCarnet = useMemo(() => entreesDuCarnet(favoris, visites, notes, toutes, depart), [favoris, visites, notes, toutes, depart])
  const viser = (id: string) => {
    const titre = document.getElementById(id)
    titre?.parentElement?.scrollIntoView({ block: 'start' })
    titre?.focus({ preventScroll: true })
  }
  /** Mène à la carte ou à la liste : le focus suit, pour le clavier et le lecteur d'écran. */
  const allerA = (id: string) => {
    // Sur téléphone, la cible est peut-être sur un autre écran (S495) ; déjà
    // sur le bon, le geste reste celui d'avant : défiler et focaliser.
    const vers: Ecran = id === 'titre-carte' ? 'carte' : id === 'titre-carnet' ? 'carnet' : 'liste'
    if (telephone && ecran !== vers) {
      montrer(vers)
      return
    }
    viser(id)
  }

  /**
   * « Voir la fiche » depuis le carnet : elle seule dans la liste, à toute
   * distance, filtres intacts. Son entrée d'historique se pose sur celle du
   * carnet : la refermer, « retour » et « Revenir au carnet » sont un même
   * geste, reculer.
   */
  const voirDepuisLeCarnet = (nom: string) => {
    if (vueDuCarnet !== null) {
      // Sur ordinateur, le carnet reste sous la vue : une fiche après l'autre, une seule entrée.
      window.history.replaceState(etatDeVue(nom, vueDuCarnet.entrees), '')
      setVueDuCarnet({ ...vueDuCarnet, nom })
    } else {
      window.history.scrollRestoration = 'manual'
      // Depuis l'accueil ou sur ordinateur, le carnet n'a pas d'entrée à lui.
      const entrees = telephone && !accueil ? 2 : 1
      window.history.pushState(etatDeVue(nom, entrees), '')
      setVueDuCarnet({ nom, entrees })
    }
    if (telephone) {
      defilements.current.carnet = window.scrollY
      setEcran('liste')
    }
    setSelection(nom)
    setFocaliser((n) => n + 1)
  }
  /** Où mener la personne une fois la vue quittée ; le carnet, sauf demande. */
  const apresLaVue = useRef<Ecran>('carnet')
  const recule = useRef(false)
  // « Voir toute la liste » rend la liste sous le doigt : le second toucher
  // d'un double toucher ouvrait la ligne apparue là (#525). 500 ms, seuil de
  // présentation au jugé (§2) : plus long qu'un double toucher (300 ms).
  const listeRendueA = useRef(-Infinity)
  const quitterLaVue = (vers: Ecran) => {
    // Deux touchers avant que le navigateur ait reculé : un seul recul.
    if (recule.current) return
    recule.current = true
    apresLaVue.current = vers
    window.history.go(vers === 'liste' && vueDuCarnet !== null ? -vueDuCarnet.entrees : -1)
  }
  const surRetourDeLaVue = () => {
    recule.current = false
    const entree = vueDeLEtat(window.history.state)
    if (vueDuCarnet === null) {
      // « Avance » revient sur la fiche du carnet : la vue avec (S726).
      if (entree === undefined) return
      setVueDuCarnet(entree)
      setSelection(entree.nom)
      setFocaliser((n) => n + 1)
      return
    }
    const vers = apresLaVue.current
    apresLaVue.current = 'carnet'
    const { nom } = vueDuCarnet
    const defilement = defilements.current.liste
    // Rendue tout de suite : ce qui suit compte sur la hauteur de la liste
    // (revue adverse : à 900 px, le carnet finissait 5 000 px plus bas).
    flushSync(() => {
      setVueDuCarnet(null)
      // Avec un lien `#fiche=…` dans l'adresse, l'écoute d'au-dessus ne referme pas la fiche.
      setSelection(ficheDeLEtat(window.history.state) ?? null)
    })
    if (vers === 'carte') {
      montrer('carte')
      defilements.current.liste = defilement
      // Sur la carte, la fiche reste choisie si les filtres la montrent.
      if (!resultatsDesFiltres.some((r) => r.brasserie.n === nom)) return
      window.history.replaceState(etatDEcran('carte', nom), '')
      setSelection(nom)
    } else if (vers === 'liste') {
      listeRendueA.current = performance.now()
      document.getElementById('titre-liste')?.focus({ preventScroll: true })
      if (!telephone) return
      window.scrollTo(0, defilement)
      // L'arrivée animée de la fiche, si elle dure encore, ajoute un pas (18 à
      // 33 px mesurés) : reposé à l'image suivante.
      requestAnimationFrame(() => {
        window.scrollTo(0, defilement)
      })
    } else if (vueDuCarnet.entrees === 1 || (telephone && ecranDeLEtat(window.history.state) !== 'carnet')) {
      // Après « Carte » puis « avance », l'entrée d'en dessous n'est plus le carnet (revue adverse S726).
      // La fenêtre a pu passer sous 900 px entre-temps : le carnet est alors un écran.
      if (telephone && !sansDepartNiRecherche(criteres)) montrer('carnet')
      else {
        viser('titre-carnet')
        // Une arrivée animée (par « avance », encore) emportait le titre
        // jusqu'à 372 px plus loin (mesuré le 29/12) ; visé à nouveau.
        requestAnimationFrame(() => { viser('titre-carnet') })
      }
    }
  }
  // Après les deux `popstate` d'au-dessus, qui posent la fiche et l'écran de l'entrée.
  const surRetour = useRef(surRetourDeLaVue)
  useEffect(() => {
    surRetour.current = surRetourDeLaVue
  })
  useEffect(() => {
    const suivre = () => {
      surRetour.current()
    }
    window.addEventListener('popstate', suivre)
    return () => {
      window.removeEventListener('popstate', suivre)
    }
  }, [])


  // Les trois cases sur les favoris et le carnet : dans « Plus de filtres »,
  // ou repliées avec le carnet sur l'accueil (S488).
  const mesFavoris = (
    <MesFavoris
      surAccueil={accueil}
      nbFavoris={nbFavorisConnus}
      seulement={favorisSeulement}
      onSeulement={(v) => {
        setFavorisParRaccourci(false)
        setFavorisSeulement(v)
      }}
      nbVisites={visites.filter((v) => nomsCherches.has(v.nom)).length}
      pasVisitees={pasVisitees}
      onPasVisitees={setPasVisitees}
      nbCarnet={nbCarnet}
      carnetSeulement={carnetSeulement}
      onCarnetSeulement={setCarnetSeulement}
      onCarnet={telephone || accueil ? undefined : () => { allerA('titre-carnet') }}
    />
  )
  // Un écran de la barre du bas, une partie de la page d'ordinateur, ou le
  // repli de l'accueil : qui n'avait jamais choisi de départ y retrouve ce
  // qu'il a gardé, et un téléphone neuf y ouvre une sauvegarde (revue adverse S488).
  const monCarnet = (
    <LimiteDeChargement
      secours={
        <p role="alert" data-testid="carnet-absent">
          {t('Votre carnet n’a pas pu se charger (connexion, ou nouvelle version publiée) : rechargez la page.')}
        </p>
      }
    >
      <Suspense
        fallback={
          // Le titre tout de suite : « Carnet » touché avant l'arrivée du fichier y trouve son focus.
          <section className="carnet">
            <h2 id="titre-carnet" tabIndex={-1} ref={titreCarnet}>{t('Mon carnet')}</h2>
            <p className="champ-aide">{t('Votre carnet arrive avec les fiches…')}</p>
          </section>
        }
      >
        <EcranCarnet
          carnet={{
            entrees: entreesCarnet,
            moment,
            depart: sansDep ? undefined : libelleOrigine(origine),
            precision: origine.type === 'position' ? precision : null,
            // Un chargement en échec n'attend plus rien : sinon « Votre carnet arrive… » restait pour toujours.
            pret: suite.etat !== 'attente' && osm.etat !== 'attente',
            titre: titreCarnet,
            onListe: telephone && !accueil ? () => { montrer('liste') } : undefined,
            onVoir: voirDepuisLeCarnet,
          }}
          garde={{
            orphelins,
            onRetirerOrphelins: retirerOrphelins,
            carnetOrphelins,
            onRetirerCarnetOrphelins: () =>
              poserCarnet({ ...garde, visites: visites.filter((v) => nomsConnus.has(v.nom)), notes: notes.filter((n) => nomsConnus.has(n.nom)) }),
            stockageDisponible: stockage.disponible,
            versionFuture: stockage.versionFuture,
            montre: accueil ? carnetDeplie : !cache('carnet'),
            onEffacer: toutEffacer,
            // Calculée dans le carnet, chargé à part : le premier écran n'en porte rien (S794).
            choix: { depart, cochees: etapesCochees, onChoisir: setEtapesCochees },
            fichesFavorites,
          }}
          sauvegarde={{
            actuelles: garde,
            actuels,
            onReprendre: (p) => {
              if (aDesDonneesPersonnelles(p)) stockage.proteger()
              return poserCarnet(p)
            },
          }}
        />
      </Suspense>
    </LimiteDeChargement>
  )

  return (
    // `data-suite` : l'état de la suite des fiches (S294), lu par les tests
    // qui doivent la savoir arrivée avant de lire la liste.
    <div className="page" data-suite={suite.etat} data-ecran={telephone && !accueil ? ecran : undefined}>
      {/* S391 (#338, audit du 02/12) : 24 arrêts de tabulation séparaient le
          haut de la page de la première brasserie. Premier élément
          focalisable, peint au focus seulement. */}
      {!accueil && (
      <a
        className="evitement evitement-haut"
        href="#titre-liste"
        onClick={(e) => {
          e.preventDefault()
          allerA('titre-liste')
        }}
      >
        {t('Aller à la liste des brasseries')}
      </a>
      )}
      <header className={accueil ? 'entete entete-accueil' : 'entete'}>
        <div className="marque">
          {/* Le logo en ligne, pour que sa mousse monte une fois à l'ouverture
              (S33). Décoratif : le titre dit déjà le nom. Mêmes tracés que
              `public/icon.svg`, tenus par `tests/unit/jumeaux.test.ts`. */}
          <svg className="logo" viewBox="0 0 512 512" width={48} height={48} aria-hidden="true" focusable="false">
            <rect width="512" height="512" rx="96" fill="#fdf3e3" />
            <path d="M345 225h30a45 45 0 0 1 45 45v55a45 45 0 0 1-45 45h-30" fill="none" stroke="#9c4a17" strokeWidth="34" />
            <path d="M130 190h215v200a40 40 0 0 1-40 40H170a40 40 0 0 1-40-40z" fill="#9c4a17" />
            <path d="M190 250v120M238 250v120M286 250v120" stroke="#fdf3e3" strokeWidth="18" strokeLinecap="round" />
            <path className="mousse" d="M125 215a48 48 0 0 1 5-93 62 62 0 0 1 108-28 58 58 0 0 1 97 32 46 46 0 0 1 12 89z" fill="#fdf3e3" stroke="#9c4a17" strokeWidth="18" strokeLinejoin="round" />
          </svg>
          <h1>Mousse de Poche</h1>
        </div>
        <p className="sous-titre">{t('Les brasseries artisanales autour de vous, et ce qu’on peut y faire.')}</p>
        {/* Le nom de l'autre langue, dans cette langue (S777, #466). */}
        <button
          type="button"
          className="bouton-langue"
          lang={langue === 'fr' ? 'en' : 'fr'}
          onClick={() => {
            void demanderLangue(langue === 'fr' ? 'en' : 'fr')
          }}
          data-testid="changer-langue"
        >
          <span className="langue-longue">{langue === 'fr' ? 'English' : 'Français'}</span>
          <span className="langue-courte" aria-hidden="true">{langue === 'fr' ? 'EN' : 'FR'}</span>
        </button>
        <button
          type="button"
          className="bouton-aide"
          aria-haspopup="dialog"
          onClick={() => {
            ouvrirAide()
          }}
          data-testid="ouvrir-aide"
        >
          {t('Aide')}
        </button>
        <Installer />
        {anglaisAbsent && <AnglaisAbsent className="champ-aide langue-absente" />}
      </header>

      <MiseAJour />
      <div role="status">
        {alerteEcriture !== '' && (
          <div className="bandeau-mise-a-jour alerte-ecriture" data-testid="alerte-ecriture">
            <span>{alerteEcriture}</span>
            <button type="button" onClick={() => { setAlerteEcriture('') }}>{t('Fermer')}</button>
          </div>
        )}
      </div>
      {!enLigne && (
        <p className="bandeau-hors-ligne" role="status" data-testid="hors-ligne">
          {t('Hors connexion : toutes les fiches restent consultables. La carte n’affiche que les zones déjà vues.')}
        </p>
      )}

      {/* Les trois écrans du téléphone (S495). Des boutons dans une
          navigation, pas des onglets ARIA : `aria-current` dit lequel est
          montré. */}
      {telephone && !accueil && (
        <nav className="barre-ecrans" ref={barreEcrans} aria-label={t('Écrans')} data-testid="barre-ecrans">
          {(
            [
              ['liste', 'liste', t('Liste')],
              ['carte', 'carte', t('Carte')],
              ['carnet', 'carnet', t('Mon carnet')],
            ] as const
          ).map(([e, icone, libelle]) => (
            <button
              key={e}
              type="button"
              aria-current={ecran === e ? 'page' : undefined}
              onClick={() => {
                if (enVue) quitterLaVue(e)
                else montrer(e)
              }}
              data-testid={`ecran-${e}`}
            >
              <Icone nom={icone} />
              {libelle}
            </button>
          ))}
        </nav>
      )}
      {/* Sur ordinateur, trois zones côte à côte (S565, #346). La vue d'une
          fiche du carnet n'a pas de filtres : deux suffisent. */}
      <main className={accueil ? 'accueil' : enVue ? undefined : 'zones'}>
      {enVue && !cache('liste') && (
        <div className="retour-carnet depart-actions">
          <button type="button" onClick={() => { quitterLaVue('carnet') }} data-testid="revenir-carnet">
            {t('Revenir au carnet')}
          </button>
        </div>
      )}
      <section className={accueil ? 'filtres filtres-accueil' : 'filtres'} aria-labelledby="titre-filtres" hidden={cache('liste') || enVue} onChange={listeApresFiltre} onClick={listeApresFiltre}>
        {/* Titres pour naviguer au lecteur d'écran, invisibles à l'œil : la
            page n'en avait qu'un, le h1 (revue Inès S18). */}
        <h2 id="titre-filtres" className="lecteur-seul">
          {t('Rechercher et filtrer')}
        </h2>
        <PointDeDepart
          origine={origine}
          onChange={(o, parGeste) => {
            // La ville tapée dans la recherche vient d'être prise pour
            // départ : la garder dans la recherche laissait la liste vide
            // (« Vannes ») ou réduite à une ligne (revue adverse S437).
            if (suggestion !== undefined && !sansDepart(o) && texte.trim() === suggestion.texte) setTexte('')
            if (parGeste && !sansDepart(o)) partirDeLa(o)
            else choisirOrigine(o)
          }}
          // Celui qui filtre, pas le choix brut : la couche décochée, il ne filtre
          // plus (#585). Brut le temps qu'un département lié arrive (S466), par la
          // couche aussi : arrivé pendant une localisation, il passait pour un
          // geste plus récent, et la position ne le levait plus (code review).
          departement={departementChoisi === departementLie && (suite.etat === 'attente' || osm.etat === 'attente') ? departementChoisi : departement}
          relocaliser={ini.depart.type === 'autour'}
          demander={raccourci === 'autour'}
          onPrecision={setPrecision}
          champ={(boutonAutour) => (
        <div className="recherche-et-proposition">
        <ChampOuQuoi
          key={langue}
          texte={texte}
          onTexte={setTexte}
          champ={recherche}
          depuis={origine.point}
          depuisPosition={origine.type === 'position'}
          sansDepart={sansDep}
          brasseries={brasseriesDuTexte}
          pret={suite.etat !== 'attente' && osm.etat !== 'attente'}
          villeConnue={villeConnue}
          departements={codesDepartements}
          departementChoisi={departement}
          onValider={setTexteValide}
          demande={suggestion?.n}
          bouton={boutonAutour}
          onCommune={(c) => {
            // Le champ se vide, le départ change, le focus va à « Changer »,
            // comme par l'ancien champ de la commune : le clavier se range.
            flushSync(() => {
              setTexte('')
              partirDeLa(origineDeCommuneFrance(c))
            })
            document.querySelector<HTMLElement>('[data-testid="changer-depart"]')?.focus({ preventScroll: true })
          }}
          onDepartement={(code) => {
            allerAuDepartement(code, type)
          }}
          onBrasserie={(nom) => {
            // Son nom dans le champ la montre à toute distance ; sa fiche s'ouvre.
            setTexte(nom)
            setSelection(nom)
            setFocaliser((n) => n + 1)
          }}
          apres={(montre) => (
        <>
        {/* « Lyon » tapé ici gardait Brignais comme départ, un nom que la
            personne ne connaît pas (S295, Marie). Si le texte commence le
            nom d'une commune, on propose d'en partir (S437) ; le choix exact
            se fait dans la liste des communes. */}
        {/* La région existe avant la proposition : elle arrive après la
            lecture du fichier, donc après « Aucune brasserie ne
            correspond », et un lecteur d'écran ne l'apprenait pas (revue
            adverse S437). */}
        <div role="status" className="proposition-depart">
          {annonceAuChamp && (
            <p key={annonce.n} className="champ-aide" ref={annonceDuChamp} tabIndex={-1} data-testid="annonce">
              {annonce.texte}
            </p>
          )}
          {/* S462 (#478) : « Ardèche » ou « 56 » ne donnaient que « Aucune
              brasserie ne correspond », le filtre étant replié plus bas. */}
          {departementCherche !== undefined && !(montre.has('departement') && typeDuDepartement === undefined) && (
            <div className="champ-aide" data-testid="departement-tape">
              <div className="depart-actions">
                {/* Un seul bouton plein : quand le texte est aussi une commune
                    (« Paris », « Vienne »), « Partir de… » le garde. */}
                <button
                  type="button"
                  className={exacte === undefined ? 'bouton-principal' : undefined}
                  onClick={() => {
                    allerAuDepartement(departementCherche, typeDuLieu === undefined ? type : typeDuDepartement?.type)
                  }}
                  data-testid="voir-departement"
                >
                  {typeDuDepartement !== undefined && `${t(typeDuDepartement.libelle)} · `}
                  {t('Voir le département {dep}', { dep: libelleDepartement(departementCherche) })}
                </button>
              </div>
            </div>
          )}
          {region !== undefined && (region.styleTape || !montre.has('departement')) && (
            <div className="champ-aide" data-testid="region-tapee">
              <p>
                {region.style !== undefined && `${t(TYPES_BIERE.find((ty) => ty.type === region.style)?.libelle ?? '')} · `}
                {t('Voir un département de cette région :')}
              </p>
              <div className="depart-actions">
                {region.codes.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      allerAuDepartement(code, region.styleTape ? region.style : type)
                    }}
                  >
                    {libelleDepartement(code)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {typePropose !== undefined && (
            <div className="champ-aide" data-testid="type-tape">
              <div className="depart-actions">
                <button
                  type="button"
                  onClick={() => {
                    setType(typePropose.type)
                    setTexte('')
                    focusApresGeste(recherche.current)
                  }}
                >
                  {t('Filtrer par type : {type}', { type: t(typePropose.libelle) })}
                </button>
              </div>
            </div>
          )}
          {communesProposees.length > 0 && proche === undefined && (
            <div className="champ-aide" data-testid="communes-proposees">
              <div className="depart-actions">
                {communesProposees.map(({ commune, style }) => {
                  const o = origineDeCommuneFrance(commune)
                  return (
                    <button
                      key={o.cle}
                      type="button"
                      className={communesProposees.length === 1 && departementCherche === undefined ? 'bouton-principal' : undefined}
                      onClick={() => {
                        setTexte('')
                        partirDeLa(o)
                        if (typeDuLieu !== undefined) setType(style?.type)
                        focusApresGeste(recherche.current)
                      }}
                    >
                      {style !== undefined && `${t(style.libelle)} · `}
                      {libellePartirDe(o)}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          {proche !== undefined && (
            <div className="champ-aide">
              <div className="depart-actions">
                <button
                  type="button"
                  className="bouton-principal"
                  onClick={() => {
                    setTexte(proche)
                    focusApresGeste(recherche.current)
                  }}
                  data-testid="texte-proche"
                >
                  {t('Chercher « {texte} »', { texte: proche })}
                </button>
              </div>
            </div>
          )}
          {departementRetape !== undefined && (
            <div className="champ-aide" data-testid="departement-retape">
              <p>{t('Vous voyez déjà le département {dep}.', { dep: libelleDepartement(departementRetape) })}</p>
              <div className="depart-actions">
                <button
                  type="button"
                  className="bouton-principal"
                  onClick={() => {
                    setTexte('')
                    focusApresGeste(recherche.current)
                  }}
                  data-testid="departement-retape-effacer"
                >
                  {t('Effacer la recherche')}
                </button>
              </div>
            </div>
          )}
          {!montre.has('commune') && (communeTapee || exacte !== undefined) && (
          <div className="champ-aide" data-testid="compter-depuis">
            {/* Montré sans départ seulement (`peutProposerUnDepart`) : avant
                S488, la phrase nommait Brignais, que personne n'avait choisi. */}
            <p>{t('Aucun point de départ n’est choisi : les brasseries sont rangées par nom, sans distance.')}</p>
            <div className="depart-actions">
              {exacte !== undefined && (
                <button
                  type="button"
                  className="bouton-principal"
                  onClick={() => {
                    partirDe(exacte)
                  }}
                  data-testid="partir-de"
                >
                  {libellePartirDe(origineDeCommune(exacte))}
                </button>
              )}
              {/* Gardé à côté : une autre commune de France peut porter ce nom (revue adverse S441). */}
              <button
                type="button"
                onClick={() => {
                  // Le nom seul : « st etienne 42 » ne cherchait que dans la Loire (S802).
                  const nom = exacte?.nom ?? texte.trim()
                  setTexte(nom)
                  setSuggestion((avant) => ({ texte: nom, n: (avant?.n ?? 0) + 1 }))
                }}
              >
                {exacte === undefined
                  ? t('Compter depuis « {commune} »', { commune: texte.trim() })
                  : t('Une autre commune nommée « {commune} »', { commune: exacte.nom })}
              </button>
            </div>
          </div>
        )}
        </div>
        </>
          )}
        />
        </div>
          )}
        />

        {/* Sans départ (S488), le département se choisit ici : « Plus de
            filtres », où il vit d'ordinaire, n'est pas montré. */}
        {/* Le menu ne change pas l'écran à lui seul : aux flèches du clavier,
            la première touche fermait l'accueil (WCAG 3.2.2, revue adverse
            S488). Ses nombres ne suivent pas les filtres gardés d'une visite
            passée, que cet écran ne montre pas. */}
        {accueil && (
          <div>
            {choixDepartement(departementAVoir, setDepartementAVoir, parDepartement)}
            {departementAVoir !== '' && (
              <div className="depart-actions">
                <button
                  type="button"
                  onClick={() => {
                    const retire = flushSync(() => {
                      setDepartementAVoir('')
                      return poserDepartement(departementAVoir, type)
                    })
                    if (retire) annonceDuChamp.current?.focus()
                  }}
                  data-testid="voir-ce-departement"
                >
                  {t('Voir ses brasseries')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Arrivée par un lien partagé : le nom reste dans la recherche, et
            rien ne disait de l'effacer pour revenir à la liste autour du
            départ (revue S27, fait en S31). */}
        {lienActif && (
          <div className="champ-aide" data-testid="lien-partage-aide">
            {/* « Absente » ne se dit qu'une fois toutes les fiches là (S787, #602).
                « Votre version » : la fiche a pu être publiée depuis. */}
            <p>
              {ficheDuLienPartage !== undefined
                ? `${t('Fiche ouverte depuis un lien partagé.')}${lienForce ? ` ${t('Vos filtres l’auraient cachée : {raisons}.', { raisons: raisonsDuLien.map(libelleRaison).join(' ; ') })}` : ''}`
                : suite.etat === 'attente' || osm.etat === 'attente'
                  ? t('La fiche du lien partagé arrive…')
                  : lienAbsent
                    ? t('La fiche de ce lien n’est pas dans votre version de l’application : elle a pu être retirée, renommée, ou ajoutée depuis.')
                    : t('La fiche de ce lien n’est pas parmi celles qui ont pu se charger.')}
            </p>
            <div className="depart-actions">
              <button
                type="button"
                onClick={() => {
                  setTexte('')
                  setSelection(null)
                  setLienPartage(false)
                  // Le lien quitte l'adresse : recharger ne rouvre plus la
                  // fiche (revue adverse S31).
                  window.history.replaceState(null, '', window.location.pathname + window.location.search)
                  // Le bouton disparaît : le focus va au compte, qui dit la
                  // nouvelle liste (revue adverse S31 ; il tombait en haut),
                  // ou au champ juste au-dessus si la barre est décollée.
                  // « Chercher » mène au champ.
                  if (lienAbsent) recherche.current?.focus()
                  else focusApresGeste(recherche.current)
                }}
                data-testid="effacer-recherche"
              >
                {/* Sans départ, « Par où commencer ? » est juste au-dessus : le bouton dit ce qu'il fait (S727, #549). */}
                {lienAbsent ? t('Chercher une autre brasserie') : sansDep ? t('Effacer la recherche') : t('Voir les brasseries autour du départ')}
              </button>
            </div>
          </div>
        )}

        {/* Brignais reste à un geste (S488) : le berceau du projet, proposé
            en dernier, et choisi alors comme une commune. */}
        {accueil && (
          <div className="champ-aide" data-testid="essayer-brignais">
            <p>{t('Juste pour voir ? Brignais, près de Lyon, où ce projet est né.')}</p>
            <div className="depart-actions">
              <button
                type="button"
                onClick={() => {
                  choisirOrigine(DEPART_BRIGNAIS)
                }}
                data-testid="partir-de-brignais"
              >
                {libellePartirDe(DEPART_BRIGNAIS)}
              </button>
            </div>
          </div>
        )}

        {accueil && (
          <details
            className="plus-de-filtres accueil-carnet"
            open={carnetDeplie}
            onToggle={(e) => {
              setCarnetDeplie(e.currentTarget.open)
            }}
            data-testid="accueil-carnet"
          >
            <summary>{t('Mon carnet, une sauvegarde')}</summary>
            {mesFavoris}
            {monCarnet}
          </details>
        )}

        {/* Sans départ, pas de réglette : il n'y a rien d'où compter (S488). */}
        {/* Dans un département, elle ne filtre rien (S27) : « 30 km » au-dessus
            d'une liste à 585 km perdait Marie (S507). */}
        {!sansDep && departement !== undefined && (
          <p className="champ-aide" data-testid="sans-rayon">{t('Tout le département, sans limite de distance.')}</p>
        )}
        {/* Un nom cherché l'est partout (S21), le carnet aussi ; même règle que le compte : « 30 km » au-dessus d'une ligne à 527 km (S671). */}
        {!sansDep && departement === undefined && partout && (
          <p className="champ-aide" data-testid="sans-rayon">{carnet !== undefined ? t('Toutes distances pour vos visites et vos notes.') : t('Toutes distances, le temps de cette recherche.')}</p>
        )}
        {!sansDep && departement === undefined && !partout && (
        <label className="champ">
          <span>
            {t('Distance maximale depuis {origine} :', { origine: libelleOrigine(origine) })} <strong>{`${String(rayonKm)}\u00a0km`}</strong>
          </span>
          <input
            type="range"
            min={RAYON.min}
            max={RAYON.max}
            step={RAYON.pas}
            value={rayonKm}
            onChange={(e) => {
              setRayonKm(Number(e.target.value))
              setAElargir(undefined)
            }}
            // La valeur lue avec son unité : « 30 » seul ne disait pas quoi
            // (revue Inès S18).
            aria-valuetext={`${String(rayonKm)} km`}
            data-testid="rayon"
          />
        </label>
        )}

        {/* À un toucher, hors du repli (S618, #465) : les deux questions de qui
            sort. Les deux raccourcis de catégories (S400, #347) remplacent
            trois cases à décocher ; leur contenu vient des catégories. */}
        {!accueil && (
          <div className="raccourcis-categories" role="group" aria-label={t('Filtres rapides')}>
            <button
              type="button"
              className="raccourci-categorie"
              aria-pressed={quand === 'maintenant'}
              // Le libellé court tient sur la rangée à 360 px ; le nom entier commence par lui (WCAG 2.5.3).
              aria-label={t('Ouvert maintenant')}
              onClick={() => {
                choisirMoment(quand === 'maintenant' ? 'tout' : 'maintenant')
              }}
              data-testid="raccourci-ouvert"
            >
              {t('Ouvert')}
            </button>
            {(['surPlace', 'acheter'] as const satisfies readonly Raccourci[]).map((r) => (
              <button
                key={r}
                type="button"
                className="raccourci-categorie"
                aria-pressed={raccourciActif(r, categories)}
                onClick={() => {
                  // Un second appui défait le raccourci : toutes les
                  // catégories reviennent (revue adverse S400 : un bouton
                  // « pressé » doit pouvoir se relâcher).
                  setCategories(
                    raccourciActif(r, categories) ? [...ORDRE_CATEGORIES] : [...RACCOURCIS_CATEGORIES[r]],
                  )
                }}
                data-testid={`raccourci-${r}`}
              >
                {r === 'surPlace' ? t('Boire sur place') : t('Acheter')}
              </button>
            ))}
          </div>
        )}
        {!accueil && !categories.includes(0) && (
          /* Ce que le raccourci laisse de côté se dit (persona Cédric, S400) :
             les fiches « À confirmer », dont tous les points OpenStreetMap, ne
             disent pas encore ce qu'on peut y faire. */
          <p className="champ-aide raccourci-note" data-testid="categories-sans-a-confirmer">
            {t('Les fiches « À confirmer », dont celles d’OpenStreetMap, ne sont pas montrées.')}
          </p>
        )}

        {!accueil && (
        <details
          className="plus-de-filtres"
          open={filtresOuverts}
          onToggle={(e) => {
            setFiltresOuverts(e.currentTarget.open)
          }}
          data-testid="plus-de-filtres"
        >
          <summary data-testid="plus-de-filtres-resume">
            {resumeDesFiltres(etatFiltres, nbFavorisConnus)}
          </summary>
          <div className="plus-de-filtres-corps">
            {choixDepartement(departement ?? '', (code) => {
              setDepartement(code === '' ? undefined : code)
            }, parDepartementFiltre)}

            {/* S487 (#468, choix de Cédric du 26/12) : un seul choix de
                moment, à la place des cases « Ouvertes maintenant » et
                « Ouvertes ce week-end ». De vrais boutons radio : un seul
                arrêt de tabulation, les flèches changent le choix. « Peu
                importe » : libellé tranché à la présentation (§2 ; pistes
                écartées : « Tout », qui ne répond pas à « Quand ? », et
                « N'importe quand », trop long pour une puce à 320 px).
                Avant « Ce qu'on peut y faire » (Hugo, relecture S487 : c'est
                la première question de qui sort), et après le département,
                dont le « Ou » répond à la distance juste au-dessus. */}
            <Groupe className="categories moment" testid="moment" titre={t('Quand ?')}>
              {QUANDS.map((q) => (
                <label key={q} className="case">
                  <input
                    type="radio"
                    name="moment"
                    checked={quand === q}
                    onChange={() => { choisirMoment(q) }}
                    data-testid={TESTID_MOMENT[q]}
                  />
                  {LIBELLE_MOMENT[q]()}
                </label>
              ))}
            </Groupe>

            <Groupe className="categories" titre={t('Ce qu’on peut y faire')}>
              <button
                type="button"
                className="lien-bouton"
                onClick={() => {
                  ouvrirAide('categories')
                }}
                data-testid="voir-categories"
              >
                {t('Que veulent dire ces mots ?')}
              </button>
              {ORDRE_CATEGORIES.map((cat) => (
                <label key={cat} className={`case cat-${String(cat)}`}>
                  <input
                    type="checkbox"
                    checked={categories.includes(cat)}
                    onChange={() => {
                      basculer(cat)
                    }}
                    data-testid={`categorie-${String(cat)}`}
                  />
                  <span className="pastille" aria-hidden="true" />
                  {t(CATEGORIES[cat])}
                </label>
              ))}
              {osm.etat === 'pret' && (
                <label className="case case-large" data-testid="case-osm">
                  <input
                    type="checkbox"
                    checked={avecOsm}
                    onChange={(e) => {
                      setAvecOsm(e.target.checked)
                    }}
                    data-testid="avec-osm"
                  />
                  {t('Inclure les {n} brasseries repérées sur OpenStreetMap (non vérifiées)', { n: osm.brasseries.length })}
                </label>
              )}
            </Groupe>

            <FiltreType
              nbParType={nbParType}
              nbRenseignees={nbRenseignees}
              nbFiches={fiches.length}
              valeur={type}
              onChange={setType}
            />

            {mesFavoris}
          </div>
        </details>
        )}
        {/* S393 (#335) : les filtres sont gardés d'une visite à l'autre ; un
            geste les lève tous, sans toucher au carnet, au départ ni à la
            distance. Hors du repli, pour qu'on le voie replié. */}
        {!accueil && filtresActifs(etatFiltres).length > 0 && (
          <button
            type="button"
            className="tout-afficher"
            onClick={() => {
              leverLesFiltres()
              // « Tout afficher » : le dire, ce qui est gardé compris (S737).
              if (favoris.length + visites.length + notes.length > 0) annoncerFiltresLeves()
              // Le bouton disparaît sous le focus : il va au compte, qui dit le
              // nouveau nombre (revue adverse S393, WCAG 2.4.3 ; comme S319).
              focusApresGeste(null)
            }}
            data-testid="tout-afficher"
          >
            {departement === undefined
              ? t('Tout afficher')
              : filtresActifs(etatFiltres).length === 1
                ? t('Quitter le département {dep}', { dep: libelleDepartement(departement) })
                : t('Quitter le département {dep} et lever les filtres', { dep: libelleDepartement(departement) })}
          </button>
        )}
      </section>

      {/* « Par où commencer ? » seul (S488) : ni liste, ni carte, ni compte.
          Une région d'annonce reste, pour ce qui vient d'être fait (« tout
          effacer » ramène ici). */}
      {accueil ? (
        <>
        {suiteAbsente}
        <p className="annonce-accueil" role="status" ref={compte} tabIndex={-1} data-testid="annonce-accueil">
          {annonceAuCompte && <span key={annonce.n} data-testid="annonce">{annonce.texte}</span>}
        </p>
        </>
      ) : (
      <div className={resultats.length === 0 ? 'contenu contenu-vide' : 'contenu'}>
      {/* Rien à portée (depuis Lille) : où est la plus proche, et ce que
          couvre le fichier, plutôt qu'une liste vide (revue globale S22). */}
      {/* Sans la suite, les fiches ne sont que celles de la région : « la plus
          proche » et le nombre de départements seraient faux (revue adverse du 21/10). */}
      {resultats.length === 0 && !favorisSeulement && !partout && suite.etat === 'pret' && depart !== undefined && (() => {
        const p = plusProche(cherchees, depart, criteres)
        // S394 (#337) : un geste plutôt que la liste des codes de département.
        const elargirA = p === undefined ? undefined : rayonPourInclure(p.distanceKm)
        const couverture = (
          <>
            {t('Les fiches vérifiées couvrent {n} départements', { n: departements.length })}
            {osm.etat === 'pret'
              ? t(' ; ailleurs, {n} brasseries repérées sur OpenStreetMap, à confirmer.', { n: osm.brasseries.length })
              : '.'}
          </>
        )
        // S737 (#367) : le geste vient avant la couverture du fichier ; après
        // elle, il passait sous le compte à 640 px de haut.
        const geste = elargirA !== undefined && elargirA > rayonKm
        return (
          <div className="champ-aide" data-testid="plus-proche">
            <p>
              {(() => {
                if (p === undefined) return ''
                const v = { nom: p.brasserie.n, commune: p.brasserie.c, distance: formaterDistance(p.distanceKm) }
                // Le carnet écarte les visitées : la plus proche est celle qui ne
                // l'est pas, et la phrase le dit (S315 : sous « tout est dans votre
                // carnet », « la plus proche » se lisait comme une contradiction).
                return `${pasVisitees ? t('La plus proche pas encore visitée : {nom} ({commune}), à {distance}.', v) : t('La plus proche : {nom} ({commune}), à {distance}.', v)} `
              })()}
              {!geste && couverture}
            </p>
            {geste && (
              <div className="depart-actions etat-vide-actions">
                <button
                  type="button"
                  onClick={() => {
                    setRayonKm(elargirA)
                    focusApresGeste(null)
                  }}
                  data-testid="elargir"
                >
                  {t('Élargir à {n} km', { n: elargirA })}
                </button>
              </div>
            )}
            {geste && <p>{couverture}</p>}
          </div>
        )
      })()}
      {suiteAbsente}
      {osm.etat === 'attente' && (
        <p className="champ-aide" role="status" data-testid="osm-attente">
          {t('Les brasseries de toute la France (OpenStreetMap) arrivent encore : la connexion est lente. Les fiches vérifiées sont déjà là.')}
        </p>
      )}
      {osm.etat === 'echec' && (
        <div className="champ-aide" role="status" data-testid="osm-absente">
          <p>
            {suite.etat === 'pret'
              ? t('Les brasseries de toute la France (OpenStreetMap) n’ont pas pu se charger : seules les fiches vérifiées, dans {n} départements, sont là.', { n: departements.length })
              : t('Les brasseries de toute la France (OpenStreetMap) n’ont pas pu se charger : seules les fiches vérifiées de la région sont là.')}
          </p>
          <div className="depart-actions">
            <button
              type="button"
              onClick={() => {
                void rechargerLaPage()
              }}
            >
              {t('Recharger la page')}
            </button>
          </div>
        </div>
      )}
      {/* Près du compte, et pas seulement sous le menu replié : choisir
          « Blanche » ne garde que les fiches aux bières renseignées, ce que
          la liste vidée ne disait pas (S295, Marie). */}
      {type !== undefined && ficheSeule === undefined && !surLeCarnet && (
        <p className="champ-aide" data-testid="type-actif">
          {t('Filtre par type : seules les {n} fiches dont les bières sont renseignées, sur {total}, peuvent apparaître.', {
            n: nbRenseignees,
            total: fiches.length,
          })}
        </p>
      )}
      {/* Des avis sur la liste : sur « Mon carnet », ils passaient avant son titre (#525). */}
      {caches.length > 0 && ficheSeule === undefined && !surLeCarnet && (
        <p className="champ-aide" data-testid="favoris-caches">
          {caches.length === 1
            ? t('Un favori n’est pas dans la liste : {liste}.', { liste: listeCourte(caches) })
            : t('{n} favoris ne sont pas dans la liste : {liste}.', {
                n: caches.length,
                liste: listeCourte(caches),
              })}
        </p>
      )}
      {fermes.length > 0 && !surLeCarnet && (
        <p className="champ-aide" data-testid="favoris-fermes">
          {fermes.length === 1
            ? t('Un favori est fermé : {nom}. Il ne paraît plus dans la liste autour du départ ni dans la tournée. Sa fiche s’ouvre depuis « Mon carnet ».', { nom: fermes[0] ?? '' })
            : t('{n} favoris sont fermés : {liste}. Ils ne paraissent plus dans la liste autour du départ ni dans la tournée. Leurs fiches s’ouvrent depuis « Mon carnet ».', { n: fermes.length, liste: listeCourte(fermes) })}
        </p>
      )}

      {/* Sur téléphone, la liste vient avant la carte (S29) : la carte en
          premier repoussait la première brasserie de 400 px. Un bouton mène
          à la carte, un autre en revient ; sur ordinateur, elles sont côte à
          côte et les boutons s'effacent. */}
      <div className="vues">
        <div className="liste-conteneur" hidden={cache('liste')}>
          <h2 id="titre-liste" className="lecteur-seul" tabIndex={-1}>
            {t('Brasseries')}
          </h2>
          {/* Au clavier, la carte est après toute la liste : un lien
              d'évitement, peint au focus, y mène tout de suite. */}
          <a
            className="evitement"
            href="#titre-carte"
            onClick={(e) => {
              e.preventDefault()
              allerA('titre-carte')
            }}
          >
            {t('Aller à la carte')}
          </a>
          <Liste
            resultats={resultats}
            moment={ficheSeule === undefined ? moment : undefined}
            parNom={depart === undefined}
            selection={selection}
            focaliser={focaliser}
            versYAller={versYAller}
            sansAnimation={enVue}
            favoris={ensembleFavoris}
            onBasculerFavori={basculerUnFavori}
            visites={datesDeVisite}
            onBasculerVisite={basculerUneVisite}
            visiteRetiree={visiteRetiree}
            notes={textesDeNote}
            onEcrireNote={(nom, texte) => {
              setNotes((avant) => ecrireNote(avant, nom, texte))
              if (texte.trim() !== '') stockage.proteger()
            }}
            onImprimer={(b) => {
              setAffichette((avant) => ({ brasserie: b, n: (avant?.n ?? 0) + 1 }))
            }}
            onChoisir={(nom) => {
              if (performance.now() - listeRendueA.current < 500) return
              // Un second toucher sur la ligne ouverte la referme.
              if (enVue) quitterLaVue('carnet')
              else setSelection((avant) => (avant === nom ? null : nom))
            }}
          />
          {/* Sans départ ni recherche, il n'y a pas de liste à rendre (S488). */}
          {enVue && resultatsDesFiltres.length > 0 && (
            <div className="depart-actions">
              <button type="button" onClick={() => { quitterLaVue('liste') }} data-testid="rendre-la-liste">
                {t('Voir toute la liste')}
              </button>
            </div>
          )}
        </div>
        <div className="carte-conteneur" hidden={cache('carte')}>
          <h2 id="titre-carte" className="lecteur-seul" tabIndex={-1} ref={titreCarte}>
            {t('Carte')}
          </h2>
          {/* S779 (#525, choix de Cédric du 29/12) : le moment se choisit sans
              quitter la carte. Au téléphone seulement : ailleurs, les filtres
              se voient avec elle. Le même choix que « Quand ? » de la liste. */}
          {telephone && ecran === 'carte' && !enVue && (
            <label className="champ moment-carte">
              <span>{t('Quand ?')}</span>
              <select
                value={quand}
                onChange={(e) => {
                  const q = QUANDS.find((x) => x === e.target.value)
                  if (q === undefined) return
                  setChoixSurLaCarte((n) => n + 1)
                  choisirMoment(q)
                }}
                data-testid="moment-carte"
              >
                {QUANDS.map((q) => (
                  <option key={q} value={q}>{LIBELLE_MOMENT[q]()}</option>
                ))}
              </select>
            </label>
          )}
          <CarteDifferee
            key={langue}
            resultats={resultats}
            cadrerSurResultats={(partout || enVue || depart === undefined) && resultats.length > 0}
            choixSurLaCarte={choixSurLaCarte}
            moment={ficheSeule === undefined ? moment : undefined}
            origine={depart}
            libelleOrigine={libelleOrigine(origine)}
            rayonKm={rayonKm}
            selection={selection}
            onChoisir={choisirDepuisLaCarte}
            onYAller={yAllerDepuisLaCarte}
          />
        </div>
      </div>
      {/* L'écran « Mon carnet » (S495, #342) : sur téléphone, un écran de la
          barre du bas ; sur ordinateur, une partie de la page sous la liste
          et la carte. */}
      <div className="carnet-conteneur" hidden={cache('carnet')}>
        {monCarnet}
      </div>
      {/* La barre collée en bas (S29) : le compte, et le bouton qui mène à
          la carte ou en revient. En fin de zone principale, elle colle
          pendant toute la lecture, filtres, liste et carte : placée avant la
          liste, elle partait avec le défilement (revue adverse S29). */}
      <div className="barre-compte" ref={barre} data-annonce={annonceAuCompte ? '' : undefined}>
        <p className="compte" role="status" data-testid="compte" ref={compte} tabIndex={-1}>
          {annonceAuCompte && <span key={annonce.n} data-testid="annonce">{annonce.texte} </span>}
          {/* Le compte de la liste, à part de l'annonce : sur « Mon carnet », seule l'annonce se montre (S495). */}
          <span className="compte-nombre">
          {enVue ? t('Une seule fiche, ouverte depuis votre carnet.') : lienForce ? t('Une seule fiche, ouverte depuis un lien partagé.') : <>
          {texteDuCompte(
            suite.etat === 'attente',
            resultats.length,
            rayonKm,
            sansDep ? undefined : libelleOrigine(origine),
            favorisSeulement,
            nbFavorisConnus,
            partout,
            departement,
            pasVisitees,
            quand,
            categories.length === 0,
            videSansMoment,
            videSansCarnet,
            carnetSeulement,
            nbCarnet,
            videSansCarnetSeul,
            nbCarnetSansOsm,
            osm.brasseries.length,
            departementLieEnAttente,
            reponseAilleurs ? 'ailleurs' : videParTexte,
            accueilSeul,
            filtresActifs({ ...etatFiltres, favorisSeulement: false }).length > 0,
            (region !== undefined || departementCherche !== undefined) && communesProposees.length === 0,
          )}
          {/* Le moment choisi (S487) : combien s'annoncent ouvertes, parmi celles qui restent. */}
          {quand !== 'tout' && resultats.length > 0 && <span data-testid="compte-moment">, {phraseOuvertesAuMoment(auMoment.ouvertes, quand, { aConfirmer: auMoment.aConfirmer, accueilSeul })}</span>}
          {carnetSeulement && resultats.length > 0 ? ` ${phraseCarnetCacheParOsm(nbCarnetCacheParOsm)}` : ''}
          {pasVisitees && resultats.length > 0 ? ` ${t('(pas encore visitées)')}` : ''}
          {/* Sur l'écran de la carte, les filtres ne se voient plus : ceux que le compte ne dit pas (S563). */}
          {telephone && ecran === 'carte' && filtresTus(etatFiltres, resultats.length === 0).length > 0 && (
            <span data-testid="compte-filtres">
              {resultats.length > 0 ? ' · ' : ' '}
              {t('Filtres : {noms}', { noms: filtresTus(etatFiltres, resultats.length === 0).join(', ') })}
            </span>
          )}
          </>}
          </span>
        </p>
      </div>
      </div>
      )}
      {/* Une fois tout arrivé : un nombre qui grimpe sous les yeux ne dit rien (S643). */}
      {accueil && suite.etat === 'pret' && osm.etat === 'pret' && <AccueilApercu apercu={apercu} />}
      </main>

      {affichette !== null && (
        <LimiteDeChargement
          key={affichette.n}
          secours={null}
          onEchec={() => {
            // Dit dans la barre du compte, qui reste à l'écran : un message
            // à la place de l'affichette, en bas de page, ne se verrait pas.
            setAnnonce(t('L’affichette n’a pas pu se charger (connexion, ou nouvelle version publiée) : rechargez la page pour l’imprimer.'))
            setAffichette(null)
          }}
        >
          <Suspense fallback={null}>
            <AffichetteDifferee
              brasserie={affichette.brasserie}
              onFin={() => {
                setAffichette(null)
              }}
            />
          </Suspense>
        </LimiteDeChargement>
      )}
      <AideDifferee />
      <footer className="pied">
        {/* Le thème au choix (S45) : gardé avec les réglages. */}
        <Groupe className="theme-choix" testid="theme" titre={t('Apparence')}>
          {(
            [
              ['auto', t('Comme l’appareil')],
              ['clair', t('Claire')],
              ['sombre', t('Sombre')],
            ] as const
          ).map(([valeur, libelle]) => (
            <label key={valeur} className="case">
              <input
                type="radio"
                name="theme"
                checked={theme === valeur}
                onChange={() => {
                  setTheme(valeur)
                }}
                data-testid={`theme-${valeur}`}
              />
              {libelle}
            </label>
          ))}
        </Groupe>
        {/* « Quoi de neuf ? » (S44) : l'application, et les fiches. */}
        <details className="quoi-de-neuf" data-testid="quoi-de-neuf">
          <summary>{t('Quoi de neuf ?')}</summary>
          <p>{t(DONNEES.phrase)}</p>
          <ul>
            {NOUVEAUTES.map((n) => (
              <li key={n.texte}>
                <time dateTime={n.date}>{libelleVerification(n.date)}</time> — {t(n.texte)}
              </li>
            ))}
          </ul>
          {/* Page écrite au build (S617, #49) : rien de plus au premier chargement. */}
          <p>
            <a className="lien-haut" href="nouveautes/" data-testid="nouveautes-du-mois">{t('Brasseries arrivées, fermées ou déménagées, mois par mois et par région')}</a>
          </p>
          {/* S381 : après la liste, séparé d'un filet (Emma). */}
          <MotDuMois mot={motDuMois} />
        </details>
        {/* S724 : la version de ce code, et ses trois points. */}
        <details className="quoi-de-neuf" data-testid="version">
          <summary>{t('Version {version}', { version: DERNIERE.version })}</summary>
          <ul>
            {DERNIERE.points.map((point) => (
              <li key={point}>{t(point)}</li>
            ))}
          </ul>
        </details>
        <p data-testid="etat-hors-ligne">
          {horsLigne === undefined
            ? t('Pas encore prête hors connexion : gardez la page ouverte un moment avec du réseau.')
            : t(horsLigne)}
        </p>
        <p data-testid="sources-fiches">
          {t('Fiches vérifiées : Mousse de Poche, licence ODbL 1.0 ; chaque fiche dit d’où elle vient.')}
        </p>
        <p data-testid="sources-osm">
          {t('Brasseries hors des fiches vérifiées :')} ©{' '}
          <a href="https://www.openstreetmap.org/copyright">{t('contributeurs OpenStreetMap')}</a>, {t('licence ODbL')}
          {osm.extrait === '' ? '' : t(', extrait du {date}', { date: osm.extrait.slice(0, 10) })}{' '}
          {t('— repérées comme brasseries, rien d’autre n’est vérifié.')}
        </p>
        <p data-testid="sources-communes">
          {t('Communes : Code officiel géographique de l’INSEE (Licence ouverte, via le paquet d’Etalab), points tirés de Wikidata (CC0).')}
        </p>
        <p data-testid="mention-alcool">
          {t('L’abus d’alcool est dangereux pour la santé, à consommer avec modération.')}
        </p>
        <p data-testid="signaler-absente">
          {t('Une brasserie manque ?')}{' '}
          <LienExterne href={lienAjout()}>
            {t('La signaler')}
          </LienExterne>{' '}
          {t('(sur GitHub, compte gratuit nécessaire, signalement public).')}{' '}
          <button
            type="button"
            className="lien-bouton"
            onClick={() => {
              ouvrirAide('corriger')
            }}
            data-testid="voir-corriger"
          >
            {t('Corriger une fiche')}
          </button>
        </p>
        <p className="pied-lien">
          {/* S432 : des pages lisibles sans JavaScript, en français. Le lien que suit un moteur de recherche. */}
          <a href="departements/" data-testid="lien-departements">{t('Les brasseries par département')}</a>
          {' · '}
          <a href="https://github.com/Opaland/Brewery-map">{t('Code source')}</a>
        </p>
      </footer>
    </div>
  )
}
