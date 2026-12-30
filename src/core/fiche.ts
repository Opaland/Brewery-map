import { langueCourante, t, t as traduire } from '../i18n'
import { aDesHoraires } from './fermetures'
import { enActivite } from './activite'
import { normaliser } from './recherche'
import { TELEPHONE_APPELABLE, type Brasserie } from './schema'

/**
 * Libellés de la fiche. Fonctions pures : tout ce que la fiche affiche passe
 * par ici, et rien d'absent n'y est remplacé par une valeur inventée.
 */

/**
 * Affiché sous des horaires : la confiance porte sur la catégorie, jamais sur
 * eux. La revue métier de S3 a montré qu’« élevée » pouvait être lu comme
 * « ouvert samedi, c’est sûr » ; la phrase ne nomme plus la confiance (S320).
 *
 * « Appelez » seulement si un numéro est connu, au contact ou cité dans la
 * note : sinon la seule action proposée était impossible (revue métier S17,
 * Bernard).
 */
export function avertissementHoraires(b: Pick<Brasserie, 'note' | 'contact'>): string {
  return b.contact?.tel !== undefined || citeUnNumero(b.note)
    ? t('Les horaires ne sont pas garantis : lisez ce que dit la source, et appelez en cas de doute.')
    : t(
        'Les horaires ne sont pas garantis : lisez ce que dit la source. Aucun téléphone n’est encore connu pour les vérifier.',
      )
}

/**
 * Où mènent le point de la carte et l'itinéraire, en peu de mots (S308) ;
 * vide quand le point est à l'adresse vérifiée. Sans adresse de rue,
 * l'itinéraire va au point (`core/itineraire.ts`) : la phrase le dit.
 */
export function phrasePosition(b: Pick<Brasserie, 'coordPrecision' | 'c' | 'addr'>): string {
  if (b.coordPrecision === 'osm') return t('L’itinéraire mène au point placé sur OpenStreetMap, non vérifié sur place.')
  if (b.coordPrecision === 'address') return ''
  if (adresseDeRue(b)) {
    const point =
      b.coordPrecision === 'centre'
        ? t('Sur la carte, le point est le centre {deCommune}, pas la brasserie.', { deCommune: deLaCommune(b.c) })
        : t('Sur la carte, le point est approximatif, parfois à plusieurs kilomètres de la brasserie.')
    // Le lien part vers l'adresse écrite (`destination`), un lieu-dit ou une
    // route entière parfois, dont le point de la fiche ne dit rien (S508, #298).
    return `${point} ${t('L’itinéraire cherche l’adresse écrite, que cette carte ne situe pas : vérifiez dans l’application choisie où il mène avant de partir.')}`
  }
  return b.coordPrecision === 'centre'
    ? t('L’itinéraire mène au centre {deCommune}, pas à la brasserie.', { deCommune: deLaCommune(b.c) })
    : t('L’itinéraire mène à un point approximatif, parfois à plusieurs kilomètres de la brasserie.')
}

/**
 * « de Brignais », « d’Oullins », « du Puy-en-Velay », « des Ollières » ; en
 * anglais, le nom seul (la préposition est dans la phrase). Pas d’élision
 * devant H : h muet ou aspiré ne se lit pas dans le nom.
 */
export function deLaCommune(c: string): string {
  if (langueCourante() === 'en') return c
  if (c.startsWith('Le ')) return `du ${c.slice(3)}`
  if (c.startsWith('Les ')) return `des ${c.slice(4)}`
  if (/^[AEIOUYÀÂÉÈÊÎÔ]/i.test(c)) return `d’${c}`
  return `de ${c}`
}

