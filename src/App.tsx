import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useCarnetEntreOnglets, useConnexion, useHauteurBarre, useHauteurEcrans, useListeApresFiltre, useMinute } from './crochets'
import { compterTypes, type TypeDeBiere } from './core/bieres'
import { CATEGORIES, ORDRE_CATEGORIES, RACCOURCIS_CATEGORIES, raccourciActif, seulementSurPlace, type Raccourci } from './core/categories'
import { chargerSuite, FICHES_PREMIER_ECRAN } from './core/donnees'
import { communeExacte, communesConnues, libelleOrigine, origineDeCommune, type Origine } from './core/origine'
import { communeDuDepartement } from './communesFrance'
import { ECRAN_LARGE } from './core/ecran'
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
  raisonsDEcart,
  rechercherPartout,
  compterParDepartement,
  libelleRaison,
  favorisASignaler,
  fichesEnActivite,
  jugeablesCeWeekEnd,
  jugeablesMaintenant,
  type Criteres,
} from './core/recherche'
import { departementTape, libelleDepartement, departementDuLien } from './core/departements'
import { filtresActifs, phraseCarnetCacheParOsm, resumeDesFiltres, type EtatFiltres } from './core/filtres'
import { libelleVerification } from './core/fiche'
import { DONNEES, NOUVEAUTES } from './core/nouveautes'
import motDuMois from 'virtual:mot-du-mois'
import { MotDuMois } from './MotDuMois'
import { lireRaccourci } from './core/raccourcis'
import { t } from './i18n'
import { LienExterne } from './LienExterne'
import { ficheDuLien } from './core/partage'
import { ecranDeLEtat, etatDEcran, etatDeFiche, ficheDeLEtat, gesteDEcran, gesteHistorique, type Ecran } from './core/retour'
import { entreesDuCarnet } from './core/carnet'
import { communeCommencePar, type CommuneIndexee } from './core/communes'
import { communesDeFrance } from './communesFrance'
import { lienTournee, ordonnerTournee } from './core/tournee'
import { formaterDistance } from './core/distance'
import { lienAjout, SANS_COMPTE, SUITE_SIGNALEMENT } from './core/signalement'
import type { Brasserie, Categorie } from './core/schema'
import { CarteDifferee } from './CarteDifferee'
import { FiltreType } from './FiltreType'
import { Installer } from './Installer'
import { MiseAJour } from './MiseAJour'
import { LimiteDeChargement } from './LimiteDeChargement'
import { Icone } from './Icone'
import { Liste } from './Liste'
import { CarnetGarde, MesFavoris } from './MesFavoris'
import { MonCarnet } from './MonCarnet'
import { prochainWeekEnd, type JourDate } from './core/horaires'
import { PointDeDepart } from './PointDeDepart'
import { Sauvegarde } from './Sauvegarde'
import { appliquerTheme } from './theme'
import { oublierLesTuiles } from './cacheTuiles'
import type { Stockage } from './stockage'

// L'affichette et son QR (S38) : chargés au premier clic, hors du chemin
// d'ouverture (revue adverse S38 : ~57 ko de source dans le paquet principal).
const AffichetteDifferee = lazy(() => import('./Affichette'))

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
 * La ligne de compte. En mode « seulement mes favoris », elle le dit — la
 * case est gardée d'une visite à l'autre et peut être oubliée (revue Marie
 * S9) ; une liste vide dit comment en sortir.
 */
