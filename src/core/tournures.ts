/**
 * « Une brasserie sympa près de Lyon » (S622, Marie) : les tournures qui
 * entourent un lieu, dans la recherche. Des listes fermées ; elles ne
 * changent que ce qui est proposé, jamais ce qui est cherché. À ne lire que
 * si la recherche ne trouve rien : « La Bière d'Annecy » est un nom.
 */

/** Ce qui précède le lieu sans rien en dire. */
export const AVANT =
  /^(?:(?:une?|des|les?|la|petite?s?|bonnes?|bons?|sympas?|chouettes?|o[uù]|j['’]aimerais|je|veux|voudrais|cherche|visite|d[ée]gustation|trouver|aller|boire|acheter|manger|visiter|brasseries?|microbrasseries?|bars?|pubs?|bi[eè]res?|artisanales?)\s+)+(?=\S)/iu
/** Les prépositions sans équivoque, une seule liste pour les deux motifs (§4ter). */
const PRES = String.raw`(?:tout\s+)?(?:pr[eèé]s|proches?|autour|[àa]\s+c[ôo]t[ée]|[àa]\s+proximit[ée]|aux?\s+(?:alentours?|environs?)|pas\s+loin)`
/**
 * « Un bar à bières près de Lyon », « bière blonde près de Lyon » : devant
 * elles, les mots d'avant ne comptent pas (Marie, S622). « À » seul n'en
 * est pas : « bar à bières » n'est pas un lieu.
 */
const AVANT_PRES = new RegExp(String.raw`^.*?\s(?=${PRES}\s+(?:(?:de|du|des)\s|d['’]))`, 'iu')
const PRES_DE = new RegExp(String.raw`^${PRES}\s+(?:(de|du|des)\s+|d['’]\s*)?`, 'iu')
/** « Ipa near Lyon », « in Lyon » : l'application se lit aussi en anglais (S764). */
const A = /^(?:[àa]|vers|near|around|in)\s+/iu
const DANS = /^(?:dans|en)\s+/iu
const ARTICLE = /^(?:le\s+|la\s+|les\s+|l['’]\s*)/iu
const APRES = /\s+(?:et\s+(?:ses\s+|les\s+)?(?:alentours?|environs?)|centre(?:[-\s]ville)?|ville)$/iu
/** « Autour de moi » n'est pas un lieu : le bouton du même nom est à côté. « La gare » n'est pas La Garde, ni « à la ferme » La Fère. Liste fermée. */
const PAS_UN_LIEU = /^(?:chez\s+)?(?:moi|nous|ici|(?:l[ae]\s+|une?\s+)?(?:maison|gare|mer|plage|montagne|campagne|fronti[èe]re|ferme|port|centre|march[ée]|pied|v[ée]lo|voiture|train|no[ëe]l|p[âa]ques|midi|table|plusieurs|deux)|l['’]\s*(?:oc[ée]an|autoroute|h[ôo]tel)|chez\s+.*|emporter|bi[èe]res?(?:\s.*)?|ligne|boire|manger|d[ée]guster)$/iu

export const estUnLieu = (reste: string): boolean => reste !== '' && !PAS_UN_LIEU.test(reste)

export interface LieuTape {
  /** Les formes possibles du nom, la plus longue d'abord ; vide si le texte n'est pas une tournure. */
  formes: string[]
  /** Peut-il s'agir d'un département ? « Dans le Rhône », oui ; « près de Vienne », non. */
  departement: boolean
  /**
   * Une préposition de lieu (« près de », « à ») ou « et alentours » : le nom
   * peut alors se corriger, et prime sur la correction d'une brasserie. Le
   * seul mot « brasserie » n'y suffit pas : « Brasserie Carao » est Carabo
   * mal écrite, pas Caro (relecture adverse S622).
   */
  sur: boolean
}

const AUCUN: LieuTape = { formes: [], departement: false, sur: false }

/**
 * Le lieu que nomme la tournure. L'article peut appartenir au nom (« La
 * Rochelle ») ou à la phrase (« dans le Morbihan ») : les deux formes sont
 * rendues ; « du Mans » vaut « Le Mans », « des Sables » « Les Sables ».
 */
export function lieuTape(texte: string): LieuTape {
  const entier = texte.trim()
  let reste = entier.replace(AVANT_PRES, '').replace(AVANT, '')
  // « La Rochelle », « Le Bar-sur-Loup » : un article seul n'est pas une tournure.
  if (/^(?:l[ea]s?|une?|des)$/iu.test(entier.slice(0, entier.length - reste.length).trim())) reste = entier
  let article = ''
  let sur = false
  const pres = PRES_DE.exec(reste)
  if (pres !== null) {
    const de = (pres[1] ?? '').toLowerCase()
    article = de === 'du' ? 'Le ' : de === 'des' ? 'Les ' : ''
    reste = reste.slice(pres[0].length)
    sur = true
  } else if (A.test(reste)) {
    reste = reste.replace(A, '')
    sur = true
  } else {
    reste = reste.replace(DANS, '')
  }
  // « Vienne et alentours » : la ville, pas la Vienne.
  if (APRES.test(reste)) sur = true
  reste = reste.replace(APRES, '').trim()
  if (reste === entier || reste === '' || PAS_UN_LIEU.test(reste)) return AUCUN
  const formes = [...new Set([article + reste, reste, reste.replace(ARTICLE, '')])].filter((f) => f !== '')
  return { formes, departement: !sur, sur }
}