/**
 * La note cite-t-elle des horaires : un jour et une heure (« mercredi 16 h –
 * 19 h », « tous les jours de 10h à 18h ») ? Des lots y mettent les heures
 * que `controler` ne relit pas, ou qu'une grille dirait à tort (S383, #281).
 * Un jour abrégé (« lun-ven 9h-17h », « Mer 9h-18h ») compte quand il est
 * suivi d'un autre jour ou d'une heure : seul, « mer » ou « mar » serait un
 * mot (revue adverse et Hugo, S383). Une heure de visite compte aussi : la
 * phrase qui s'en sert dit seulement que la note en cite, sans promettre une
 * ouverture.
 */
const ABREGE = '(?:lun|mar|mer|jeu|ven|sam|dim)\\.?'
const JOUR_ABREGE = new RegExp(`\\b${ABREGE} ?(?:[-–/] ?${ABREGE}\\b|au ${ABREGE}\\b|\\d)`, 'i')

export function citeDesHoraires(texte: string): boolean {
  const jour = /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|tous les jours|7 ?jours sur 7)\b|\b7\/7\b/i
  const heure = /\b(?:[01]?\d|2[0-4]) ?h(?: ?[0-5]\d)?\b/i
  return (jour.test(texte) || JOUR_ABREGE.test(texte)) && heure.test(texte)
}

/**
 * Sans grille, mais la citation dit des heures : la ligne ne les porte plus,
 * elle dit où les lire, sans rien promettre de l'ouverture (Hugo, revue
 * S486). Devant une grille muette, la liste et le carnet y renvoient aussi
 * (S721, S726 : `renvoiALaFiche`).
 */
export function horairesALireEnFiche(b: Pick<Brasserie, 'cat' | 'horaires' | 'fermee' | 'note'>): boolean {
  return b.cat !== 0 && !aDesHoraires(b) && b.fermee === undefined && citeDesHoraires(b.note)
}

/** Ce que la fiche ne sait pas encore (S308), dit une fois, en tête. */
export type Manque = 'adresse' | 'telephone' | 'horaires' | 'horairesEnNote' | 'bieres'

export function ceQuiManque(b: Pick<Brasserie, 'addr' | 'c' | 'contact' | 'note' | 'horaires' | 'beers' | 'fermee'>): Manque[] {
  const manque: Manque[] = []
  // Fermée : rien à compléter (S424, #413).
  if (!enActivite(b)) return manque
  if (!adresseDeRue(b)) manque.push('adresse')
  // Un numéro cité par la source n'est pas « inconnu » : la partie « Joindre »
  // le dit, non revérifié (revue métier S4).
  if (b.contact?.tel === undefined && !citeUnNumero(b.note)) manque.push('telephone')
  // Des horaires cités par la note ne sont pas « absents » : il leur manque
  // le tableau (S383, #281).
  if (!aDesHoraires(b)) manque.push(citeDesHoraires(b.note) ? 'horairesEnNote' : 'horaires')
  if (b.beers.length === 0) manque.push('bieres')
  return manque
}

/**
 * « Pas encore dans la fiche : son adresse, son téléphone, ses horaires et
 * ses bières. » ; vide si rien ne manque. « Dans la fiche » : c'est elle
 * qui ne sait pas, et rien ne promet qu'elle saura (revue Marie S308 :
 * « pas encore connus » le laissait entendre).
 */
export function phraseDuManque(manque: readonly Manque[]): string {
  const mots: Readonly<Record<Manque, string>> = {
    adresse: t('son adresse'),
    telephone: t('son téléphone'),
    horaires: t('ses horaires'),
    horairesEnNote: t('ses horaires en tableau (la note en cite)'),
    bieres: t('ses bières'),
  }
  const liste = manque.map((m) => mots[m])
  if (liste.length === 0) return ''
  const fin = liste.pop() ?? ''
  const texte = liste.length === 0 ? fin : `${liste.join(', ')}${t(' et ')}${fin}`
  return t('Pas encore dans la fiche : {liste}.', { liste: texte })
}