function texteDuCompte(
  suiteEnAttente: boolean,
  n: number,
  rayonKm: number,
  origine: string,
  favorisSeulement: boolean,
  nbFavoris: number,
  partout: boolean,
  departement?: string,
  pasVisitees = false,
  ceWeekEnd = false,
  aucuneCategorie = false,
  videSansWeekEnd = false,
  videSansCarnet = false,
  carnetSeulement = false,
  nbCarnet = 0,
  videSansCarnetSeul = false,
  nbCarnetSansOsm = 0,
  nbOsm = 0,
  ouvertesMaintenant = false,
  videSansMaintenant = false,
  departementLieEnAttente = false,
  videParTexte = false,
  accueilSeul = false,
): string {
  // Toutes catégories décochées : c'est la seule cause, la dire (revue
  // globale du 19/10, A6 : « aucune brasserie à moins de 30 km » trompait).
  if (n === 0 && aucuneCategorie) {
    return t('Aucune catégorie n’est cochée : cochez-en une dans « Ce qu’on peut y faire ».')
  }
  // « Seulement mon carnet » sur un carnet vide (S350) : c'est la seule
  // cause, la dire, et comment le remplir.
  // Un carnet que seule la couche OSM décochée cache n'est pas vide : le
  // dire, et comment le revoir (S357, issue #208).
  if (carnetSeulement && nbCarnet === 0 && nbCarnetSansOsm > 0) {
    return t('Les brasseries de votre carnet sont cachées : elles viennent d’OpenStreetMap, et la case « Inclure les {n} brasseries repérées sur OpenStreetMap (non vérifiées) » est décochée. Cochez-la dans « Plus de filtres » pour les revoir.', { n: nbOsm })
  }
  if (carnetSeulement && nbCarnet === 0) {
    return t('Votre carnet est vide : dans une fiche, touchez « J’y suis allé·e » ou écrivez une note. Décochez « Seulement mon carnet » dans « Plus de filtres » pour revoir toutes les brasseries.')
  }
  // Les fiches des autres régions arrivent (S294) : une liste vide n'est pas
  // encore une réponse, et « aucune brasserie » serait faux. Sauf quand la
  // cause ne dépend pas d'elles : aucune catégorie, aucun favori (revue
  // adverse S294).
  if (n === 0 && suiteEnAttente && !(favorisSeulement && nbFavoris === 0)) {
    return t('Chargement des fiches des autres régions…')
  }
  // Un département venu d'un lien (S466) : avant la suite, la liste n'a que
  // ses points OpenStreetMap, ou retombe sur le départ par défaut. Ce compte
  // partiel se lisait comme une réponse (revue adverse S466).
  if (departementLieEnAttente) return t('Chargement des fiches des autres régions…')
  // Le carnet ne garde rien de ce que les autres critères laissent : le
  // dire, seulement si c'est lui qui vide la liste (S350, comme S315).
  if (n === 0 && carnetSeulement && !videSansCarnetSeul) {
    return t('Aucune brasserie de votre carnet ne correspond. Décochez « Seulement mon carnet » dans « Plus de filtres » pour revoir toutes les brasseries.')
  }
  // Tout ce qui reste est dans le carnet : le dire, et comment en sortir
  // (revue adverse S35 ; « aucune brasserie à moins de 30 km » trompait).
  // Seulement si c'est lui qui vide la liste (S315 : carnet vide, ou week-end
  // qui vide déjà, le compte l'accusait à tort).
  if (n === 0 && pasVisitees && !videSansCarnet) {
    return t('Toutes celles qui correspondent sont dans votre carnet. Décochez « Seulement les brasseries pas encore visitées » pour les revoir.')
  }
  // Un nom tapé cherche partout (S21) : le compte ne parle plus du rayon ;
  // un département choisi (S27) le dit.
  const ou =
    departement !== undefined
      ? t('dans le département {dep}, distances depuis {origine}', { dep: libelleDepartement(departement), origine })
      : partout
        ? t('toutes distances, comptées depuis {origine}', { origine })
        : t('à moins de {km} km de {origine}', { km: rayonKm, origine })
  // « Ouvertes ce week-end » qui ne garde rien : le dire, et comment en
  // sortir ; « aucune brasserie à moins de 30 km » en taisait la cause
  // (revue adverse S70). Seulement si c'est lui qui vide la liste, et sans
  // dire « n'ouvre » : une fiche muette n'est pas fermée (A11).
  if (n === 0 && ceWeekEnd && !videSansWeekEnd && !(favorisSeulement && nbFavoris === 0)) {
    // Jugé sur l'accueil seul (S468) : des boutiques peuvent ouvrir, le dire juste.
    if (accueilSeul) return t('Aucune de ces brasseries n’annonce d’accueil ouvert ce week-end dans ses horaires publiés. Décochez « Ouvertes ce week-end » pour revoir les autres.')
    return t('Aucune de ces brasseries n’annonce d’ouverture ce week-end dans ses horaires publiés. Décochez « Ouvertes ce week-end » pour revoir les autres.')
  }
  // « Ouvertes maintenant » qui ne garde rien (S436) : même règle, et sans
  // dire « fermées » : une fiche muette sur cette heure ne l'est pas.
  if (n === 0 && ouvertesMaintenant && !videSansMaintenant && !(favorisSeulement && nbFavoris === 0)) {
    if (accueilSeul) return t('Aucune de ces brasseries n’annonce d’accueil ouvert à cette heure dans ses horaires publiés. Décochez « Ouvertes maintenant » pour revoir les autres.')
    return t('Aucune de ces brasseries n’est annoncée ouverte à cette heure dans ses horaires publiés. Décochez « Ouvertes maintenant » pour revoir les autres.')
  }
  if (!favorisSeulement) {
    // À zéro, dire d'où et jusqu'où : depuis Lille, « ne correspond » ne
    // disait pas que le fichier s'arrête loin de là (S21).
    // Un département choisi qui ne garde rien dit que ce sont les filtres
    // (revue adverse S31 : le menu annonce « (0) », le compte ne disait pas pourquoi).
    // Sauf quand ce sont les mots tapés qui la vident (« Vannes » dans le
    // Morbihan) : rien n'est coché, et le message envoyait aux filtres
    // (Marie, S466, #501).
    if (n === 0 && departement !== undefined && videParTexte) {
      // Le texte tapé n'est pas cité : le compte est une région vivante,
      // qui se serait redite à chaque frappe, et un long collage débordait
      // la barre (revue adverse S481).
      return t('Aucune brasserie du département {dep} ne correspond à votre recherche. Effacez-la pour revoir ses brasseries.', {
        dep: libelleDepartement(departement),
      })
    }
    if (n === 0 && departement !== undefined) {
      return t('Aucune brasserie dans le département {dep} avec ces filtres : décochez-en dans « Plus de filtres ».', {
        dep: libelleDepartement(departement),
      })
    }
    if (n === 0) return partout ? t('Aucune brasserie ne correspond.') : t('Aucune brasserie {ou}.', { ou })
    return n > 1 ? t('{n} brasseries {ou}', { n, ou }) : t('{n} brasserie {ou}', { n, ou })
  }
  if (nbFavoris === 0) {
    return t('Vous n’avez pas encore de favori. Décochez « Afficher seulement mes favoris » pour revoir toutes les brasseries.')
  }
  if (n === 0) {
    return t('Aucun de vos favoris ne correspond. Décochez « Afficher seulement mes favoris » pour revoir toutes les brasseries.')
  }
  return t('Seulement vos favoris : {n} {ou}', { n, ou })
}

/** Les visites reçues d'un autre onglet, relues par les mêmes règles que le stockage. */

