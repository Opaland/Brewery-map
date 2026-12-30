import { useEffect, useMemo, useState } from 'react'
import { communesDeFrance } from './communesFrance'
import { TYPES_BIERE, type TypeCherche } from './core/bieres'
import { communeCommencePar, communeDeBrasseries, DEBUTS_VAGUES, nomExact, type CommuneFrance, type CommuneIndexee } from './core/communes'
import { departementTape } from './core/departements'
import { communeExacte, communesConnues } from './core/origine'
import { RAYON, rayonPourInclure } from './core/preferences'
import { normaliser, rechercher, videParLeTexte, type Criteres, type Filtres } from './core/recherche'
import type { Brasserie } from './core/schema'
import { typeTape } from './core/styles-de-biere'
import type { LieuTape } from './core/tournures'

const SANS_LIEU: LieuTape = { formes: [], departement: false, sur: false }

/**
 * Ce que la recherche propose sous le champ : un départ, un département, une
 * région, un type, un texte corrigé (S810, #588 ; sorti d'`App.tsx`). Ici se
 * décide quoi proposer ; `PropositionsDepart` l'affiche, `App` fait les gestes.
 */
export function usePropositions({ texte, type, sansDep, fiches, nbParType, cherchees, filtres, criteres, departement, parDepartement, resultats, fichesEnAttente, coucheEnAttente }: {
  texte: string
  /** Le type du filtre en cours. */
  type: TypeCherche | undefined
  sansDep: boolean
  fiches: readonly Brasserie[]
  nbParType: ReadonlyMap<TypeCherche, number>
  /** Ce qui est cherché : les fiches, et la couche OpenStreetMap si elle est cochée. */
  cherchees: readonly Brasserie[]
  filtres: Filtres
  criteres: Criteres
  /** Le département qui filtre. */
  departement: string | undefined
  parDepartement: ReadonlyMap<string, number>
  /** Ce que la liste montre. */
  resultats: readonly unknown[]
  /** Vrai tant que la suite des fiches, ou la couche OpenStreetMap, n'est ni là ni en échec. */
  fichesEnAttente: boolean
  coucheEnAttente: boolean
}) {
  // S441 (Chloé) : le nom exact d'une seule commune des fiches se propose
  // comme départ en un geste, sans passer par la liste des communes.
  const communesDesFiches = useMemo(() => communesConnues(fiches), [fiches])
  // « Lille 59 » aussi : le département tapé départage, même si aucune commune ne commence par ce texte.
  const exacte = sansDep && normaliser(texte).length >= 3 ? communeExacte(communesDesFiches, texte) : undefined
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
    return r?.styleTape === true && r.style === undefined && fichesEnAttente ? undefined : r
  }, [propositions, texte, cherchees, filtres, fichesEnAttente])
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
    typeDuLieu !== undefined && departementNomme !== undefined && (fichesEnAttente || rechercher(cherchees, { ...criteres, texte: '', departement: departementNomme, type: typeDuLieu.type }).length > 0) ? typeDuLieu : undefined
  const departementCherche = departementNomme === departement && typeDuDepartement === undefined ? undefined : departementNomme
  // Le département déjà choisi, retapé : son nom ne trouve aucune brasserie,
  // et le compte accusait les filtres (revues adverse et Marie, S462).
  const departementRetape = departementNomme !== undefined && departementNomme === departement && departementCherche === undefined ? departementNomme : undefined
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
    if (propositions === undefined || resultats.length > 0 || fichesEnAttente || coucheEnAttente) return undefined
    if (departementNomme !== undefined || region !== undefined || !videParLeTexte(cherchees, criteres)) return undefined
    const lieu = criteres.departement === undefined ? cherchees : cherchees.filter((b) => b.d === criteres.departement)
    const corrige = propositions.texteProche(lieu, texte)
    return corrige !== undefined && rechercher(cherchees, { ...criteres, texte: corrige }).length > 0 ? corrige : undefined
  }, [propositions, resultats, fichesEnAttente, coucheEnAttente, cherchees, criteres, texte, departementNomme, region])
  const chercherEnFrance =
    peutProposerUnDepart &&
    !communeDUneBrasserie &&
    resultats.length === 0 &&
    !fichesEnAttente &&
    !coucheEnAttente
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
    !fichesEnAttente &&
    !coucheEnAttente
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

  return {
    exacte,
    typePropose,
    villeConnue,
    rienTrouve,
    typeDuLieu,
    region,
    typeDuDepartement,
    departementCherche,
    departementRetape,
    partoutEnFrance,
    communeTapee,
    communesProposees,
    proche,
    setTexteValide,
  }
}

export type Propositions = ReturnType<typeof usePropositions>