/**
 * « Acheter seulement » (le mot de Cédric) laissait croire qu'aucune
 * dégustation n'existe, quand la note en décrit une pendant la visite (S600,
 * #288). La fiche et sa page web (S806, #630) nuancent sans rien affirmer de
 * plus que la note ; vide pour les autres catégories et pour une fermée.
 */
export function phraseAchatSeulement(b: Pick<Brasserie, 'cat' | 'fermee'>): string {
  if (b.cat !== 2 || !enActivite(b)) return ''
  return t('Cette catégorie n’exclut ni une visite, ni une dégustation, ni un bar ouvert de temps en temps : voyez ce que dit la source.')
}

/**
 * La confiance, dite en une phrase (S320, Cédric le 20/10 : « oui » à des
 * phrases au lieu de « Confiance faible / moyenne / élevée »). Chaque phrase
 * reprend le sens du niveau défini le 15/10 (docs/DONNEES.md) : la qualité
 * de la preuve sur ce qu'on peut faire sur place, jamais sur les horaires.
 * « Appelez » seulement si un numéro est connu (revue métier S17, Bernard).
 */
export function phraseConfiance(
  b: Pick<Brasserie, 'conf' | 'note' | 'contact' | 'fermee'> & Partial<Pick<Brasserie, 'cat' | 'src'>>,
  langue: 'interface' | 'fr' = 'interface',
): string {
  // S389 (#336) : le signalement la veut en français, quelle que soit la
  // langue de l'interface (l'issue est lue par Cédric). Les clés de
  // traduction sont les phrases françaises : les rendre telles quelles.
  const t = langue === 'fr' ? (fr: string): string => fr : traduire
  // Fermée : plus de « Appeler » sur la fiche, donc pas d'« appelez » (S424).
  const telephone = enActivite(b) && (b.contact?.tel !== undefined || citeUnNumero(b.note))
  switch (b.conf) {
    case 'solide':
      return t('La source décrit précisément ce qu’on peut faire sur place.')
    case 'moyenne':
      // « Pas de vente · La source cite la vente… » se contredisait à la
      // lecture (#511, S490 ; décision prise par délégation de Cédric,
      // docs/DECISIONS.md). Le sens du niveau reste : une preuve citée,
      // incomplète.
      return b.cat === 3
        ? t('La source n’indique pas de vente sur place, avec des réserves ou des manques.')
        : t('La source cite la vente ou l’accueil, avec des réserves ou des manques.')
    case 'faible':
      return telephone
        ? t('Ce qu’on peut y faire est probable, pas établi par la source : appelez ou lisez-la avant d’y aller.')
        : t('Ce qu’on peut y faire est probable, pas établi par la source : lisez-la avant d’y aller.')
    case '':
      // Pas « rien n'établit » : la note peut décrire un bar que la source
      // cite sans dire s'il accueille le public (S560, #292).
      return b.src === undefined || b.src === ''
        ? t('Ce qu’on peut y faire reste à confirmer : aucune source ne l’établit.')
        : t('Ce qu’on peut y faire reste à confirmer : la source ne suffit pas à l’établir.')
  }
}

/** Ce qu'une lecture date : la fiche elle-même, ses coordonnées, ses horaires. */
export interface Lecture {
  quoi: 'fiche' | 'coordonnees' | 'horaires'
  /** La page lue : chaque lecture garde la sienne (revue adverse S312 : le lien du contact se perdait derrière celui de la fiche). */
  url: string
  date?: string
}

/** Les lectures d'un même site : il n'est cité qu'une fois. */
export interface LecturesDUnSite {
  hote: string
  url: string
  lectures: Lecture[]
  /** Le numéro a été lu sur ce site, et c'est celui d'un office de tourisme (S745, #257). */
  office?: true
}

/**
 * D'où vient la fiche, groupé par site, dans l'ordre de la fiche (S312 ;
 * revue Marie S308 : le même site cité trois fois, à trois dates, dans trois
 * parties). Rien n'est inventé : une fiche sans date garde sa source seule.
 */