type Couche = { brasseries: readonly Brasserie[]; extrait: string } | null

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
  // Une fiche partagée (S27, `#fiche=…`) : son nom dans la recherche, et la
  // fiche ouverte — trouvée à toute distance, comme un nom tapé.
  const [ficheOuverte, setFicheOuverte] = useState(() => ficheDuLien(window.location.hash))
  const [texte, setTexte] = useState(ficheOuverte ?? '')
  const [lienPartage, setLienPartage] = useState(ficheOuverte !== undefined)
  const [rayonKm, setRayonKm] = useState<number>(ini.rayonKm)
  const [origine, setOrigine] = useState<Origine>(() => origineDesPreferences(ini.depart, COMMUNES))
  // Le départ du premier rendu, pour savoir si la personne en a changé.
  const origineInitiale = useRef(origine)
  // « Autour de moi » gardé mais pas encore relocalisé (permission non
  // donnée, GPS lent) : l'écran part de Brignais, le stockage garde le choix
  // tant que la personne n'en a pas fait d'autre. Sans cela, l'ouverture
  // réécrivait « Brignais » et le choix était perdu (revue code S21).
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
      // et la nouvelle en hérite.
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
        // Revenu à l'entrée d'avant la fiche : son défilement redevient
        // celui du navigateur (un rechargement le retrouve).
        window.history.scrollRestoration = 'auto'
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
  const [type, setType] = useState<TypeDeBiere | undefined>(ini.type)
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
  // « Seulement mon carnet » (S350, A26) : les visitées et les notées.
  const [carnetSeulement, setCarnetSeulement] = useState(ini.carnetSeulement)
  // « Ouvertes ce week-end » (S70) : pas gardé d'une visite à l'autre, le
  // week-end change. Les jours se recalculent à la minute, mais ne changent
  // la recherche qu'en changeant de date.
  const [ceWeekEnd, setCeWeekEnd] = useState(false)
  const minute = useMinute()
  const clefWeekEnd = JSON.stringify(prochainWeekEnd(minute))
  const joursWeekEnd = useMemo(() => JSON.parse(clefWeekEnd) as JourDate[], [clefWeekEnd])
  const weekEnd = ceWeekEnd ? joursWeekEnd : undefined
  // « Ouvertes maintenant » (S436) : pas gardé non plus, l'heure change.
  // L'instant est celui de la minute en cours : la liste suit l'horloge.
  // Tant qu'une fiche est ouverte, l'instant jugé ne bouge pas : au tic de la
  // minute, la brasserie qui ferme sortait de la liste, et sa fiche avec,
  // sous les yeux de la personne (revue adverse S436).
  const [ouvertesMaintenant, setOuvertesMaintenant] = useState(false)
  const [instantJuge, setInstantJuge] = useState(minute)
  if (selection === null && instantJuge !== minute) setInstantJuge(minute)
  const maintenant = ouvertesMaintenant ? instantJuge : undefined
  // L'affichette à imprimer (S38) : montée le temps de l'impression, avec
  // un numéro pour qu'un second clic sur la même brasserie réimprime.
  const [affichette, setAffichette] = useState<{ brasserie: Brasserie; n: number } | null>(null)
  // Mes notes (S36) : une par brasserie, pour soi, sur l'appareil.
  const [notes, setNotes] = useState(ini.notes)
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
      window.matchMedia(ECRAN_LARGE).matches ||
      ini.favorisSeulement ||
      raccourci === 'favoris' ||
      ini.pasVisitees ||
      ini.carnetSeulement ||
      ini.type !== undefined ||
      ini.categories.length < ORDRE_CATEGORIES.length ||
      (couche !== null && !ini.avecOsm),
  )
  // Passé à 900 px de large (tablette tournée), le repli s'ouvre : les
  // filtres y tiennent à côté du départ (revue adverse S29).
  useEffect(() => {
    const large = window.matchMedia(ECRAN_LARGE)
    const suivre = () => {
      if (large.matches) setFiltresOuverts(true)
    }
    large.addEventListener('change', suivre)
    return () => {
      large.removeEventListener('change', suivre)
    }
  }, [])
  // Les écrans du téléphone (S495, #342) : la liste, la carte ou le carnet,
  // un à la fois sous 900 px ; au-delà, tout est montré et la barre n'existe
  // pas. L'écran n'est pas gardé d'une visite à l'autre.
  const [telephone, setTelephone] = useState(() => !window.matchMedia(ECRAN_LARGE).matches)
  useEffect(() => {
    const large = window.matchMedia(ECRAN_LARGE)
    const suivre = () => {
      setTelephone(!large.matches)
    }
    large.addEventListener('change', suivre)
    return () => {
      large.removeEventListener('change', suivre)
    }
  }, [])
  // Page rechargée sur la carte ou le carnet : l'entrée d'historique le dit,
  // l'écran revient, et « retour » ramène toujours à la liste.
  const [ecran, setEcran] = useState<Ecran>(() => ecranDeLEtat(window.history.state) ?? 'liste')
  const titreCarte = useRef<HTMLHeadingElement>(null)
  const titreCarnet = useRef<HTMLHeadingElement>(null)
  // Le défilement de chaque écran, rendu quand on y revient ; et le titre à
  // focaliser après un changement fait par la barre (clavier, lecteur d'écran).
  const defilements = useRef<Record<Ecran, number>>({ liste: 0, carte: 0, carnet: 0 })
  const focusApresEcran = useRef(false)
  const ecranPeint = useRef<Ecran>(ecran)
  useLayoutEffect(() => {
    if (ecranPeint.current === ecran) return
    ecranPeint.current = ecran
    window.scrollTo(0, defilements.current[ecran])
    if (!focusApresEcran.current) return
    focusApresEcran.current = false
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
  const cache = (e: Ecran) => telephone && ecran !== e
  const barreEcrans = useHauteurEcrans(telephone)
  /** Ce que dit l'écran après un geste sur les favoris ou l'effacement. */
  // Chaque annonce est un nouveau nœud (S317) : à texte égal, la région
  // vivante ne bougeait pas, et un second échec n'était pas lu (revue adverse S303).
  // `criteres` : pour l'annonce d'un geste sur une fiche (favori, carnet),
  // la signature des critères au moment du geste ; elle ne s'affiche plus
  // quand les critères changent (A25 : elle restait collée au compte).
  const [annonce, setAnnonceCompte] = useState<{ texte: string; n: number; criteres?: string }>({ texte: '', n: 0 })
  const setAnnonce = useCallback((texte: string, criteres?: string) => {
    setAnnonceCompte((a) => ({ texte, n: a.n + 1, ...(criteres === undefined ? {} : { criteres }) }))
  }, [])
  const compte = useRef<HTMLParagraphElement>(null)
  const barre = useHauteurBarre(telephone)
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
      compte.current?.focus()
      return
    }
    repli.focus({ preventScroll: true })
    // Après le rendu : la ligne retirée, au-dessus, fait encore remonter la
    // voisine quand elle disparaît.
    requestAnimationFrame(() => {
      repli.scrollIntoView({ block: 'start' })
    })
  }
  const { enLigne, pretHorsLigne } = useConnexion()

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
        depart: autourEnAttente && origine.type === 'brignais' ? { type: 'autour' } : origine,
        favoris: [...favoris],
        favorisSeulement: favorisParRaccourci ? ini.favorisSeulement : favorisSeulement,
        avecOsm,
        visites: [...visites],
        pasVisitees,
        carnetSeulement,
        notes: [...notes],
        theme,
      }),
    [rayonKm, categories, type, origine, autourEnAttente, favoris, favorisSeulement, favorisParRaccourci, ini.favorisSeulement, avecOsm, visites, pasVisitees, carnetSeulement, notes, theme],
  )
  useEffect(() => {
    const texte = JSON.stringify(garde)
    if (texte === dejaGarde.current) return
    dejaGarde.current = texte
    stockage.garder(garde)
  }, [stockage, garde])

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
  const lienVersOsm =
    lienPartage && ficheOuverte !== undefined && texte === ficheOuverte && !fiches.some((b) => b.n === ficheOuverte)
  const cherchees = avecOsm || lienVersOsm ? toutes : fiches
  // Les deux nombres et leurs phrases suivent la règle des filtres (S468) :
  // l'accueil seul quand on ne cherche qu'à boire sur place.
  const accueilSeul = seulementSurPlace(categories)
  const jugeables = useMemo(() => jugeablesCeWeekEnd(cherchees, joursWeekEnd, categories), [cherchees, joursWeekEnd, categories])
  // Lu seulement filtres dépliés : replié, ce nombre ne se voit pas, et il
  // se recalculerait chaque minute pour rien (revue adverse S436).
  const jugeablesALHeure = useMemo(
    () => (filtresOuverts ? jugeablesMaintenant(cherchees, minute, categories) : 0),
    [filtresOuverts, cherchees, minute, categories],
  )
  const chercheesEnActivite = useMemo(() => fichesEnActivite(cherchees).length, [cherchees])

  const parDepartement = useMemo(() => compterParDepartement(cherchees), [cherchees])
  // Les nombres du menu suivent les filtres en cours (revue S27, fait en
  // S31). Un département à 0 reste dans le menu : le retirer aurait fait
  // tomber le choix au premier filtre décoché.
  const parDepartementFiltre = useMemo(
    () =>
      compterParDepartement(cherchees, {
        categories,
        ...(type === undefined ? {} : { type }),
        ...(favorisSeulement ? { seulement: new Set(favoris) } : {}),
        ...(exclure === undefined ? {} : { exclure }),
        ...(carnet === undefined ? {} : { carnet }),
        ...(weekEnd === undefined ? {} : { weekEnd }),
        ...(maintenant === undefined ? {} : { maintenant }),
      }),
    [cherchees, categories, type, favorisSeulement, favoris, exclure, carnet, weekEnd, maintenant],
  )
  // Un département qui n'a plus de brasserie (couche OSM décochée) tombe :
  // gardé, il filtrait la liste sans plus paraître dans le menu (revue S27).
  const departement =
    departementChoisi !== undefined && parDepartement.has(departementChoisi) ? departementChoisi : undefined
  // Le département que la recherche nomme, s'il n'est pas déjà choisi (S462).
  const departementNomme = departementTape(texte, parDepartement.keys())
  const departementCherche = departementNomme === departement ? undefined : departementNomme
  // Le département déjà choisi, retapé : son nom ne trouve aucune brasserie,
  // et le compte accusait les filtres (revues adverse et Marie, S462).
  const departementRetape = departementNomme !== undefined && departementNomme === departement ? departementNomme : undefined
  const [suggestion, setSuggestion] = useState<{ texte: string; n: number }>()
  // S441 (Chloé) : le nom exact d'une seule commune des fiches se propose
  // comme départ en un geste, sans passer par la liste des communes.
  const communesDesFiches = useMemo(() => communesConnues(fiches), [fiches])
  // « Lille 59 » aussi : le département tapé départage, même si aucune commune ne commence par ce texte.
  const exacte = origine.type === 'brignais' && normaliser(texte).length >= 3 ? communeExacte(communesDesFiches, texte) : undefined
  const partirDe = (c: NonNullable<typeof exacte>) => {
    const [nom = c.nom, dep = ''] = c.cle.split('|')
    setTexte('')
    // Tout de suite, depuis le milieu des fiches de la commune : la liste
    // change au geste. Puis le point de la liste des communes de France,
    // comme « Une commune », si son fichier vient ET si ce départ est encore
    // celui-là : une réponse tardive n'écrase pas un geste fait entre-temps
    // (revue adverse S441 ; même règle que la localisation, S21).
    choisirOrigine(origineDeCommune(c))
    focusApresGeste(recherche.current)
    void communeDuDepartement(nom, dep).then((trouvee) => {
      if (trouvee === undefined) return
      setOrigine((o) => (o.type === 'commune' && o.cle === c.cle ? { ...o, point: { lat: trouvee[2], lon: trouvee[3] } } : o))
    })
  }
  // Un nom de ville tapé dans la recherche de brasseries (S295, S437) :
  // tant qu'aucun départ n'est choisi, et à partir de trois lettres.
  const texteCompare = normaliser(texte)
  const peutProposerUnDepart = origine.type === 'brignais' && texteCompare.length >= 3
  // Les communes des brasseries cherchées, couche OpenStreetMap comprise :
  // « Quimper » n'a pas de fiche vérifiée, Quimperlé a un point (#463).
  const communeDUneBrasserie = peutProposerUnDepart && cherchees.some((b) => normaliser(b.c).startsWith(texteCompare))
  const criteres = useMemo<Criteres>(
    () => ({
      origine: origine.point,
      rayonKm,
      texte,
      categories,
      ...(type === undefined ? {} : { type }),
      ...(favorisSeulement ? { seulement: ensembleFavoris } : {}),
      ...(exclure === undefined ? {} : { exclure }),
      ...(carnet === undefined ? {} : { carnet }),
      ...(departement === undefined ? {} : { departement }),
      ...(weekEnd === undefined ? {} : { weekEnd }),
      ...(maintenant === undefined ? {} : { maintenant }),
    }),
    [origine, rayonKm, texte, categories, type, favorisSeulement, ensembleFavoris, exclure, carnet, departement, weekEnd, maintenant],
  )
  const resultats = useMemo(() => rechercher(cherchees, criteres), [cherchees, criteres])
  const listeApresFiltre = useListeApresFiltre(
    useMemo(() => resultats.map((r) => r.brasserie.n).join('\n'), [resultats]),
    barre,
  )
  // La fiche ouverte sort de la liste (recherche, filtre, favori retiré) :
  // elle se referme pour de bon, et son entrée d'historique part avec
  // elle. Sinon « retour » ne refermait plus rien de visible (revue adverse
  // et Inès, S435). Seulement pour une fiche ouverte ici : un lien partagé
  // garde sa fiche le temps que la suite des fiches arrive (S294).
  const selectionSortie = selection !== null && !resultats.some((r) => r.brasserie.n === selection)
  useEffect(() => {
    // Reculer suffit : `popstate`, plus haut, referme la fiche.
    if (
      selectionSortie &&
      ficheDeLEtat(window.history.state) !== undefined &&
      ficheDuLien(window.location.hash) === undefined
    )
      window.history.back()
  }, [selectionSortie])
  // Liste vide : le texte est peut-être une ville sans aucune brasserie
  // (« Vannes »). Le fichier des communes de France, le même pour tous et
  // gardé d'avance par le service worker, n'est lu que dans ce cas : un nom
  // de brasserie trouvé ne le fait pas demander (S437).
  // Tant que les fiches ou la couche arrivent, la liste n'est pas encore
  // « vide » : un nom de brasserie d'une autre région faisait lire le
  // fichier sur une connexion lente (revue adverse S437).
  const chercherEnFrance =
    peutProposerUnDepart &&
    !communeDUneBrasserie &&
    resultats.length === 0 &&
    suite.etat !== 'attente' &&
    osm.etat !== 'attente'
  const [communesFrance, setCommunesFrance] = useState<readonly CommuneIndexee[]>()
  useEffect(() => {
    if (!chercherEnFrance || communesFrance !== undefined) return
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
  }, [chercherEnFrance, communesFrance])
  const communeDeFrance = useMemo(
    () => chercherEnFrance && communesFrance !== undefined && communeCommencePar(communesFrance, texte),
    [chercherEnFrance, communesFrance, texte],
  )
  const communeTapee = communeDUneBrasserie || communeDeFrance
  // Pas `criteres` en entier : marquer une visite change `exclure`, mettre
  // en favori change `seulement`, et l'annonce de ce geste s'effaçait aussitôt.
  const signatureCriteres = JSON.stringify([origine, rayonKm, texte, categories, type, favorisSeulement, pasVisitees, carnetSeulement, departement, weekEnd, ouvertesMaintenant, avecOsm])
  const annonceVisible = annonce.criteres === undefined || annonce.criteres === signatureCriteres
  // La liste serait-elle vide aussi sans « ouvertes ce week-end », ou sans
  // le carnet ? Alors ce n'est pas lui qu'il faut accuser (A11, S315).
  // Calculé seulement quand la liste est vide.
  const videSansWeekEnd = useMemo(
    () => resultats.length === 0 && criteres.weekEnd !== undefined && videAussiSans(cherchees, criteres, 'weekEnd'),
    [resultats, cherchees, criteres],
  )
  const videSansMaintenant = useMemo(
    // Sans le week-end non plus : les deux cochés, chacun suffisant à vider
    // la liste, aucun n'était nommé (revue adverse S436).
    () => {
      if (resultats.length > 0 || criteres.maintenant === undefined) return false
      const sansWeekEnd: Criteres = { ...criteres }
      delete sansWeekEnd.weekEnd
      return videAussiSans(cherchees, sansWeekEnd, 'maintenant')
    },
    [resultats, cherchees, criteres],
  )
  // Dans un département, les mots tapés qui vident la liste à eux seuls (S481).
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

  // Ma tournée (S27) : les favoris encore présents, de proche en proche. Pas
  // de tournée sans toutes les fiches : les favoris de la suite en seraient
  // absents, sans le dire (S294, revue adverse).
  // Les mêmes fiches pour le texte à partager (S482).
  const fichesFavorites = useMemo(
    () => (suite.etat === 'pret' ? fichesEnActivite(toutes).filter((b) => ensembleFavoris.has(b.n)) : []),
    [toutes, ensembleFavoris, suite.etat],
  )
  const tournee = useMemo(() => {
    const etapes = fichesFavorites
    const ordre = ordonnerTournee(etapes, origine.point)
    return {
      etapes: ordre.map((b) => b.n),
      // Pour l'image à partager (S34) : nom et commune, rien du départ.
      image: ordre.map((b) => ({ nom: b.n, commune: b.c, departement: b.d })),
      lien: lienTournee(ordre),
      total: etapes.length,
    }
  }, [fichesFavorites, origine])
  const partout = rechercherPartout({ texte, ...(departement === undefined ? {} : { departement }), ...(carnet === undefined ? {} : { carnet }) })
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
  const etatFiltres: EtatFiltres = {
    categories,
    favorisSeulement,
    sansOsm: osm.etat === 'pret' && !avecOsm,
    pasVisitees,
    carnetSeulement,
    ceWeekEnd,
    ouvertesMaintenant,
    ...(departement === undefined ? {} : { departement }),
    ...(type === undefined ? {} : { type }),
  }

  const basculerUnFavori = (nom: string) => {
    const retrait = favoris.includes(nom)
    setFavoris((avant) => basculerFavori(avant, nom))
    if (!retrait) stockage.proteger()
    setAnnonce(retrait ? t('« {nom} » retirée de vos favoris.', { nom }) : t('« {nom} » ajoutée à vos favoris.', { nom }), signatureCriteres)
    // Retirée en mode « seulement mes favoris », la ligne disparaît avec le
    // focus dedans : sa voisine sert de repli, la suivante d'abord.
    if (retrait && favorisSeulement) {
      const ouverte = document.querySelector('[data-testid="liste"] li.ouverte')
      const voisine = (ouverte?.nextElementSibling ?? ouverte?.previousElementSibling)?.querySelector<HTMLButtonElement>(':scope > .ligne')
      focusApresGeste(voisine)
    }
  }

  /**
   * Les réglages par défaut, sans réécrire le stockage (vide). Sert à
   * l'effacement ici et à celui fait dans un autre onglet : sans cela,
   * l'autre onglet réécrivait ses réglages et défaisait l'effacement (revue
   * adverse S24).
   */
  const remettreAZero = useCallback(() => {
    const d = PREFERENCES_DEFAUT
    dejaGarde.current = JSON.stringify(versStockage(d))
    tenirPourPartage(d)
    setRayonKm(d.rayonKm)
    setCategories(d.categories)
    setType(d.type)
    setOrigine(origineDesPreferences(d.depart, COMMUNES))
    setAutourEnAttente(false)
    setFavoris(d.favoris)
    setFavorisSeulement(d.favorisSeulement)
    setAvecOsm(d.avecOsm)
    setVisites(d.visites)
    setPasVisitees(d.pasVisitees)
    setCarnetSeulement(d.carnetSeulement)
    setNotes(d.notes)
    setTheme(d.theme)
    // Sinon la vue « Mes favoris » réécrivait sa valeur de départ par-dessus l'effacement (A13).
    setFavorisParRaccourci(false)
  }, [tenirPourPartage])
  useEffect(() => {
    remettreAZeroRef.current = remettreAZero
  }, [remettreAZero])

  const toutEffacer = () => {
    // L'un après l'autre : si seul le fond de carte résiste, la phrase dit ce
    // qui a été effacé, au lieu de « rien n'a changé » (A12).
    stockage
      .effacer()
      .then(() => {
        remettreAZero()
        annoncerEffacement()
        return oublierLesTuiles().then(
          () => {
            setAnnonce(t('Favoris, carnet, notes, réglages et fond de carte gardé effacés de cet appareil.'))
          },
          () => {
            setAnnonce(t('Favoris, carnet, notes et réglages effacés de cet appareil ; le fond de carte gardé n’a pas pu l’être : recommencez l’effacement.'))
          },
        )
      })
      .catch(() => {
        setAnnonce(t('L’effacement a échoué : rien n’a changé. Réessayez.'))
      })
  }

  const basculerUneVisite = (nom: string) => {
    const retrait = visites.some((v) => v.nom === nom)
    setVisites((avant) => basculerVisite(avant, nom, dateDuJour(new Date())))
    if (!retrait) stockage.proteger()
    setAnnonce(retrait ? t('« {nom} » retirée de votre carnet.', { nom }) : t('« {nom} » notée comme visitée.', { nom }), signatureCriteres)
  }

  const retirerOrphelins = () => {
    setFavoris((avant) => avant.filter((f) => nomsConnus.has(f)))
  }
  const retirerCarnetOrphelins = () => {
    setVisites((avant) => avant.filter((v) => nomsConnus.has(v.nom)))
    setNotes((avant) => avant.filter((n) => nomsConnus.has(n.nom)))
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
    const d = PREFERENCES_DEFAUT
    setDepartement(undefined)
    setCategories(d.categories)
    setType(d.type)
    setFavorisSeulement(d.favorisSeulement)
    setFavorisParRaccourci(false)
    setAvecOsm(d.avecOsm)
    setPasVisitees(d.pasVisitees)
    setCarnetSeulement(d.carnetSeulement)
    setCeWeekEnd(false)
    setOuvertesMaintenant(false)
  }
  // L'écran « Mon carnet » (S495) : tout ce qui est gardé, couche OSM
  // comprise, une fois toutes les fiches arrivées.
  const entreesCarnet = useMemo(() => entreesDuCarnet(favoris, visites, notes, toutes), [favoris, visites, notes, toutes])
  /**
   * « Voir la fiche » depuis le carnet : son nom va dans la recherche, ce qui
   * lève le rayon (`rechercherPartout`) et dit à l'écran pourquoi la liste
   * est courte. Si un filtre la cache encore, les filtres sont levés, et dits.
   */
  const voirDepuisLeCarnet = (nom: string) => {
    const fiche = toutes.find((b) => b.n === nom)
    if (fiche === undefined) return
    const cachee = raisonsDEcart(fiche, { ...criteres, texte: nom }).length > 0 || !cherchees.includes(fiche)
    if (cachee) {
      leverLesFiltres()
      setAnnonce(t('Filtres levés pour montrer {nom}.', { nom }))
    }
    setLienPartage(false)
    setTexte(nom)
    versLaFiche(nom)
    setSelection(nom)
    setFocaliser((n) => n + 1)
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
    const titre = document.getElementById(id)
    titre?.parentElement?.scrollIntoView({ block: 'start' })
    titre?.focus({ preventScroll: true })
  }

  return (
    // `data-suite` : l'état de la suite des fiches (S294), lu par les tests
    // qui doivent la savoir arrivée avant de lire la liste.
    <div className="page" data-suite={suite.etat} data-ecran={telephone ? ecran : undefined}>
      {/* S391 (#338, audit du 02/12) : 24 arrêts de tabulation séparaient le
          haut de la page de la première brasserie. Premier élément
          focalisable, peint au focus seulement. */}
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
      <header className="entete">
        <div className="marque">
          {/* Le logo en ligne, pour que sa mousse monte une fois à l'ouverture
              (S33). Décoratif : le titre dit déjà le nom. Mêmes tracés que
              `public/icon.svg`. */}
          <svg className="logo" viewBox="0 0 512 512" width={48} height={48} aria-hidden="true" focusable="false">
            <rect width="512" height="512" rx="96" fill="#1e2b23" />
            <path d="M150 170h170v210a40 40 0 0 1-40 40h-90a40 40 0 0 1-40-40z" fill="#e8a33d" />
            <path
              d="M320 210h40a40 40 0 0 1 40 40v50a40 40 0 0 1-40 40h-40v-30h35a15 15 0 0 0 15-15v-40a15 15 0 0 0-15-15h-35z"
              fill="#e8a33d"
            />
            <path className="mousse" d="M140 175c0-40 30-65 65-60 15-30 70-35 90-5 35-5 55 25 45 65z" fill="#faf7f2" />
          </svg>
          <h1>Mousse de Poche</h1>
        </div>
        <p className="sous-titre">{t('Les brasseries artisanales autour de vous, et ce qu’on peut y faire.')}</p>
        <Installer />
      </header>

      <MiseAJour />
      {!enLigne && (
        <p className="bandeau-hors-ligne" role="status" data-testid="hors-ligne">
          {t('Hors connexion : toutes les fiches restent consultables. La carte n’affiche que les zones déjà vues.')}
        </p>
      )}

      {/* Les trois écrans du téléphone (S495). Des boutons dans une
          navigation, pas des onglets ARIA : `aria-current` dit lequel est
          montré. */}
      {telephone && (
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
                montrer(e)
              }}
              data-testid={`ecran-${e}`}
            >
              <Icone nom={icone} />
              {libelle}
            </button>
          ))}
        </nav>
      )}
      <main>
      <section className="filtres" aria-labelledby="titre-filtres" hidden={cache('liste')} onChange={listeApresFiltre} onClick={listeApresFiltre}>
        {/* Titres pour naviguer au lecteur d'écran, invisibles à l'œil : la
            page n'en avait qu'un, le h1 (revue Inès S18). */}
        <h2 id="titre-filtres" className="lecteur-seul">
          {t('Rechercher et filtrer')}
        </h2>
        <PointDeDepart
          origine={origine}
          onChange={(o) => {
            // La ville tapée dans la recherche vient d'être prise pour
            // départ : la garder dans la recherche laissait la liste vide
            // (« Vannes ») ou réduite à une ligne (revue adverse S437).
            if (suggestion !== undefined && o.type !== 'brignais' && texte.trim() === suggestion.texte) setTexte('')
            choisirOrigine(o)
          }}
          relocaliser={ini.depart.type === 'autour'}
          demander={raccourci === 'autour'}
          suggestion={suggestion}
        />

        <div className="recherche-et-proposition">
        <label className="champ">
          {/* « Chercher une brasserie » : à côté du champ de départ, « Nom ou
              commune » se confondait avec lui (revue globale S22). */}
          <span>{t('Chercher une brasserie (nom ou commune)')}</span>
          <input
            type="search"
            value={texte}
            onChange={(e) => {
              setTexte(e.target.value)
            }}
            placeholder={t('ex. Lille, Quimper, Ninkasi…')}
            ref={recherche}
            data-testid="recherche"
          />
        </label>
        {/* « Lyon » tapé ici gardait Brignais comme départ, un nom que la
            personne ne connaît pas (S295, Marie). Si le texte commence le
            nom d'une commune, on propose d'en partir (S437) ; le choix exact
            se fait dans la liste des communes. */}
        {/* La région existe avant la proposition : elle arrive après la
            lecture du fichier, donc après « Aucune brasserie ne
            correspond », et un lecteur d'écran ne l'apprenait pas (revue
            adverse S437). */}
        <div role="status" className="proposition-depart">
          {/* S462 (#478) : « Ardèche » ou « 56 » ne donnaient que « Aucune
              brasserie ne correspond », le filtre étant replié plus bas. */}
          {departementCherche !== undefined && (
            <div className="champ-aide" data-testid="departement-tape">
              <div className="depart-actions">
                {/* Un seul bouton plein : quand le texte est aussi une commune
                    (« Paris », « Vienne »), « Partir de… » le garde. */}
                <button
                  type="button"
                  className={exacte === undefined ? 'bouton-principal' : undefined}
                  onClick={() => {
                    setDepartement(departementCherche)
                    setTexte('')
                    // Le bouton disparaît : le focus revient à la recherche.
                    focusApresGeste(recherche.current)
                  }}
                  data-testid="voir-departement"
                >
                  {t('Voir le département {dep}', { dep: libelleDepartement(departementCherche) })}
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
          {(communeTapee || exacte !== undefined) && (
          <div className="champ-aide" data-testid="compter-depuis">
            <p>{t('Les distances sont comptées depuis {origine}.', { origine: libelleOrigine(origine) })}</p>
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
                  {t('Partir de {commune}', { commune: libelleOrigine(origineDeCommune(exacte)) })}
                </button>
              )}
              {/* Gardé à côté : une autre commune de France peut porter ce nom (revue adverse S441). */}
              <button
                type="button"
                onClick={() => {
                  setSuggestion((avant) => ({ texte: texte.trim(), n: (avant?.n ?? 0) + 1 }))
                }}
              >
                {exacte === undefined
                  ? t('Compter depuis « {commune} »', { commune: texte.trim() })
                  : t('Une autre commune nommée « {commune} »', { commune: texte.trim() })}
              </button>
            </div>
          </div>
        )}
        </div>
        </div>
        {/* Arrivée par un lien partagé : le nom reste dans la recherche, et
            rien ne disait de l'effacer pour revenir à la liste autour du
            départ (revue S27, fait en S31). */}
        {lienPartage && ficheOuverte !== undefined && texte === ficheOuverte && (
          <div className="champ-aide" data-testid="lien-partage-aide">
            <p>{t('Fiche ouverte depuis un lien partagé.')}</p>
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
                  focusApresGeste(recherche.current)
                }}
                data-testid="effacer-recherche"
              >
                {t('Voir les brasseries autour du départ')}
              </button>
            </div>
          </div>
        )}

        <label className="champ">
          <span>
            {t('Distance maximale depuis {origine} :', { origine: libelleOrigine(origine) })} <strong>{rayonKm} km</strong>
          </span>
          <input
            type="range"
            min={RAYON.min}
            max={RAYON.max}
            step={RAYON.pas}
            value={rayonKm}
            onChange={(e) => {
              setRayonKm(Number(e.target.value))
            }}
            // La valeur lue avec son unité : « 30 » seul ne disait pas quoi
            // (revue Inès S18).
            aria-valuetext={`${String(rayonKm)} km`}
            data-testid="rayon"
          />
        </label>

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
            {/* Parcourir un département (S27 ; idée vue sur biere-tourisme.fr) :
                découvrir une région sans donner sa position. */}
            <label className="champ">
              <span>{t('Ou parcourir un département')}</span>
              <select
                value={departement ?? ''}
                onChange={(e) => {
                  setDepartement(e.target.value === '' ? undefined : e.target.value)
                }}
                data-testid="departement"
              >
                <option value="">{t('Non : autour du point de départ')}</option>
                {[...parDepartement.entries()]
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([code]) => (
                    <option key={code} value={code}>
                      {libelleDepartement(code)} ({parDepartementFiltre.get(code) ?? 0})
                    </option>
                  ))}
              </select>
            </label>

            <fieldset className="categories">
              <legend>{t('Ce qu’on peut y faire')}</legend>
              {/* Deux raccourcis (S400, #347) : un geste au lieu de décocher
                  trois cases. Leur contenu vient des noms des catégories. */}
              <div className="raccourcis-categories">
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
              {/* Ce que le raccourci laisse de côté se dit (persona Cédric,
                  S400) : les fiches « À confirmer », dont tous les points
                  OpenStreetMap, ne disent pas encore ce qu'on peut y faire. */}
              {!categories.includes(0) && (
                <p className="champ-aide raccourci-note" data-testid="categories-sans-a-confirmer">
                  {t('Les fiches « À confirmer », dont celles d’OpenStreetMap, ne sont pas montrées.')}
                </p>
              )}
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
              {/* S70 : dans la grille des cases, sur une ligne entière comme
                  la couche OSM (son aide est longue) : un bloc à part
                  repoussait la liste sous le premier écran d'ordinateur
                  (porte, 827 px pour 800). */}
              {/* S436 : le jumeau du jour, avant celui du week-end. */}
              <label className="case case-large" data-testid="filtre-maintenant">
                <input
                  type="checkbox"
                  checked={ouvertesMaintenant}
                  onChange={(e) => {
                    setInstantJuge(minute)
                    setOuvertesMaintenant(e.target.checked)
                  }}
                  data-testid="maintenant"
                />
                <span>
                  {t('Ouvertes maintenant')}
                  {/* Combien ce filtre peut juger : une fiche muette sur
                      cette heure ne doit pas passer pour fermée. */}
                  <span className="fiche-aide" data-testid="maintenant-aide">
                    {accueilSeul
                      ? t('Seules {n} brasseries sur {total} disent si leur accueil est ouvert à cette heure.', {
                          n: jugeablesALHeure,
                          total: chercheesEnActivite,
                        })
                      : t('Seules {n} brasseries sur {total} disent si elles sont ouvertes à cette heure.', {
                          n: jugeablesALHeure,
                          total: chercheesEnActivite,
                        })}
                  </span>
                </span>
              </label>
              <label className="case case-large" data-testid="filtre-week-end">
                <input
                  type="checkbox"
                  checked={ceWeekEnd}
                  onChange={(e) => {
                    setCeWeekEnd(e.target.checked)
                  }}
                  data-testid="week-end"
                />
                <span>
                  {t('Ouvertes ce week-end')}
                  {/* Combien ce filtre peut juger : une fiche muette sur le
                      week-end ne doit pas passer pour fermée (S70). */}
                  <span className="fiche-aide" data-testid="week-end-aide">
                    {accueilSeul
                      ? t('Seules {n} brasseries sur {total} disent leurs horaires d’accueil du week-end.', {
                          n: jugeables,
                          total: chercheesEnActivite,
                        })
                      : t('Seules {n} brasseries sur {total} disent leurs horaires du week-end.', {
                          n: jugeables,
                          total: chercheesEnActivite,
                        })}
                  </span>
                </span>
              </label>
            </fieldset>

            <FiltreType
              nbParType={nbParType}
              nbRenseignees={nbRenseignees}
              nbFiches={fiches.length}
              valeur={type}
              onChange={setType}
            />

            <MesFavoris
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
              onCarnet={telephone ? undefined : () => { allerA('titre-carnet') }}
            />
          </div>
        </details>
        {/* S393 (#335) : les filtres sont gardés d'une visite à l'autre ; un
            geste les lève tous, sans toucher au carnet, au départ ni à la
            distance. Hors du repli, pour qu'on le voie replié. */}
        {filtresActifs(etatFiltres).length > 0 && (
          <button
            type="button"
            className="tout-afficher"
            onClick={() => {
              leverLesFiltres()
              // Le bouton disparaît sous le focus : il va au compte, qui dit le
              // nouveau nombre (revue adverse S393, WCAG 2.4.3 ; comme S319).
              focusApresGeste(null)
            }}
            data-testid="tout-afficher"
          >
            {t('Tout afficher')}
          </button>
        )}
      </section>

      {/* Rien à portée (depuis Lille) : où est la plus proche, et ce que
          couvre le fichier, plutôt qu'une liste vide (revue globale S22). */}
      {/* Sans la suite, les fiches ne sont que celles de la région : « la plus
          proche » et le nombre de départements seraient faux (revue adverse du 21/10). */}
      {resultats.length === 0 && !favorisSeulement && !partout && suite.etat === 'pret' && (() => {
        const p = plusProche(cherchees, origine.point, criteres)
        // S394 (#337) : un geste plutôt que la liste des codes de département.
        const elargirA = p === undefined ? undefined : rayonPourInclure(p.distanceKm)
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
              {t('Les fiches vérifiées couvrent {n} départements', { n: departements.length })}
              {osm.etat === 'pret'
                ? t(' ; ailleurs, {n} brasseries repérées sur OpenStreetMap, à confirmer.', { n: osm.brasseries.length })
                : '.'}
            </p>
            {elargirA !== undefined && elargirA > rayonKm && (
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
          </div>
        )
      })()}
      {suite.etat === 'echec' && (
        <div className="champ-aide" role="status" data-testid="suite-absente">
          <p>
            {t('Les fiches vérifiées hors d’Auvergne-Rhône-Alpes n’ont pas pu se charger (connexion ?) : seules celles de la région sont là.')}
          </p>
          <div className="depart-actions">
            <button
              type="button"
              onClick={() => {
                window.location.reload()
              }}
            >
              {t('Recharger la page')}
            </button>
          </div>
        </div>
      )}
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
                window.location.reload()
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
      {type !== undefined && (
        <p className="champ-aide" data-testid="type-actif">
          {t('Filtre par type : seules les {n} fiches dont les bières sont renseignées, sur {total}, peuvent apparaître.', {
            n: nbRenseignees,
            total: fiches.length,
          })}
        </p>
      )}
      {caches.length > 0 && (
        <p className="champ-aide" data-testid="favoris-caches">
          {caches.length === 1
            ? t('Un favori n’est pas dans la liste : {liste}.', { liste: listeCourte(caches) })
            : t('{n} favoris ne sont pas dans la liste : {liste}.', {
                n: caches.length,
                liste: listeCourte(caches),
              })}
        </p>
      )}
      {fermes.length > 0 && (
        <p className="champ-aide" data-testid="favoris-fermes">
          {fermes.length === 1
            ? t('Un favori est fermé : {nom}. Il ne paraît plus dans la liste autour du départ ni dans la tournée ; son nom tapé dans la recherche rouvre sa fiche.', { nom: fermes[0] ?? '' })
            : t('{n} favoris sont fermés : {liste}. Ils ne paraissent plus dans la liste autour du départ ni dans la tournée ; leur nom tapé dans la recherche rouvre leur fiche.', { n: fermes.length, liste: listeCourte(fermes) })}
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
            selection={selection}
            focaliser={focaliser}
            versYAller={versYAller}
            favoris={ensembleFavoris}
            onBasculerFavori={basculerUnFavori}
            visites={datesDeVisite}
            onBasculerVisite={basculerUneVisite}
            notes={textesDeNote}
            onEcrireNote={(nom, texte) => {
              setNotes((avant) => ecrireNote(avant, nom, texte))
              if (texte.trim() !== '') stockage.proteger()
            }}
            onImprimer={(b) => {
              setAffichette((avant) => ({ brasserie: b, n: (avant?.n ?? 0) + 1 }))
            }}
            onChoisir={(nom) => {
              // Un second toucher sur la ligne ouverte la referme.
              setSelection((avant) => (avant === nom ? null : nom))
            }}
          />
        </div>
        <div className="carte-conteneur" hidden={cache('carte')}>
          <h2 id="titre-carte" className="lecteur-seul" tabIndex={-1} ref={titreCarte}>
            {t('Carte')}
          </h2>
          <CarteDifferee
            resultats={resultats}
            cadrerSurResultats={partout && resultats.length > 0}
            origine={origine.point}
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
      <div hidden={cache('carnet')}>
        <MonCarnet
          entrees={entreesCarnet}
          // Un chargement en échec n'attend plus rien : sinon « Votre carnet arrive… » restait pour toujours.
          pret={suite.etat !== 'attente' && osm.etat !== 'attente'}
          titre={titreCarnet}
          onListe={telephone ? () => { montrer('liste') } : undefined}
          onVoir={voirDepuisLeCarnet}
        >
          <CarnetGarde
            orphelins={orphelins}
            onRetirerOrphelins={retirerOrphelins}
            carnetOrphelins={carnetOrphelins}
            onRetirerCarnetOrphelins={retirerCarnetOrphelins}
            stockageDisponible={stockage.disponible}
            versionFuture={stockage.versionFuture}
            onEffacer={toutEffacer}
            tournee={tournee}
            fichesFavorites={fichesFavorites}
          >
            {/* Changer d'appareil (S37) : un fichier, aucun serveur. Replié
                avec ce qui est gardé : ouvert, il repoussait la liste sous
                le premier écran d'ordinateur (porte, 904 px pour 800). */}
            <Sauvegarde
              actuelles={garde}
              onReprendre={(p) => {
                setFavoris(p.favoris)
                setVisites(p.visites)
                setNotes(p.notes)
                if (aDesDonneesPersonnelles(p)) stockage.proteger()
              }}
            />
          </CarnetGarde>
        </MonCarnet>
      </div>
      {/* La barre collée en bas (S29) : le compte, et le bouton qui mène à
          la carte ou en revient. En fin de zone principale, elle colle
          pendant toute la lecture, filtres, liste et carte : placée avant la
          liste, elle partait avec le défilement (revue adverse S29). */}
      <div className="barre-compte" ref={barre} data-annonce={annonce.texte !== '' && annonceVisible ? '' : undefined}>
        <p className="compte" role="status" data-testid="compte" ref={compte} tabIndex={-1}>
          {annonce.texte !== '' && annonceVisible && <span key={annonce.n} data-testid="annonce">{annonce.texte} </span>}
          {/* Le compte de la liste, à part de l'annonce : sur « Mon carnet », seule l'annonce se montre (S495). */}
          <span className="compte-nombre">
          {texteDuCompte(
            suite.etat === 'attente',
            resultats.length,
            rayonKm,
            // S441 (Chloé) : Brignais n'a pas été choisi, le dire.
            origine.type === 'brignais' ? t('{origine} (départ par défaut)', { origine: libelleOrigine(origine) }) : libelleOrigine(origine),
            favorisSeulement,
            nbFavorisConnus,
            partout,
            departement,
            pasVisitees,
            ceWeekEnd,
            categories.length === 0,
            videSansWeekEnd,
            videSansCarnet,
            carnetSeulement,
            nbCarnet,
            videSansCarnetSeul,
            nbCarnetSansOsm,
            osm.brasseries.length,
            ouvertesMaintenant,
            videSansMaintenant,
            suite.etat === 'attente' && departementLie !== undefined && departementChoisi === departementLie,
            videParTexte,
            accueilSeul,
          )}
          {carnetSeulement && resultats.length > 0 ? ` ${phraseCarnetCacheParOsm(nbCarnetCacheParOsm)}` : ''}
          {pasVisitees && resultats.length > 0 ? ` ${t('(pas encore visitées)')}` : ''}
          </span>
        </p>
      </div>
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
      <footer className="pied">
        {/* Le thème au choix (S45) : gardé avec les réglages. */}
        <fieldset className="theme-choix" data-testid="theme">
          <legend>{t('Apparence')}</legend>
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
        </fieldset>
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
          {/* S381 : après la liste, séparé d'un filet (Emma). */}
          <MotDuMois mot={motDuMois} />
        </details>
        <p data-testid="etat-hors-ligne">
          {pretHorsLigne
            ? t('Prête pour une utilisation hors connexion sur cet appareil : fiches, liste, recherche de commune et carte déjà vue.')
            : t('Pas encore prête hors connexion : gardez la page ouverte un moment avec du réseau.')}
        </p>
        <p>
          {t('Distances à vol d’oiseau, depuis le point de chaque fiche. Sauf adresse vérifiée, ce point n’est pas l’adresse et peut en être à plusieurs kilomètres ; pour les fiches d’OpenStreetMap, c’est le point de la carte.')}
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
        <p data-testid="signaler-erreur-aide">
          {t('Une erreur sur une fiche ? Ouvrez-la dans la liste, puis, tout en bas, « D’où vient cette fiche, la signaler, l’imprimer ».')}
        </p>
        <p data-testid="signaler-absente">
          {t('Une brasserie manque ?')}{' '}
          <LienExterne href={lienAjout()}>
            {t('La signaler')}
          </LienExterne>{' '}
          {t('(sur GitHub, compte gratuit nécessaire, signalement public).')} {t(SANS_COMPTE)}{' '}
          {t(SUITE_SIGNALEMENT)}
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
