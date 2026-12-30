import { t } from '../i18n'
import { distanceKm, formaterDistance, type Point } from './distance'
import type { TypeCherche } from './bieres'
import { typesCherches } from './styles-de-biere'
import { enActivite } from './activite'
import { departementDuMot } from './code-postal'
import { seulementSurPlace } from './categories'
import { jourFerie, nommerFerie } from './feries'
import { ceSoir, dateEnMots, jourDeParis, nomDuJour, ouvertLe, ouvertLeSoir, ouvertMaintenant, prochainJour, type MomentDuJour, type Ouverture } from './horaires'
import type { Brasserie, Categorie } from './schema'
import { seVisite } from './visite'

export interface Criteres {
  /**
   * D'où compter les distances. Absent : aucun départ n'est choisi (S488) ;
   * aucune distance n'est alors calculée ni dite, le rayon ne s'applique
   * pas, et la liste se range par nom.
   */
  origine: Point | undefined
  rayonKm: number
  /** Mots à trouver dans le nom ou la commune ; vide = tout. */
  texte: string
  categories: readonly Categorie[]
  /** Un type de bière proposé ; absent = tous. */
  type?: TypeCherche
  /** Ne garder que celles dont une page dit qu'elles se visitent (S415) ; absent = toutes. */
  seVisite?: boolean
  /** Ne garder que ces noms (« mes favoris seulement », S9) ; absent = tous. */
  seulement?: ReadonlySet<string>
  /** Écarter ces noms (« pas encore visitées », S35) ; absent = aucun. */
  exclure?: ReadonlySet<string>
  /** Ne garder que le carnet (« seulement visitées ou avec ma note », S350) ; absent = tous. */
  carnet?: ReadonlySet<string>
  /** Un département (« 73 ») : ses brasseries, à toute distance (S27). */
  departement?: string
  /**
   * « Quand ? » (S487, à la place des filtres « ce week-end », S70, et
   * « maintenant », S436) : le moment jugé ; absent = « peu importe ». Il
   * n'écarte que les brasseries dites fermées à ce moment, et range les
   * autres en groupes.
   */
  moment?: Moment
}

/** Le moment demandé (S487) : cet instant, ce soir, le prochain samedi ou dimanche. */
export type Moment = { quand: 'maintenant'; instant: Date } | MomentDuJour

/** Ce que la personne choisit sous « Quand ? » (S487) ; « tout » : peu importe. */
export type Quand = 'tout' | Moment['quand']
export const QUANDS: readonly Quand[] = ['tout', 'maintenant', 'soir', 'sam', 'dim']

/** Le moment que ce choix désigne à cet instant, à Paris ; aucun pour « peu importe ». */
export function momentDemande(quand: Quand, instant: Date): Moment | undefined {
  switch (quand) {
    case 'tout':
      return undefined
    case 'maintenant':
      return { quand, instant }
    case 'soir':
      return { quand, soir: ceSoir(instant) }
    default:
      return { quand, jour: prochainJour(instant, quand) }
  }
}

/**
 * Les groupes de la liste quand un moment est choisi (S487, choix de Cédric
 * du 26/12), dans l'ordre où ils se lisent.
 */
export const GROUPES = ['ouvertes', 'inconnus', 'a-confirmer', 'fermees'] as const
export type Groupe = (typeof GROUPES)[number]

/**
 * Sans départ choisi ni rien de cherché (S488, choix de Cédric du 26/12) :
 * l'écran ne montre que « Par où commencer ? », et `rechercher` ne rend
 * rien. Une seule fonction, lue par les deux (§4). « Cherché » : un mot, un
 * département, le carnet seul (`rechercherPartout`), ou les favoris seuls.
 */
export function sansDepartNiRecherche(criteres: Pick<Criteres, 'origine' | 'texte' | 'departement' | 'carnet' | 'seulement'>): boolean {
  return criteres.origine === undefined && !rechercherPartout(criteres) && criteres.seulement === undefined
}

/** Un résultat dont la distance est connue : il y a un départ. */
export type ResultatSitue = Resultat & { distanceKm: number }

export interface Resultat {
  brasserie: Brasserie
  /** Depuis le départ ; absente tant qu'aucun départ n'est choisi (S488). */
  distanceKm?: number
  /** Avec un moment seulement (S487). */
  groupe?: Groupe
}