export function lecturesDeLaFiche(b: Pick<Brasserie, 'src' | 'verifieLe' | 'contact' | 'horaires'>): LecturesDUnSite[] {
  const brutes: { quoi: Lecture['quoi']; url: string; date: string | undefined }[] = []
  if (b.src !== '') brutes.push({ quoi: 'fiche', url: b.src, date: b.verifieLe })
  if (b.contact !== undefined) brutes.push({ quoi: 'coordonnees', url: b.contact.source, date: b.contact.verifieLe })
  for (const bloc of b.horaires ?? []) brutes.push({ quoi: 'horaires', url: bloc.source, date: bloc.verifieLe })
  const groupes: LecturesDUnSite[] = []
  for (const l of brutes) {
    const hote = hoteDeSource(l.url) ?? l.url
    let groupe = groupes.find((g) => g.hote === hote)
    if (groupe === undefined) {
      groupe = { hote, url: l.url, lectures: [] }
      groupes.push(groupe)
    }
    if (l.quoi === 'coordonnees' && b.contact?.officeDeTourisme === true) groupe.office = true
    // Deux blocs d'horaires lus le même jour sur le même site : une lecture.
    if (groupe.lectures.some((x) => x.quoi === l.quoi && x.date === l.date)) continue
    groupe.lectures.push(l.date === undefined ? { quoi: l.quoi, url: l.url } : { quoi: l.quoi, url: l.url, date: l.date })
  }
  return groupes
}

/**
 * Le site où le numéro a été lu, quand ce n'est pas celui de la brasserie
 * (S560, #257) : un office de tourisme, le plus souvent.
 */
export function origineDuNumero(b: Pick<Brasserie, 'contact'>): string | undefined {
  const { tel, source, site } = b.contact ?? {}
  if (tel === undefined || source === undefined) return undefined
  const hote = hoteDeSource(source)
  return hote === null || (site !== undefined && hoteDeSource(site) === hote) ? undefined : hote
}

/** Le site de la source, lisible (« nomadebiere.fr »), ou null s'il n'y en a pas. */
export function hoteDeSource(src: string): string | null {
  if (src === '') return null
  return new URL(src).hostname.replace(/^www\./, '')
}

const FORMAT_DATE = { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } as const
const DATE = {
  fr: new Intl.DateTimeFormat('fr-FR', FORMAT_DATE),
  en: new Intl.DateTimeFormat('en-GB', FORMAT_DATE),
}

/** Date de dernière vérification, ou l'aveu qu'elle manque. */
export function libelleVerification(iso: string | undefined): string {
  if (iso === undefined) return t('non renseignée')
  return DATE[langueCourante()].format(new Date(`${iso}T00:00:00Z`))
}

/**
 * Les départements d'outre-mer ont leur propre indicatif, suivi du numéro
 * national sans son 0 : « 02 62 12 34 56 » se compose +262 262 12 34 56
 * (#47). Plan de numérotation de l'ARCEP, fixes et mobiles.
 */
const INDICATIFS_OUTRE_MER: Readonly<Record<string, string>> = {
  '0262': '262', '0269': '262', '0639': '262', '0692': '262', '0693': '262', // La Réunion, Mayotte
  '0590': '590', '0690': '590', '0691': '590', // Guadeloupe, Saint-Martin, Saint-Barthélemy
  '0594': '594', '0694': '594', // Guyane
  '0596': '596', '0696': '596', '0697': '596', // Martinique
}

/** « 04 72 50 88 53 » → « tel:+33472508853 » : le format que tous les téléphones composent. */
export function lienTelephone(tel: string): string {
  const chiffres = tel.replace(/ /g, '')
  const indicatif = INDICATIFS_OUTRE_MER[chiffres.slice(0, 4)] ?? '33'
  return `tel:+${indicatif}${chiffres.slice(1)}`
}