/**
 * Forme comparable d'un texte : sans casse, sans accents, et sans la
 * ponctuation qui sépare les mots (tirets de « Soucieu-en-Jarrest »,
 * apostrophes droites ou typographiques).
 */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    // NFD ne décompose pas les ligatures : « baroeul » doit trouver
    // Marcq-en-Barœul, comme on l'écrit au clavier (S24).
    .replace(/œ/gu, 'oe')
    .replace(/æ/gu, 'ae')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export const APOSTROPHES = /['’]/gu

/**
 * Abréviations d'usage en toponymie française. Une liste fermée, pas un
 * seuil : elle ne change que les mots tapés, jamais les données.
 */
export const ABREVIATIONS: Readonly<Record<string, string>> = { st: 'saint', ste: 'sainte' }

/**
 * Seuls, ils ne nomment pas une commune : « la 42 » n'est pas La Talaudière.
 * Devant une commune et son numéro (« à Lyon 69 »), ils ne trient rien. Liste
 * fermée ; pas « près » : « près de Lyon 69 » propose d'en partir.
 */
const ARTICLES: ReadonlySet<string> = new Set(['le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'en', 'a', 'au', 'aux', 'dans', 'in', 'the'])
/** Devant une commune et son numéro, ils ne trient rien : « brasserie st etienne 42 » n'en montrait qu'une sur quatre (Marie, S773). Liste fermée. */
const METIER: ReadonlySet<string> = new Set(['brasserie', 'brasseries', 'microbrasserie', 'microbrasseries', 'biere', 'bieres', 'brewery', 'breweries'])

/** L'article d'un nom de commune, seul ou contracté : « du Mans » est Le Mans (S809). */
const ARTICLE_DU_NOM: Readonly<Record<string, string>> = { le: 'le', la: 'la', les: 'les', l: 'l', du: 'le', au: 'le', des: 'les', aux: 'les' }

/**
 * « Brasseries Lyon », « brasserie de Lyon » (S802, #595) : le lieu qui reste
 * sans le mot du métier, avec son article (« la Villette » n'est pas
 * Villette-d'Anthon, S809), puis sans. Vide si aucun mot du métier n'est tapé.
 */
export function apresLeMetier(mots: readonly string[]): [] | [lieu: string, nu: string] {
  const debut = mots.findIndex((mot) => !ARTICLES.has(mot) && !METIER.has(mot))
  if (debut < 0 || !mots.some((mot) => METIER.has(mot))) return []
  const nu = mots.slice(debut).filter((mot) => !METIER.has(mot)).map((mot) => ABREVIATIONS[mot] ?? mot).join(' ')
  // Collé au lieu : l'article de « les brasseries Lyon » est celui du métier.
  const article = ARTICLE_DU_NOM[mots[debut - 1] ?? '']
  return [article === undefined ? nu : `${article} ${nu}`, nu]
}

/** Le lieu ouvre-t-il le nom de cette commune, en mots entiers ? « Aix » ouvre Aix-les-Bains. */
export const ouvreLeNom = (lieu: string, commune: string): boolean => `${commune} `.startsWith(`${lieu} `)

/**
 * La forme normale, plus celle où les apostrophes sont collées (« Le
 * Brass'in » se trouve par « brassin » comme par « brass in » ; revue
 * adverse du 15/10). Une espace en tête : « commence un mot » s'y lit.
 */
const formes = (brut: string): string => ` ${normaliser(brut)} ${normaliser(brut.replace(APOSTROPHES, ''))}`

/**
 * La brasserie répond-elle à tous les mots tapés ? Dans son nom, un morceau de
 * mot suffit (« malt » trouve Archimalt). Dans sa commune, le texte commence
 * un mot (S608, #294) : « nice » trouvait Denicé, et « rennes » Varennes. Un
 * mot vaut tel quel, ou par sa forme développée (« st » → « saint »).
 *
 * « St etienne 42 », « Lyon 69003 » (S773, #578) : le nombre vaut aussi le
 * département de la brasserie, si un autre mot nomme sa commune. Seul, ou à
 * côté du nom (« brasserie 42 »), il reste un mot : la liste n'aurait montré
 * qu'une partie du département. Sans `d`, seuls le nom et la commune comptent.
 *
 * Sans numéro, le mot du métier tombe si le reste commence le nom de la
 * commune (S802). Pas « un de ses mots » : « Brasserie de la Loire » aurait
 * ramené toutes les communes « -sur-Loire ». Pour la même raison, à côté du mot
 * du métier, ce qui suit « sur » ou « lès » ne nomme pas seul la commune : au
 * singulier, « brasserie Lyon » montrait Chazelles-sur-Lyon (S809).
 */
export function repondAuxMots(brasserie: Pick<Brasserie, 'n' | 'c'> & { d?: string }, mots: readonly string[]): boolean {
  const nom = formes(brasserie.n)
  const commune = formes(brasserie.c)
  const ou = (mot: string, trouve: (m: string) => boolean) => trouve(mot) || trouve(ABREVIATIONS[mot] ?? mot)
  const dansLaCommune = (m: string) => commune.includes(` ${m}`)
  const nommeLaCommune = () => mots.some((mot) => !ARTICLES.has(mot) && !METIER.has(mot) && departementDuMot(mot) === undefined && ou(mot, dansLaCommune))
  const duDepartement = (mot: string) => brasserie.d !== undefined && departementDuMot(mot) === brasserie.d
  const communeEtNumero = () => mots.some(duDepartement) && nommeLaCommune()
  const nommeLeLieu = () => {
    const [lieu] = apresLeMetier(mots)
    return lieu !== undefined && [brasserie.c, brasserie.c.replace(APOSTROPHES, '')].some((c) => ouvreLeNom(lieu, normaliser(c)))
  }
  const nommeAutreChose = () => {
    if (!mots.some((mot) => METIER.has(mot))) return true
    const dits = mots.filter((mot) => !METIER.has(mot) && !ARTICLES.has(mot))
    const avant = commune.replace(/ (sur|les|lez) .*/, ' $1')
    return dits.length === 0 || dits.some((mot) => ou(mot, (m) => nom.includes(m) || avant.includes(` ${m}`)) || duDepartement(mot))
  }
  return (mots.every(
    (mot) =>
      ou(mot, (m) => nom.includes(m) || dansLaCommune(m)) ||
      // « brasseries de la Divatte » : au pluriel, le même nom (S809).
      (METIER.has(mot) && nom.includes(mot.replace(/s$/, ''))) ||
      ((duDepartement(mot) || METIER.has(mot) || ARTICLES.has(mot)) && communeEtNumero()),
  ) && nommeAutreChose()) || nommeLeLieu()
}

/**
 * Les brasseries qui répondent aux critères, de la plus proche à la plus
 * lointaine. 166 lignes : le calcul tient en une fraction de milliseconde, un
 * Web Worker n'apporterait que de la complexité (mesure dans docs/SPRINTS.md,
 * S2).
 */
/**
 * Un nom ou une commune tapés cherchent partout, sans le rayon (demande de
 * Cédric du 16/10 : « Je veux pouvoir chercher partout ») : chercher
 * « Ninkasi » depuis Brest doit le trouver. Le compte le dit (`core/compte.ts`).
 * Une seule fonction, lue par la recherche et par le compte (CLAUDE.md §4).
 */
/** Un nom tapé ou un département choisi cherche à toute distance. */
export function rechercherPartout(criteres: Pick<Criteres, 'texte' | 'departement' | 'carnet'>): boolean {
  // « Seulement les brasseries visitées ou avec ma note » (S350) retrouve le carnet entier : borné au
  // rayon, une visite lointaine comptait dans la case et manquait à la liste.
  return motsCherches(criteres.texte).length > 0 || criteres.departement !== undefined || criteres.carnet !== undefined
}

/**
 * Les mots tapés, sous forme comparable. Une ponctuation seule n'en donne
 * aucun : elle ne cherche rien et ne lève pas le rayon (revue globale S22).
 * L'apostrophe tapée est collée : « brass'in » cherche « brassin », que
 * `repondAuxMots` lit. La séparer en ferait un mot « in » trouvé partout.
 */
export function motsCherches(texte: string): string[] {
  return normaliser(texte.replace(APOSTROPHES, ''))
    .split(' ')
    .filter((m) => m !== '')
}

/**
 * La brasserie la plus proche du départ, sans regarder la distance ni le
 * texte : quand rien n'est à portée (depuis Lille), l'écran dit où est la
 * plus proche plutôt que « aucune » (revue globale S22). Elle passe les
 * filtres et n'est pas fermée : toutes catégories décochées, l'écran
 * nommait une brasserie que la liste ne pouvait pas montrer (revue globale
 * du 19/10, A6).
 */
export function plusProche(brasseries: readonly Brasserie[], origine: Point, filtres: Filtres): ResultatSitue | undefined {
  let meilleure: ResultatSitue | undefined
  for (const brasserie of brasseries) {
    if (!enActivite(brasserie) || !passeLesFiltres(brasserie, filtres)) continue
    const d = distanceKm(origine, brasserie)
    if (meilleure === undefined || d < meilleure.distanceKm) meilleure = { brasserie, distanceKm: d }
  }
  return meilleure
}

/** Les filtres qui ne dépendent ni du lieu ni du texte. */
export type Filtres = Pick<Criteres, 'categories' | 'type' | 'seVisite' | 'seulement' | 'exclure' | 'carnet' | 'moment'>

/**
 * Ce qui écarte une brasserie de la liste (S301, issue #53) : la liste dit
 * à Marie pourquoi un favori manque, plutôt que « la distance ou les
 * filtres ».
 */
export type Raison =
  | { type: 'categorie' }
  | { type: 'pas-favori' }
  | { type: 'visitee' }
  | { type: 'hors-carnet' }
  | { type: 'type' }
  | { type: 'visite-inconnue' }
  | { type: 'sans-visite' }
  | { type: 'departement' }
  | { type: 'fermee' }
  | { type: 'texte' }
  | { type: 'distance'; km: number; rayonKm: number }
  | { type: 'couche-osm' }
  // Un moment n'écarte que ce qui est dit fermé par ses horaires (S487) ;
  // une fiche fermée définitivement n'en est pas : voir `groupeAuMoment`. `accueil` : seul
  // l'accueil a été jugé (S468) ; le texte le dit, car la boutique de cette
  // fiche peut publier des heures ce jour-là.
  | { type: 'moment'; quand: Moment['quand']; motif: 'fermee'; accueil?: true }

/** Les raisons des filtres qui ne dépendent ni du lieu ni du texte. */
function raisonsDesFiltres(brasserie: Brasserie, f: Filtres): Raison[] {
  const raisons: Raison[] = []
  const { type } = f
  if (!f.categories.includes(brasserie.cat)) raisons.push({ type: 'categorie' })
  if (f.seulement !== undefined && !f.seulement.has(brasserie.n)) raisons.push({ type: 'pas-favori' })
  if (f.exclure?.has(brasserie.n) === true) raisons.push({ type: 'visitee' })
  if (f.carnet !== undefined && !f.carnet.has(brasserie.n)) raisons.push({ type: 'hors-carnet' })
  if (type !== undefined && !brasserie.beers.some((b) => typesCherches(b).includes(type))) raisons.push({ type: 'type' })
  if (f.seVisite === true && !seVisite(brasserie)) raisons.push({ type: brasserie.visite === undefined ? 'visite-inconnue' : 'sans-visite' })
  // Une fiche fermée définitivement n'est pas écartée par le moment : la
  // décision #35 la montre à qui la cherche par son nom, et le compte disait
  // d'elle « dite fermée samedi par ses horaires publiés », ce qui est faux
  // (relecture adverse S487). Elle a son groupe.
  if (f.moment !== undefined && enActivite(brasserie) && jugeAuMoment(brasserie, f.moment, f.categories) === 'fermee') {
    raisons.push({ type: 'moment', quand: f.moment.quand, motif: 'fermee', ...(naturesJugees(f.categories) === ACCUEIL_SEUL ? { accueil: true as const } : {}) })
  }
  return raisons
}

type Nature = 'accueil' | 'vente'
const DEUX_NATURES: readonly Nature[] = ['accueil', 'vente']
const ACCUEIL_SEUL: readonly Nature[] = ['accueil']

/**
 * Sur quoi le moment se juge (S468, #467, choix de Cédric du 26/12) :
 * l'accueil seul quand on ne cherche qu'à boire sur place, l'accueil ou la
 * vente sinon (S70).
 */
function naturesJugees(categories: readonly number[] | undefined): readonly Nature[] {
  return categories !== undefined && seulementSurPlace(categories) ? ACCUEIL_SEUL : DEUX_NATURES
}

/** Ce qu'une nature dit du moment, dans les mots d'`ouvertLe`. */
function ouvertureAuMoment(brasserie: Brasserie, moment: Moment, nature: Nature): Ouverture {
  switch (moment.quand) {
    case 'maintenant': {
      const { etat } = ouvertMaintenant(brasserie.horaires, moment.instant, nature, brasserie.d)
      return etat === 'ouvert' ? 'oui' : etat === 'ferme' ? 'non' : etat
    }
    case 'soir':
      return ouvertLeSoir(brasserie.horaires, moment.soir, nature, brasserie.d)
    default:
      return ouvertLe(brasserie.horaires, moment.jour, nature, brasserie.d)
  }
}

/**
 * Le seul juge des moments (S487 ; il reprend ceux de S70 et de S436). Ce
 * que les horaires publiés disent de ce moment, par l'accueil ou par la
 * vente (par l'accueil seul quand on ne cherche qu'à boire sur place, S468) :
 * « ouverte » si l'une des deux l'est, sous réserve comprise (la ligne et la
 * fiche disent la réserve, et l'écarter cachait des brasseries ouvertes) ;
 * « fermee » si l'une est dite fermée et qu'aucune n'est ouverte ;
 * « muette » quand rien de publié ne couvre ce moment (jour non dit, heures
 * non précisées, saison, grille passée : revue adverse S70) ;
 * « sans-horaires ». Une brasserie fermée définitivement est « fermee » :
 * ses anciens horaires ne l'ouvrent pas (S424 ; cherchée par son nom ou dans
 * le carnet, elle passait le filtre).
 */
export function jugeAuMoment(brasserie: Brasserie, moment: Moment, categories?: readonly number[]): 'ouverte' | 'fermee' | 'muette' | 'sans-horaires' {
  if (!enActivite(brasserie)) return 'fermee'
  if ((brasserie.horaires ?? []).length === 0) return 'sans-horaires'
  const lus = naturesJugees(categories).map((nature) => ouvertureAuMoment(brasserie, moment, nature))
  if (lus.some((o) => o === 'oui' || o === 'sous-reserve')) return 'ouverte'
  return lus.includes('non') ? 'fermee' : 'muette'
}

/**
 * Le groupe d'une brasserie que le moment garde (S487). Un « À confirmer »
 * va dans le sien quoi que disent ses horaires : rien n'établit encore ce
 * qu'on peut y faire, des heures publiées ne le changent pas (tranché à la
 * présentation, AGENTS.md §2 ; piste écartée : le ranger parmi les ouvertes,
 * avec son anneau).
 */
function groupeAuMoment(brasserie: Brasserie, moment: Moment, categories: readonly number[]): Groupe {
  // Fermée définitivement (cherchée par son nom ou dans le carnet, décision
  // #35) : à part et en dernier, quoi que disent sa catégorie et ses anciens
  // horaires.
  if (!enActivite(brasserie)) return 'fermees'
  if (brasserie.cat === 0) return 'a-confirmer'
  return jugeAuMoment(brasserie, moment, categories) === 'ouverte' ? 'ouvertes' : 'inconnus'
}

/**
 * Ce que le compte dit d'un moment (S487, CA8) : combien de résultats sont
 * rangés parmi les ouvertes, et combien d'« À confirmer » annoncent ouvrir
 * d'après le même juge. Ces derniers restent dans leur groupe, mais leur
 * ligne dit « Samedi : 15 h – 19 h » : sans eux, le compte disait « aucune
 * annoncée ouverte » juste au-dessus (relectures adverse, Inès et Hugo).
 */
export function ouvertesAuMoment(resultats: readonly Resultat[], criteres: Pick<Criteres, 'moment' | 'categories'>): { ouvertes: number; aConfirmer: number } {
  const { moment, categories } = criteres
  if (moment === undefined) return { ouvertes: 0, aConfirmer: 0 }
  return {
    ouvertes: resultats.filter((r) => r.groupe === 'ouvertes').length,
    aConfirmer: resultats.filter((r) => r.groupe === 'a-confirmer' && jugeAuMoment(r.brasserie, moment, categories) === 'ouverte').length,
  }
}

/**
 * Le titre d'un groupe de la liste (S487, CA6) : il nomme le moment, et le
 * jour en mots pour samedi et dimanche (« Ouvertes samedi 24 octobre » : le
 * jour même comme celui de la semaine suivante se lisent sans calcul).
 */
export function titreDuGroupe(groupe: Groupe, moment: Moment, lignes: readonly Resultat[] = []): string {
  if (groupe === 'inconnus') return t('Horaires inconnus pour ce moment')
  if (groupe === 'a-confirmer') return t('À confirmer')
  if (groupe === 'fermees') return t('Fermées définitivement')
  const titre = titreDuMoment(moment)
  // S743 (#552, 28/12) : une boutique sans bar, ou dont le bar est fermé à ce
  // moment, est sous ce titre pour sa vente seule : il le dit.
  return lignes.some((r) => !ouvreLeBar(r.brasserie, moment)) ? t('{titre}, accueil ou vente', { titre }) : titre
}

/** L'accueil est-il annoncé ouvert à ce moment, sous réserve comprise ? */
function ouvreLeBar(brasserie: Brasserie, moment: Moment): boolean {
  const o = ouvertureAuMoment(brasserie, moment, 'accueil')
  return o === 'oui' || o === 'sous-reserve'
}

function titreDuMoment(moment: Moment): string {
  switch (moment.quand) {
    case 'maintenant':
      return t('Ouvertes maintenant')
    case 'soir':
      // Avec sa date : après minuit, « ce soir » est le soir qui vient, et
      // rien ne le disait (Hugo, relecture S487).
      return t('Ouvertes ce soir, {jour} {date}', { jour: nomDuJour(moment.soir.jour.cle), date: dateEnMots(moment.soir.jour.mmjj) })
    case 'sam':
      return t('Ouvertes samedi {date}', { date: dateEnMots(moment.jour.mmjj) })
    case 'dim':
      return t('Ouvertes dimanche {date}', { date: dateEnMots(moment.jour.mmjj) })
  }
}

/**
 * La phrase en tête des ouvertes un jour férié (S744, #552, 28/12) : leurs
 * « sous réserve » viennent de là, et la ligne ne le dit pas. Le férié se lit
 * par brasserie (26 décembre et Vendredi saint en Alsace-Moselle) ; pour
 * « maintenant », c'est celui qui met le créneau en cours sous réserve.
 */
export function phraseFerieDuGroupe(moment: Moment, lignes: readonly Resultat[]): string | undefined {
  const feries = lignes.map((r) => ferieDeLaLigne(r.brasserie, moment))
  const nom = feries.find((f) => f !== undefined)
  if (nom === undefined) return undefined
  const dit = nommerFerie(nom)
  const ferie = dit.charAt(0).toUpperCase() + dit.slice(1)
  return feries.every((f) => f !== undefined)
    ? t('{ferie} : les horaires de ces brasseries sont sous réserve, à confirmer avant de venir.', { ferie })
    : t('{ferie} : les horaires de certaines brasseries sont sous réserve, à confirmer avant de venir.', { ferie })
}

/**
 * Du 24 décembre au 3 janvier (choix de Cédric du 29/12, S786, #614) : bien
 * des lieux ferment sans que leur page le dise. Le jour visé compte, pas celui
 * où l'on demande.
 */
export function phraseDesFetes(moment: Moment): string | undefined {
  const { mmjj } = moment.quand === 'maintenant' ? jourDeParis(moment.instant) : moment.quand === 'soir' ? moment.soir.jour : moment.jour
  return mmjj >= '12-24' || mmjj <= '01-03' ? t('Pendant les fêtes, beaucoup ferment sans l’annoncer : appelez avant.') : undefined
}

function ferieDeLaLigne(brasserie: Brasserie, moment: Moment): string | undefined {
  if (moment.quand === 'maintenant') {
    return DEUX_NATURES.map((nature) => ouvertMaintenant(brasserie.horaires, moment.instant, nature, brasserie.d)).find((m) => m.etat === 'sous-reserve' && m.ferie !== undefined)?.ferie
  }
  const jour = moment.quand === 'soir' ? moment.soir.jour : moment.jour
  return jourFerie(jour.annee, jour.mmjj, brasserie.d)
}

/**
 * Les fiches en activité : celles que la liste peut montrer, et que les
 * nombres des filtres comptent (S424, #413 : les fermées y étaient comptées).
 */
export function fichesEnActivite<T extends { readonly fermee?: unknown }>(brasseries: readonly T[]): T[] {
  return brasseries.filter(enActivite)
}

/**
 * Une brasserie passe-t-elle les catégories, le type et « seulement mes
 * favoris » ? Une seule garde, lue par la recherche et par le compte des
 * départements (CLAUDE.md §4) : le menu comptait sans les filtres (revue
 * S27, fait en S31).
 */
export function passeLesFiltres(brasserie: Brasserie, f: Filtres): boolean {
  return raisonsDesFiltres(brasserie, f).length === 0
}

/**
 * Toutes les raisons qui écartent une brasserie. `rechercher` la garde si
 * et seulement si la liste est vide : une seule garde (CLAUDE.md §4),
 * tenue par `tests/unit/recherche.test.ts`.
 */
export function raisonsDEcart(brasserie: Brasserie, criteres: Criteres): Raison[] {
  return raisonsAvecMots(brasserie, criteres, motsCherches(criteres.texte))
}

function raisonsAvecMots(brasserie: Brasserie, criteres: Criteres, mots: readonly string[]): Raison[] {
  const raisons = raisonsDesFiltres(brasserie, criteres)
  if (criteres.departement !== undefined && brasserie.d !== criteres.departement) raisons.push({ type: 'departement' })
  // Fermée (décision #35) : hors de la liste, sauf cherchée par son nom, ou
  // dans le carnet (S350), avec son étiquette.
  if (!enActivite(brasserie) && mots.length === 0 && criteres.carnet === undefined) raisons.push({ type: 'fermee' })
  if (!repondAuxMots(brasserie, mots)) raisons.push({ type: 'texte' })
  // Sans départ (S488), aucun rayon : il n'y a rien d'où le compter.
  if (criteres.origine !== undefined && !rechercherPartout(criteres)) {
    const d = distanceKm(criteres.origine, brasserie)
    if (d > criteres.rayonKm) raisons.push({ type: 'distance', km: d, rayonKm: criteres.rayonKm })
  }
  return raisons
}

/**
 * La liste resterait-elle vide sans ce critère ? Alors ce n'est pas lui
 * qu'il faut accuser d'avoir vidé la liste (A11 pour le moment, S315 pour
 * le carnet). Une règle, nommée une fois (CLAUDE.md §4).
 */
export function videAussiSans(brasseries: readonly Brasserie[], criteres: Criteres, cle: 'exclure' | 'carnet' | 'moment'): boolean {
  const sans: Criteres = { ...criteres }
  Reflect.deleteProperty(sans, cle)
  return rechercher(brasseries, sans).length === 0
}

/**
 * La liste est-elle vide à cause des mots tapés (S481, #501) ? Vrai quand
 * aucune brasserie du département choisi (de toutes, sans département) ne
 * répond aux mots, filtres ignorés : alors ce ne sont pas eux qu'il faut
 * accuser. « La liste ne serait pas vide sans le texte » ne suffisait pas :
 * une brasserie nommée et cachée par une case décochée faisait dire que
 * rien ne correspondait (revue adverse S481).
 */
export function videParLeTexte(brasseries: readonly Brasserie[], criteres: Criteres): boolean {
  const mots = motsCherches(criteres.texte)
  if (mots.length === 0) return false
  const duLieu = brasseries.filter((b) => criteres.departement === undefined || b.d === criteres.departement)
  return duLieu.length > 0 && duLieu.every((b) => raisonsAvecMots(b, criteres, mots).some((r) => r.type === 'texte'))
}

export function rechercher(brasseries: readonly Brasserie[], criteres: Criteres): Resultat[] {
  if (sansDepartNiRecherche(criteres)) return []
  const { origine } = criteres
  const mots = motsCherches(criteres.texte)
  const resultats: Resultat[] = []
  for (const brasserie of brasseries) {
    if (raisonsAvecMots(brasserie, criteres, mots).length > 0) continue
    const { moment } = criteres
    resultats.push({
      brasserie,
      ...(origine === undefined ? {} : { distanceKm: distanceKm(origine, brasserie) }),
      ...(moment === undefined ? {} : { groupe: groupeAuMoment(brasserie, moment, criteres.categories) }),
    })
  }
  // Avec un moment (S487) : par groupe, puis de la plus proche à la plus
  // lointaine dans chacun. Sans moment, aucun groupe : la distance seule.
  // Sans départ (S488) : par nom. Écarté : par département puis par nom,
  // qui sépare les établissements d'une même enseigne cherchée par son nom.
  const rang = (r: Resultat) => (r.groupe === undefined ? 0 : GROUPES.indexOf(r.groupe))
  return resultats.sort(
    (a, b) =>
      rang(a) - rang(b) ||
      (a.distanceKm !== undefined && b.distanceKm !== undefined
        ? a.distanceKm - b.distanceKm
        : a.brasserie.n.localeCompare(b.brasserie.n, 'fr')),
  )
}

/**
 * Les favoris encore dans les données que les critères en cours écartent,
 * chacun avec ses raisons : la liste le dit, plutôt que de laisser croire
 * qu'un favori a disparu (S9), et dit quel filtre le cache (S301). Un
 * favori absent des données n'est pas compté ici, ni un favori fermé
 * (`favorisFermes`). « Pas un favori » n'est jamais une raison donnée.
 */
export function favorisCaches(
  brasseries: readonly Brasserie[],
  favoris: readonly string[],
  criteres: Criteres,
  /** Les noms de la couche OpenStreetMap quand elle est décochée (revue adverse S301). */
  horsCouche: ReadonlySet<string> = new Set(),
): { nom: string; raisons: Raison[] }[] {
  const parNom = new Map(fichesEnActivite(brasseries).map((b) => [b.n, b]))
  return favoris.flatMap((nom) => {
    const b = parNom.get(nom)
    if (b === undefined) return []
    if (horsCouche.has(nom)) return [{ nom, raisons: [{ type: 'couche-osm' as const }] }]
    const raisons = raisonsDEcart(b, criteres).filter((r) => r.type !== 'pas-favori')
    return raisons.length === 0 ? [] : [{ nom, raisons }]
  })
}

/** Une raison, en mots (S301) : « ≈ 45 km, au-delà du rayon de 20 km ». */
export function libelleRaison(r: Raison): string {
  switch (r.type) {
    case 'distance':
      // Arrondie, la distance pouvait égaler le rayon : « ≈ 20 km, au-delà
      // du rayon de 20 km » (revue adverse S301).
      return Math.round(r.km) <= r.rayonKm
        ? t('à peine plus de {rayon} km, le rayon choisi', { rayon: r.rayonKm })
        : t('{distance}, au-delà du rayon de {rayon} km', { distance: formaterDistance(r.km), rayon: r.rayonKm })
    case 'categorie':
      return t('sa catégorie est décochée')
    case 'type':
      return t('aucune bière connue du type choisi')
    case 'visite-inconnue':
      return t('visite pas encore renseignée')
    case 'sans-visite':
      return t('ne se visite pas')
    case 'texte':
      return t('ne répond pas au texte cherché')
    case 'departement':
      return t('hors du département choisi')
    case 'visitee':
      return t('déjà visitée')
    case 'hors-carnet':
      return t('sans visite ni note')
    case 'fermee':
      return t('fermée')
    case 'pas-favori':
      return t('pas dans vos favoris')
    case 'couche-osm':
      return t('la couche OpenStreetMap est décochée')
    case 'moment':
      // Des appels littéraux : le test des traductions les retrouve (§4ter).
      if (r.accueil === true)
        return {
          maintenant: t('accueil fermé à cette heure d’après ses horaires'),
          soir: t('accueil fermé ce soir d’après ses horaires'),
          sam: t('accueil fermé samedi d’après ses horaires'),
          dim: t('accueil fermé dimanche d’après ses horaires'),
        }[r.quand]
      return {
        maintenant: t('fermée à cette heure d’après ses horaires'),
        soir: t('fermée ce soir d’après ses horaires'),
        sam: t('fermée samedi d’après ses horaires'),
        dim: t('fermée dimanche d’après ses horaires'),
      }[r.quand]
  }
}

/**
 * Les favoris cachés à dire. Hors du mode « seulement mes favoris », un
 * favori que seul le texte tapé, le département choisi ou le moment
 * demandé écartent ne l'est pas : la personne a demandé ce filtre, et le
 * paragraphe clignotait à chaque frappe (revue adverse S301). Ce qui se
 * dit : la distance, une case décochée, le type, « pas encore visitées »,
 * la couche.
 */
/** Les filtres que la personne a demandés à l'instant : ils ne se signalent pas seuls (S301, S70). */
const DEMANDES: ReadonlySet<Raison['type']> = new Set(['texte', 'departement', 'moment'])

export function favorisASignaler<T extends { raisons: readonly Raison[] }>(caches: readonly T[], modeSeulement: boolean): T[] {
  if (modeSeulement) return [...caches]
  return caches.filter((c) => c.raisons.some((r) => !DEMANDES.has(r.type)))
}

/** Les favoris dont la brasserie est fermée (S31). */
export function favorisFermes(brasseries: readonly Brasserie[], favoris: readonly string[]): string[] {
  const fermees = new Set(brasseries.filter((b) => !enActivite(b)).map((b) => b.n))
  return favoris.filter((f) => fermees.has(f))
}

/**
 * Des noms, bornés à cinq : la liste des favoris cachés grandissait sans
 * limite (revue Marie S9, fait en S24). Cinq tiennent sur deux lignes de
 * téléphone — seuil de présentation (CLAUDE.md §2).
 */
export function listeCourte(noms: readonly string[], max = 5): string {
  if (noms.length <= max) return noms.join(', ')
  const reste = noms.length - max
  const dits = noms.slice(0, max).join(', ')
  // Par `t`, comme `resumeDesFiltres` : la liste restait en français (#584).
  return reste > 1 ? t('{noms} et {n} autres', { noms: dits, n: reste }) : t('{noms} et {n} autre', { noms: dits, n: reste })
}

/** Le nombre de brasseries par département, pour les parcourir (S27). */
export function compterParDepartement(
  brasseries: readonly Brasserie[],
  filtres?: Filtres,
): Map<string, number> {
  const compte = new Map<string, number>()
  for (const b of brasseries) {
    // Les fermées ne comptent pas : la liste ne les montre pas (revue S27).
    if (!enActivite(b)) continue
    if (filtres !== undefined && !passeLesFiltres(b, filtres)) continue
    compte.set(b.d, (compte.get(b.d) ?? 0) + 1)
  }
  return compte
}