/**
 * Les numéros français cités dans la justification (`note`), écrits en
 * paires : « 06.70.07.73.61 » et « 0625690895 » deviennent « 06 70 07 73 61 ».
 * Un lot y met le numéro qu'il ne peut pas reprendre dans `contact.tel`
 * (écrit avec des points ou collé, que `controler` ne relit pas) ; la fiche
 * en fait un lien « Appeler », dit non revérifié (S382, #288). Pas de chiffre
 * juste avant ni juste après : un SIRET ou un code postal suivi de chiffres
 * ne passe pas.
 */
export const MOTIF_DU_NUMERO = /(?<!\d)0[1-9]([ .]?)\d{2}(?:\1\d{2}){3}(?!\d)/g

export function numerosCites(texte: string): string[] {
  // Un seul séparateur d'un bout à l'autre (S425, B3) : « 05.12.2026 14h »
  // mêlait points, rien et espace, et passait pour un numéro.
  const enPaires = [...texte.matchAll(MOTIF_DU_NUMERO)].map((m) =>
    m[0].replace(/[ .]/g, '').replace(/(\d{2})(?=\d)/g, '$1 '),
  )
  // Un numéro écrit deux fois n'en fait qu'un (revue adverse S382).
  return [...new Set(enPaires)]
}

/** Le texte sans ses numéros, pour ce qui part dans une issue publique (S721, même choix que S500). */
export function sansNumeros(texte: string): string {
  // Plus large que les numéros reconnus : « +33 6… », tirets et barres compris.
  return texte.replace(/(?:\+|\b00)\d[\d .()/-]{7,}\d|\b0\d(?:[ ./-]?\d{2}){4}\b/g, '(numéro non recopié)')
}

/**
 * Les numéros cités qu'on peut proposer d'appeler : les mêmes, hors 08,
 * comme `contact.tel` (revue adverse S382 : pas de lien vers un numéro
 * surtaxé).
 */
export function numerosAppelables(texte: string): string[] {
  return numerosCites(texte).filter((tel) => TELEPHONE_APPELABLE.test(tel))
}

/**
 * Un numéro français qu'on peut appeler, cité dans la justification
 * (`note`) : la fiche ne doit pas dire « non renseigné » juste au-dessus
 * (revue métier S4). La même règle que `numerosAppelables`, une seule fois
 * écrite (§4) : un 08 cité seul ne fait pas un téléphone (S425, B2).
 */
export function citeUnNumero(texte: string): boolean {
  return numerosAppelables(texte).length > 0
}

/**
 * L'adresse dit-elle plus que la commune ? 113 fiches sur 348 n'ont pour
 * adresse que leur commune (compté le 20/10), parfois précédée du code postal (S295, la fiche
 * face à la concurrence) : la fiche dit alors « adresse non connue » au lieu
 * de répéter le nom de la commune.
 */
export function adresseDeRue(b: Pick<Brasserie, 'addr' | 'c'>): boolean {
  const sansCode = b.addr.replace(/\b\d{5}\b/g, ' ')
  return normaliser(sansCode) !== normaliser(b.c)
}

/**
 * L'adresse telle qu'elle part hors de la fiche, vers une application de
 * guidage ou un fichier : la commune s'y ajoute quand l'adresse n'a ni code
 * postal ni cette commune à la fin (S788, #603 : « 5 rue du Cerf » laissait
 * l'application choisir la ville). À la fin seulement : « rue de Nice » ne
 * dit pas Nice. Une commune déléguée est suivie de la sienne.
 */
export function adresseComplete(b: Pick<Brasserie, 'addr' | 'c'>): string {
  if (/\b\d{5}\b/.test(b.addr)) return b.addr
  return normaliser(b.addr.split(',').at(-1) ?? '') === normaliser(b.c) ? b.addr : `${b.addr}, ${b.c}`
}

/** L'identifiant de la fiche dans la page : le lien « #fiche= » et le défilement y mènent. */
export const idFiche = (nom: string) => `fiche-${encodeURIComponent(nom)}`
